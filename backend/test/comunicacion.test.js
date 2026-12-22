// Comunicación web ⇄ app: cargos nuevos, acciones de Comercialización, eventos en tiempo real y diagnóstico push.
// Requiere la base sembrada con la demostración. No toca M3-13 (residente.test.js corre en paralelo)
// y deja los datos como estaban.
process.env.PUSH_HABILITADO = 'false';
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { crearApp } from '../src/server.js';
import { pool } from '../src/db/pool.js';
import { iniciarTiempoReal, detenerTiempoReal } from '../src/servicios/tiempo-real.js';

let srv, B, admin, oper, prop;
let vendida, libre, reservada, respaldo;
const creados = [];

const pedir = async (m, p, cuerpo, token) => {
  const r = await fetch(B + p, { method: m, headers: { 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}) }, body: cuerpo ? JSON.stringify(cuerpo) : undefined });
  const t = await r.text();
  return { estado: r.status, json: t ? JSON.parse(t) : null };
};
const ingresar = async (email, password) => (await pedir('POST', '/auth/ingresar', { email, password })).json?.token;
const unidad = id => pool.query("SELECT * FROM comercial.unidades WHERE proyecto_id='sart' AND id=$1", [id]).then(r => r.rows[0]);

before(async () => {
  await iniciarTiempoReal();
  srv = crearApp().listen(0); B = `http://localhost:${srv.address().port}/api`;
  await pool.query('UPDATE seguridad.usuarios SET intentos_fallidos=0, bloqueado_hasta=NULL');
  admin = await ingresar('admin@atlasocoro.com', 'Atlas2026');
  oper = await ingresar('operaciones@atlasocoro.com', 'Obra2026');
  prop = await ingresar('m.delgado@correo.com', 'Casa2026');
  const sinUsuario = "AND id<>'M3-13' AND id NOT IN (SELECT unidad_id FROM seguridad.usuarios WHERE unidad_id IS NOT NULL)";
  vendida = (await pool.query(`SELECT * FROM comercial.unidades WHERE proyecto_id='sart' AND estado='vendido' AND propietario IS NOT NULL ${sinUsuario} ORDER BY id LIMIT 1`)).rows[0];
  libre = (await pool.query(`SELECT * FROM comercial.unidades WHERE proyecto_id='sart' AND estado='disponible' ${sinUsuario} ORDER BY id LIMIT 1`)).rows[0];
  reservada = (await pool.query(`SELECT * FROM comercial.unidades WHERE proyecto_id='sart' AND estado='reservado' ${sinUsuario} ORDER BY id LIMIT 1`)).rows[0];
  respaldo = [libre, reservada].filter(Boolean).map(u => ({ ...u }));
});
after(async () => {
  for (const u of respaldo)
    await pool.query(`UPDATE comercial.unidades SET estado=$2, propietario=$3, modo_pago=$4, cuotas_pagadas=$5, en_pool_alquiler=$6 WHERE proyecto_id='sart' AND id=$1`,
      [u.id, u.estado, u.propietario, u.modo_pago, u.cuotas_pagadas, u.en_pool_alquiler]);
  if (creados.length) await pool.query("DELETE FROM comercial.cargos WHERE proyecto_id='sart' AND id = ANY($1)", [creados]);
  srv.close(); await detenerTiempoReal(); await pool.end();
});

test('Contabilidad crea un cargo a una unidad con propietario', async () => {
  const r = await pedir('POST', '/comercial/sart/cargos', { unidad_id: vendida.id, concepto: 'Reparación de cerco', monto: 85.5 }, admin);
  assert.equal(r.estado, 201, JSON.stringify(r.json));
  creados.push(r.json.id);
  assert.match(r.json.id, /^C\d+$/);
  const c = (await pool.query("SELECT * FROM comercial.cargos WHERE proyecto_id='sart' AND id=$1", [r.json.id])).rows[0];
  assert.equal(c.unidad_id, vendida.id);
  assert.equal(Number(c.monto), 85.5);
  assert.equal(c.estado, 'Pendiente');
  assert.equal(c.propietario, vendida.propietario);
  const aud = await pool.query("SELECT 1 FROM seguridad.auditoria WHERE accion='crear_cargo' AND entidad_id LIKE $1", ['%' + r.json.id]);
  assert.ok(aud.rowCount, 'queda auditado');
});

test('Cargos nuevos: validaciones y permisos', async () => {
  assert.equal((await pedir('POST', '/comercial/sart/cargos', { unidad_id: vendida.id, concepto: 'x', monto: 10 }, admin)).estado, 400);
  assert.equal((await pedir('POST', '/comercial/sart/cargos', { unidad_id: vendida.id, concepto: 'Limpieza', monto: 0 }, admin)).estado, 400);
  assert.equal((await pedir('POST', '/comercial/sart/cargos', { unidad_id: vendida.id, concepto: 'Limpieza', monto: 200000 }, admin)).estado, 400);
  if (libre) assert.equal((await pedir('POST', '/comercial/sart/cargos', { unidad_id: libre.id, concepto: 'Limpieza', monto: 10 }, admin)).estado, 422);
  assert.equal((await pedir('POST', '/comercial/sart/cargos', { unidad_id: 'NO-EXISTE', concepto: 'Limpieza', monto: 10 }, admin)).estado, 404);
  assert.equal((await pedir('POST', '/comercial/sart/cargos', { unidad_id: vendida.id, concepto: 'Limpieza', monto: 10 }, oper)).estado, 403);
  assert.equal((await pedir('POST', '/comercial/sart/cargos', { unidad_id: vendida.id, concepto: 'Limpieza', monto: 10 }, prop)).estado, 403);
});

test('Comercialización: reservar, confirmar y respetar el estado de la unidad', async t => {
  if (!libre) return t.skip('no hay unidades disponibles en la demostración');
  const ruta = `/comercial/sart/unidades/${encodeURIComponent(libre.id)}/accion`;
  assert.equal((await pedir('POST', ruta, { accion: 'reservar', comprador: 'Ana Prueba', modalidad: 'credito' }, oper)).estado, 403);
  assert.equal((await pedir('POST', ruta, { accion: 'reservar', comprador: 'A' }, admin)).estado, 400);
  assert.equal((await pedir('POST', ruta, { accion: 'confirmar' }, admin)).estado, 409);   // no está reservada
  assert.equal((await pedir('POST', ruta, { accion: 'volar' }, admin)).estado, 400);
  const r = await pedir('POST', ruta, { accion: 'reservar', comprador: 'Ana Prueba', modalidad: 'contado' }, admin);
  assert.equal(r.estado, 200, JSON.stringify(r.json));
  let u = await unidad(libre.id);
  assert.equal(u.estado, 'reservado'); assert.equal(u.propietario, 'Ana Prueba'); assert.equal(u.modo_pago, 'contado');
  assert.equal((await pedir('POST', ruta, { accion: 'confirmar' }, admin)).estado, 200);
  u = await unidad(libre.id);
  assert.equal(u.estado, 'vendido');
  assert.equal((await pedir('POST', ruta, { accion: 'liberar' }, admin)).estado, 409);     // vendida: no se libera
});

test('Comercialización: no se libera una unidad con usuario propietario activo', async t => {
  if (!reservada) return t.skip('no hay unidades reservadas en la demostración');
  const ruta = `/comercial/sart/unidades/${encodeURIComponent(reservada.id)}/accion`;
  const email = 'prueba.liberar@correo.com';
  await pool.query("DELETE FROM seguridad.usuarios WHERE email=$1", [email]);
  await pool.query(`INSERT INTO seguridad.usuarios(email,hash_contrasena,nombre,cargo,rol,iniciales,color,proyecto_id,unidad_id)
    VALUES ($1,'x','Prueba Liberar','Propietario','prop','PL','#002E6D','sart',$2)`, [email, reservada.id]);
  try {
    assert.equal((await pedir('POST', ruta, { accion: 'liberar' }, admin)).estado, 409);
  } finally { await pool.query("DELETE FROM seguridad.usuarios WHERE email=$1", [email]); }
  assert.equal((await pedir('POST', ruta, { accion: 'liberar' }, admin)).estado, 200);
  const u = await unidad(reservada.id);
  assert.equal(u.estado, 'disponible'); assert.equal(u.propietario, null);
});

test('Usuarios: un propietario no se asigna a una unidad disponible', async t => {
  const disp = (await pool.query("SELECT id FROM comercial.unidades WHERE proyecto_id='sart' AND estado='disponible' ORDER BY id LIMIT 1")).rows[0];
  if (!disp) return t.skip('no hay unidades disponibles');
  const r = await pedir('POST', '/usuarios', { email: 'nadie.prueba@correo.com', password: 'Clave-Segura-2026', nombre: 'Nadie Prueba', cargo: 'Propietario', rol: 'prop', proyecto_id: 'sart', unidad_id: disp.id }, admin);
  assert.equal(r.estado, 400);
  assert.match(r.json.error?.mensaje || r.json.mensaje || JSON.stringify(r.json), /disponible/);
});

test('Eventos en tiempo real: el equipo recibe el cargo creado', async () => {
  const ctl = new AbortController();
  const r = await fetch(`${B}/eventos/_stream?token=${encodeURIComponent(admin)}`, { signal: ctl.signal });
  assert.equal(r.status, 200);
  assert.match(r.headers.get('content-type'), /text\/event-stream/);
  const lector = r.body.getReader(); const dec = new TextDecoder(); let txt = '';
  const llega = (async () => {
    while (!/event: aviso\ndata:.*cargo/.test(txt)) { const { value, done } = await lector.read(); if (done) break; txt += dec.decode(value, { stream: true }); }
    return txt;
  })();
  await new Promise(s => setTimeout(s, 150));
  const c = await pedir('POST', '/comercial/sart/cargos', { unidad_id: vendida.id, concepto: 'Prueba de eventos', monto: 1 }, admin);
  assert.equal(c.estado, 201); creados.push(c.json.id);
  const salida = await Promise.race([llega, new Promise((_, no) => setTimeout(() => no(new Error('no llegó el evento')), 5000))]);
  ctl.abort();
  const datos = JSON.parse(salida.match(/event: aviso\ndata:(.*)/g).pop().replace(/^event: aviso\ndata:/, ''));
  assert.equal(datos.proyecto, 'sart');
  assert.equal(datos.autor, 'admin@atlasocoro.com');
  assert.ok(datos.en);
});

test('Eventos: sin sesión no hay canal', async () => {
  const r = await fetch(`${B}/eventos/_stream`);
  assert.equal(r.status, 401);
  await r.text();
});

test('Diagnóstico de notificaciones push', async () => {
  const token = 'ExponentPushToken[prueba-diagnostico]';
  const uid = (await pool.query("SELECT id FROM seguridad.usuarios WHERE email='m.delgado@correo.com'")).rows[0].id;
  await pool.query("INSERT INTO residente.dispositivos(token, usuario_id, plataforma) VALUES ($1,$2,'android') ON CONFLICT (token) DO NOTHING", [token, uid]);
  try {
  const r = await pedir('GET', '/gestion-residentes/push?proyecto=sart', null, admin);
  assert.equal(r.estado, 200, JSON.stringify(r.json));
  assert.equal(r.json.habilitado, false);
  const d = r.json.dispositivos.find(x => x.usuarioId === uid);
  assert.ok(d, 'lista el teléfono registrado');
  assert.equal(d.unidad, 'M3-13'); assert.equal(d.plataforma, 'android'); assert.ok(d.registrado);
  assert.equal((await pedir('GET', '/gestion-residentes/push?proyecto=sart', null, prop)).estado, 403);
  const p = await pedir('POST', '/gestion-residentes/push/prueba', { proyecto_id: 'sart' }, admin);
  assert.equal(p.estado, 200, JSON.stringify(p.json));
  assert.equal(typeof p.json.dispositivos, 'number');
  assert.equal((await pedir('POST', '/gestion-residentes/push/prueba', { proyecto_id: 'sart' }, prop)).estado, 403);
  } finally { await pool.query('DELETE FROM residente.dispositivos WHERE token=$1', [token]); }
});
