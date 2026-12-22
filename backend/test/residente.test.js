// Pruebas de la app de residentes (/api/residente) y de su atención web (/api/gestion-residentes).
// Requieren la base migrada y sembrada con datos de demostración (npm run db:reiniciar).
process.env.PUSH_HABILITADO = 'false';   // sin envíos reales a Expo durante las pruebas
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { crearApp } from '../src/server.js';
import { pool } from '../src/db/pool.js';
import { planDe, saldoDe, fechaCuota, liquidacionAlquiler } from '../src/servicios/cuenta-propietario.js';

let srv, B, prop, admin, oper, inv;
const PNG = Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6360000002000154a24f5d0000000049454e44ae426082', 'hex');

const pedir = async (m, p, cuerpo, token) => {
  const r = await fetch(B + p, { method: m, headers: { 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}) }, body: cuerpo ? JSON.stringify(cuerpo) : undefined });
  const t = await r.text();
  return { estado: r.status, json: t ? JSON.parse(t) : null };
};
const ingresar = async (email, password, extra = {}) => (await pedir('POST', '/auth/ingresar', { email, password, ...extra })).json?.token;
const declarar = async (campos, { archivo = PNG, tipo = 'image/png', token = prop } = {}) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(campos)) f.append(k, String(v));
  if (archivo) f.append('comprobante', new Blob([archivo], { type: tipo }), 'comprobante.png');
  const r = await fetch(B + '/residente/pagos', { method: 'POST', headers: { authorization: 'Bearer ' + token }, body: f });
  return { estado: r.status, json: await r.json() };
};
const hoy = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Belize', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());

before(async () => {
  srv = crearApp().listen(0); B = `http://localhost:${srv.address().port}/api`;
  // Estado conocido de la unidad de María Delgado (M3-13): 31 cuotas pagadas y sin pagos ni solicitudes previas
  await pool.query("DELETE FROM residente.pagos WHERE unidad_id='M3-13'");
  await pool.query("DELETE FROM comercial.cargos WHERE proyecto_id='sart' AND id LIKE 'SV%'");
  await pool.query("DELETE FROM residente.solicitudes WHERE unidad_id='M3-13'");
  await pool.query("UPDATE comercial.unidades SET cuotas_pagadas=31 WHERE proyecto_id='sart' AND id='M3-13'");
  await pool.query("UPDATE comercial.cargos SET estado='Pendiente', medio_pago='—' WHERE proyecto_id='sart' AND id IN ('F74','F76','F77')");
  await pool.query('UPDATE seguridad.usuarios SET intentos_fallidos=0, bloqueado_hasta=NULL');
  prop = await ingresar('m.delgado@correo.com', 'Casa2026', { dispositivo: 'movil' });
  admin = await ingresar('admin@atlasocoro.com', 'Atlas2026');
  oper = await ingresar('operaciones@atlasocoro.com', 'Obra2026');
  inv = await ingresar('inversion@atlasocoro.com', 'Banca2026');
});
after(async () => { srv.close(); await pool.end(); });

// ---------- Reglas de cálculo (iguales a la web) ----------
test('plan de pagos: sistema francés igual que la interfaz web', () => {
  const u = { tipo: 'casa', precio: 105600, propietario: 'María Delgado', modo_pago: 'credito', estado: 'vendido', cuotas_pagadas: 31 };
  const pl = planDe(u);
  assert.equal(pl.n, 120);
  assert.equal(Math.round(pl.total * 100) / 100, 1282.36);      // = cargo F74 «Cuota de casa a crédito» de la semilla
  assert.ok(saldoDe(u) > 0 && saldoDe(u) < 105600 * 0.9);
  assert.equal(saldoDe({ ...u, estado: 'reservado' }), 0);
  assert.equal(fechaCuota(1), '2024-03-20');
  assert.equal(fechaCuota(13), '2025-03-20');
  const l = liquidacionAlquiler([{ id: 'R1', canal: 'booking', noches: 2, tarifa: 100, dia_inicio: 0, dia_fin: 2 }], [{ codigo: 'booking', nombre: 'Booking.com', comision: 0.15 }], { gestion: 0.2, limpieza: 55, dias: 31 });
  assert.equal(l.neto, 200 - 30 - 34 - 55);
});

// ---------- Acceso ----------
test('sesión móvil: solo propietarios', async () => {
  assert.ok(prop);
  const r = await pedir('POST', '/auth/ingresar', { email: 'admin@atlasocoro.com', password: 'Atlas2026', dispositivo: 'movil' });
  assert.equal(r.estado, 403);
  assert.equal(r.json.codigo, 'solo_propietarios');
  const { jti } = JSON.parse(Buffer.from(prop.split('.')[1], 'base64url').toString());
  const s = (await pool.query('SELECT expira_en - emitida_en d FROM seguridad.sesiones WHERE jti=$1', [jti])).rows[0];
  assert.ok(s.d.days >= 29, 'la sesión móvil dura 30 días');
});

test('la API del residente rechaza otros perfiles y pide sesión', async () => {
  assert.equal((await pedir('GET', '/residente/inicio')).estado, 401);
  assert.equal((await pedir('GET', '/residente/inicio', null, admin)).estado, 403);
  assert.equal((await pedir('GET', '/residente/cuenta', null, inv)).estado, 403);
});

test('inicio y estado de cuenta de su unidad', async () => {
  const i = await pedir('GET', '/residente/inicio', null, prop);
  assert.equal(i.estado, 200);
  assert.equal(i.json.unidad.id, 'M3-13');
  assert.equal(i.json.unidad.modeloInfo.nombre, 'Villa Galería');
  assert.equal(i.json.plan.cuotasPagadas, 31);
  assert.equal(i.json.plan.proxima.numero, 32);
  const c = await pedir('GET', '/residente/cuenta', null, prop);
  const f74 = c.json.cargos.find(x => x.id === 'F74');
  assert.equal(f74.esCuota, true);
  assert.equal(f74.pagable, false, 'las cuotas del plan no se pagan como cargo suelto');
  assert.ok(c.json.cargos.every(x => x.id !== 'F1'), 'solo ve sus cargos');
  assert.deepEqual(c.json.medios, ['Wire', 'Zelle', 'Transferencia', 'PayPal']);
});

// ---------- Pagos declarados ----------
test('declarar pago de cuotas: en orden, monto del servidor, una sola declaración en revisión', async () => {
  const r = await declarar({ tipo: 'cuotas', cantidad: 2, medio: 'Zelle', referencia: 'ZL-778812', fecha_pago: hoy(), monto: 1 });
  assert.equal(r.estado, 201, JSON.stringify(r.json));
  assert.equal(r.json.cuotaDesde, 32);
  assert.equal(r.json.cuotaHasta, 33);
  assert.equal(r.json.monto, 2564.72, 'el monto lo calcula el servidor, no el teléfono');
  assert.equal(r.json.estado, 'En revisión');
  assert.equal((await declarar({ tipo: 'cuotas', cantidad: 1, medio: 'Wire', referencia: 'W-1', fecha_pago: hoy() })).estado, 409);
  const c = await pedir('GET', '/residente/cuenta', null, prop);
  assert.equal(c.json.plan.cuotas.find(k => k.numero === 32).estado, 'En revisión');
  assert.equal(c.json.plan.cuotasPagadas, 31, 'declarar no cambia el estado de cuenta');
});

test('declarar pago de cargos: no cuotas, no pagados, sin duplicar', async () => {
  assert.equal((await declarar({ tipo: 'cargos', cargos: 'F74', medio: 'Wire', referencia: 'W-55', fecha_pago: hoy() })).estado, 422);
  assert.equal((await declarar({ tipo: 'cargos', cargos: 'F75', medio: 'Wire', referencia: 'W-55', fecha_pago: hoy() })).estado, 422);   // ya pagado
  assert.equal((await declarar({ tipo: 'cargos', cargos: 'F1', medio: 'Wire', referencia: 'W-55', fecha_pago: hoy() })).estado, 400);    // de otra unidad
  const r = await declarar({ tipo: 'cargos', cargos: 'F76,F77', medio: 'Transferencia', referencia: 'TR-0091', fecha_pago: hoy() });
  assert.equal(r.estado, 201);
  assert.equal(r.json.monto, 173.86);
  assert.equal((await declarar({ tipo: 'cargos', cargos: 'F76', medio: 'Wire', referencia: 'W-56', fecha_pago: hoy() })).estado, 409);
});

test('validaciones del pago declarado', async () => {
  assert.equal((await declarar({ tipo: 'cargos', cargos: 'F76', medio: 'Wire', referencia: 'W-1', fecha_pago: '2999-01-01' })).estado, 400);
  assert.equal((await declarar({ tipo: 'cargos', cargos: 'F76', medio: 'Efectivo', referencia: 'W-1', fecha_pago: hoy() })).estado, 400);
  assert.equal((await declarar({ tipo: 'cargos', cargos: 'F76', medio: 'Wire', referencia: 'W-1', fecha_pago: hoy() }, { archivo: null })).estado, 400);
  assert.equal((await declarar({ tipo: 'cargos', cargos: 'F76', medio: 'Wire', referencia: 'W-1', fecha_pago: hoy() }, { tipo: 'text/html' })).estado, 415);
});

test('el comprobante es privado: no se sirve en /_blob', async () => {
  const p = (await pool.query("SELECT id, comprobante_id FROM residente.pagos WHERE unidad_id='M3-13' AND tipo='cuotas'")).rows[0];
  const base = B.replace('/api', '');
  assert.equal((await fetch(`${base}/_blob/${p.comprobante_id}`)).status, 404);
  const r = await fetch(`${B}/residente/pagos/${p.id}/comprobante`, { headers: { authorization: 'Bearer ' + prop } });
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('content-type'), 'image/png');
});

test('validar pago: solo con Contabilidad; avanza cuotas y emite recibo', async () => {
  const p = (await pool.query("SELECT id FROM residente.pagos WHERE unidad_id='M3-13' AND tipo='cuotas'")).rows[0];
  assert.equal((await pedir('POST', `/gestion-residentes/pagos/${p.id}/validar`, {}, oper)).estado, 403, 'el operativo no tiene Contabilidad');
  assert.equal((await pedir('GET', '/gestion-residentes/pagos?proyecto=sart', null, inv)).estado, 403);
  const v = await pedir('POST', `/gestion-residentes/pagos/${p.id}/validar`, {}, admin);
  assert.equal(v.estado, 200, JSON.stringify(v.json));
  assert.equal(v.json.recibo, `AO-M3-13-P${String(p.id).padStart(5, '0')}`);
  assert.equal((await pedir('POST', `/gestion-residentes/pagos/${p.id}/validar`, {}, admin)).estado, 409, 'no se valida dos veces');
  const c = await pedir('GET', '/residente/cuenta', null, prop);
  assert.equal(c.json.plan.cuotasPagadas, 33);
  assert.equal(c.json.cargos.find(x => x.id === 'F74').estado, 'Pagado');
  const rc = await pedir('GET', '/residente/recibos/cuotas/33', null, prop);
  assert.equal(rc.json.recibo, 'AO-M3-13-033');
  assert.equal((await pedir('GET', '/residente/recibos/cuotas/34', null, prop)).estado, 404);
});

test('rechazar pago: exige motivo y libera los cargos', async () => {
  const p = (await pool.query("SELECT id FROM residente.pagos WHERE unidad_id='M3-13' AND tipo='cargos' AND estado='En revisión'")).rows[0];
  assert.equal((await pedir('POST', `/gestion-residentes/pagos/${p.id}/rechazar`, { motivo: 'no' }, admin)).estado, 400);
  const r = await pedir('POST', `/gestion-residentes/pagos/${p.id}/rechazar`, { motivo: 'El comprobante no es legible.' }, admin);
  assert.equal(r.json.estado, 'Rechazado');
  const c = await pedir('GET', '/residente/cuenta', null, prop);
  assert.equal(c.json.cargos.find(x => x.id === 'F76').pagable, true);
  const a = (await pool.query("SELECT accion FROM seguridad.auditoria WHERE entidad='residente.pagos' ORDER BY id")).rows.map(x => x.accion);
  for (const k of ['declarar_pago', 'validar_pago', 'rechazar_pago']) assert.ok(a.includes(k), k);
});

// ---------- Servicios ----------
test('solicitar servicio: cargo pendiente, cancelación y avance desde la web', async () => {
  const cat = await pedir('GET', '/residente/servicios', null, prop);
  const internet = cat.json.servicios.find(s => s.periodo === 'mes');
  assert.ok(internet, 'hay servicios mensuales');
  assert.equal((await pedir('POST', '/residente/solicitudes', { servicio: 'Inventado', cantidad: 1, fecha_inicio: hoy() }, prop)).estado, 400);
  assert.equal((await pedir('POST', '/residente/solicitudes', { servicio: internet.nombre, cantidad: 1, fecha_inicio: '2020-01-01' }, prop)).estado, 400);
  const s = await pedir('POST', '/residente/solicitudes', { servicio: 'Limpieza de piscinas', cantidad: 3, fecha_inicio: hoy(), nota: 'Por la tarde' }, prop);
  assert.equal(s.estado, 201);
  assert.equal(s.json.total, 90);
  let c = await pedir('GET', '/residente/cuenta', null, prop);
  assert.equal(c.json.cargos.find(x => x.id === s.json.cargoId).estado, 'Pendiente');
  assert.equal((await pedir('POST', `/residente/solicitudes/${s.json.id}/cancelar`, {}, prop)).json.estado, 'Cancelada');
  c = await pedir('GET', '/residente/cuenta', null, prop);
  assert.ok(!c.json.cargos.some(x => x.id === s.json.cargoId), 'al cancelar se quita el cargo');

  const s2 = await pedir('POST', '/residente/solicitudes', { servicio: internet.nombre, cantidad: 2, fecha_inicio: hoy() }, prop);
  assert.equal(s2.json.servicio, internet.concepto);
  assert.equal((await pedir('PATCH', `/gestion-residentes/solicitudes/${s2.json.id}`, { estado: 'Completada' }, oper)).estado, 422);
  assert.equal((await pedir('PATCH', `/gestion-residentes/solicitudes/${s2.json.id}`, { estado: 'Programada' }, oper)).estado, 200);
  assert.equal((await pedir('POST', `/residente/solicitudes/${s2.json.id}/cancelar`, {}, prop)).estado, 422, 'programada: ya no se cancela desde la app');
});

// ---------- Avisos y teléfonos ----------
test('avisos: el propietario lee los de su desarrollo; la administración publica', async () => {
  let a = await pedir('GET', '/residente/avisos', null, prop);
  const antes = a.json.avisos.length;
  assert.ok(antes >= 3);
  assert.equal((await pedir('POST', '/gestion-residentes/avisos', { proyecto_id: 'sart', tipo: 'general', titulo: 'Prueba', cuerpo: 'Texto de prueba' }, inv)).estado, 403);
  const n = await pedir('POST', '/gestion-residentes/avisos', { proyecto_id: 'sart', tipo: 'servicio', titulo: 'Corte programado', cuerpo: 'Mañana de 8 a 10.' }, oper);
  assert.equal(n.estado, 201);
  assert.equal((await pedir('POST', '/gestion-residentes/avisos', { proyecto_id: 'prucia', tipo: 'general', titulo: 'Otro desarrollo', cuerpo: 'No debe verse en sart.' }, admin)).estado, 201);
  a = await pedir('GET', '/residente/avisos', null, prop);
  assert.equal(a.json.avisos.length, antes + 1);
  assert.equal(a.json.avisos[0].leido, false);
  assert.equal((await pedir('POST', '/residente/avisos/leidos', {}, prop)).estado, 204);
  assert.equal((await pedir('GET', '/residente/inicio', null, prop)).json.avisosNoLeidos, 0);
});

test('registro de teléfono para notificaciones', async () => {
  assert.equal((await pedir('POST', '/residente/dispositivos', { token: 'cualquier-cosa', plataforma: 'android' }, prop)).estado, 400);
  assert.equal((await pedir('POST', '/residente/dispositivos', { token: 'ExponentPushToken[prueba-1234567890]', plataforma: 'android' }, prop)).estado, 204);
  assert.equal((await pedir('POST', '/residente/dispositivos/baja', { token: 'ExponentPushToken[prueba-1234567890]' }, prop)).estado, 204);
});
