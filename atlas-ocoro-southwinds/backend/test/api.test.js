// Pruebas de humo de la API. Requieren la base migrada y sembrada (npm run db:reiniciar).
//   npm test
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { crearApp } from '../src/server.js';
import { pool } from '../src/db/pool.js';

let srv, B;
before(async () => { srv = crearApp().listen(0); B = `http://localhost:${srv.address().port}/api`; });
after(async () => { srv.close(); await pool.end(); });

const pedir = async (m, p, cuerpo, token) => {
  const r = await fetch(B + p, { method: m, headers: { 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}) }, body: cuerpo ? JSON.stringify(cuerpo) : undefined });
  return { estado: r.status, json: r.status === 204 ? null : await r.json() };
};
const ingresar = async (email, password) => (await pedir('POST', '/auth/ingresar', { email, password })).json.token;

test('salud', async () => { assert.equal((await pedir('GET', '/salud')).json.ok, true); });

test('los cinco perfiles del prototipo pueden ingresar', async () => {
  for (const [e, p] of [['admin@atlasocoro.com', 'Atlas2026'], ['operaciones@atlasocoro.com', 'Obra2026'], ['tecnico@arqplan.com', 'Urbano2026'], ['inversion@atlasocoro.com', 'Banca2026'], ['m.delgado@correo.com', 'Casa2026']])
    assert.ok(await ingresar(e, p), e);
});

test('contraseña incorrecta → 401', async () => {
  assert.equal((await pedir('POST', '/auth/ingresar', { email: 'admin@atlasocoro.com', password: 'mal' })).estado, 401);
  await pool.query("UPDATE seguridad.usuarios SET intentos_fallidos=0, bloqueado_hasta=NULL");
});

test('sin sesión no se lee el POA, pero sí las imágenes', async () => {
  assert.equal((await pedir('GET', '/db/poa_partidas')).estado, 401);
  assert.equal((await pedir('GET', '/db/imagenes')).estado, 200);
});

test('inversor: lectura sí, escritura no', async () => {
  const t = await ingresar('inversion@atlasocoro.com', 'Banca2026');
  assert.equal((await pedir('GET', '/db/poa_hitos', null, t)).estado, 200);
  assert.equal((await pedir('PATCH', '/db/poa_hitos/H01', { estado: 'Cumplido' }, t)).estado, 403);
});

test('regla de negocio: el compromiso no supera el presupuesto', async () => {
  const t = await ingresar('operaciones@atlasocoro.com', 'Obra2026');
  const r = await pedir('PUT', '/db/poa_mov/MV-prueba', { partida: 'SW-01-001', tipo: 'comp', monto: 10_000_000 }, t);
  assert.equal(r.estado, 422);
});

test('propietario: solo su unidad', async () => {
  const t = await ingresar('m.delgado@correo.com', 'Casa2026');
  const r = await pedir('GET', '/comercial/sart/unidades', null, t);
  assert.deepEqual(r.json.unidades.map(u => u.id), ['M3-13']);
  assert.equal((await pedir('GET', '/comercial/prucia/unidades', null, t)).estado, 403);
});

test('cerrar sesión revoca el token', async () => {
  const t = await ingresar('tecnico@arqplan.com', 'Urbano2026');
  assert.equal((await pedir('POST', '/auth/salir', {}, t)).estado, 204);
  assert.equal((await pedir('GET', '/auth/yo', null, t)).estado, 401);
});

// ---------- Usuarios, roles y permisos ----------
const ADMIN = ['admin@atlasocoro.com', 'Atlas2026'];

test('el menú de cada rol viene del servidor', async () => {
  const t = await ingresar(...ADMIN);
  const yo = (await pedir('GET', '/auth/yo', null, t)).json;
  assert.equal(yo.permisos.rol.codigo, 'admin');
  assert.ok(yo.permisos.menu.some(m => m.modulo === 'usuarios' && m.acceso === 'E'));
  const ti = await ingresar('inversion@atlasocoro.com', 'Banca2026');
  const inv = (await pedir('GET', '/auth/yo', null, ti)).json.permisos;
  assert.ok(inv.menu.every(m => m.acceso === 'L'));
  assert.ok(!inv.menu.some(m => m.modulo === 'usuarios'));
});

test('solo el Administrador general administra usuarios', async () => {
  const to = await ingresar('operaciones@atlasocoro.com', 'Obra2026');
  assert.equal((await pedir('GET', '/usuarios', null, to)).estado, 403);
  assert.equal((await pedir('GET', '/usuarios/auditoria', null, to)).estado, 403);
  const ta = await ingresar(...ADMIN);
  assert.equal((await pedir('GET', '/usuarios', null, ta)).estado, 200);
  assert.equal((await pedir('GET', '/usuarios/permisos', null, ta)).json.roles.length, 5);
  assert.equal((await pedir('GET', '/usuarios/auditoria', null, ta)).estado, 200);
});

test('alta, validaciones, edición y desactivación de un usuario', async () => {
  const t = await ingresar(...ADMIN);
  await pool.query("DELETE FROM seguridad.usuarios WHERE email='prueba.alta@atlasocoro.com'");
  const base = { email: 'prueba.alta@atlasocoro.com', nombre: 'Prueba Alta', cargo: 'Analista', rol: 'tecnico', password: 'ClaveSegura2026' };
  assert.equal((await pedir('POST', '/usuarios', { ...base, password: 'corta1' }, t)).estado, 400);
  assert.equal((await pedir('POST', '/usuarios', { ...base, rol: 'superusuario' }, t)).estado, 400);
  assert.equal((await pedir('POST', '/usuarios', { ...base, email: 'no-es-correo' }, t)).estado, 400);
  assert.equal((await pedir('POST', '/usuarios', { ...base, rol: 'prop' }, t)).estado, 400);   // sin unidad
  const r = await pedir('POST', '/usuarios', base, t);
  assert.equal(r.estado, 201);
  assert.equal((await pedir('POST', '/usuarios', base, t)).estado, 409);                       // correo repetido
  const tu = await ingresar(base.email, base.password);
  assert.ok(tu);
  assert.equal((await pedir('PATCH', '/usuarios/' + r.json.id, { rol: 'inversor' }, t)).estado, 200);
  assert.equal((await pedir('GET', '/auth/yo', null, tu)).estado, 401);                         // cambio de rol cierra sus sesiones
  assert.equal((await pedir('PATCH', '/usuarios/' + r.json.id, { activo: false }, t)).estado, 200);
  assert.equal((await pedir('POST', '/auth/ingresar', { email: base.email, password: base.password })).estado, 423);
  await pool.query('DELETE FROM seguridad.usuarios WHERE id=$1', [r.json.id]);
});

test('no se puede dejar el sistema sin Administrador general', async () => {
  const t = await ingresar(...ADMIN);
  const yo = (await pool.query("SELECT id FROM seguridad.usuarios WHERE email=$1", [ADMIN[0]])).rows[0];
  assert.equal((await pedir('PATCH', '/usuarios/' + yo.id, { activo: false }, t)).estado, 409);
  assert.equal((await pedir('PATCH', '/usuarios/' + yo.id, { rol: 'operativo' }, t)).estado, 409);
});

test('datos comerciales solo para roles con módulos que los usan', async () => {
  const tt = await ingresar('tecnico@arqplan.com', 'Urbano2026');
  assert.equal((await pedir('GET', '/comercial/sart/unidades', null, tt)).estado, 403);
  const ti = await ingresar('inversion@atlasocoro.com', 'Banca2026');
  assert.equal((await pedir('GET', '/comercial/sart/cargos', null, ti)).estado, 200);
  assert.equal((await pedir('GET', '/comercial/sart/visitas', null, ti)).estado, 403);
});

test('cambiar la contraseña propia', async () => {
  const t = await ingresar('operaciones@atlasocoro.com', 'Obra2026');
  assert.equal((await pedir('POST', '/auth/cambiar-contrasena', { actual: 'mal', nueva: 'NuevaClave2026' }, t)).estado, 400);
  assert.equal((await pedir('POST', '/auth/cambiar-contrasena', { actual: 'Obra2026', nueva: 'sinnumeros' }, t)).estado, 400);
  assert.equal((await pedir('POST', '/auth/cambiar-contrasena', { actual: 'Obra2026', nueva: 'NuevaClave2026' }, t)).estado, 204);
  assert.ok(await ingresar('operaciones@atlasocoro.com', 'NuevaClave2026'));
  const bcrypt = (await import('bcryptjs')).default;
  await pool.query("UPDATE seguridad.usuarios SET hash_contrasena=$1 WHERE email='operaciones@atlasocoro.com'", [await bcrypt.hash('Obra2026', 4)]);
});

test('en producción no se publica la lista de perfiles', async () => {
  const { config } = await import('../src/config.js');
  const antes = config.modoDemo; config.modoDemo = false;
  try { assert.deepEqual((await pedir('GET', '/auth/perfiles')).json, { modoDemo: false, perfiles: [] }); }
  finally { config.modoDemo = antes; }
});

test('errores de PostgreSQL no devuelven 500', async () => {
  const t = await ingresar(...ADMIN);
  assert.equal((await pedir('PATCH', '/usuarios/00000000-0000-0000-0000-000000000000', { nombre: 'X' }, t)).estado, 404);
});
