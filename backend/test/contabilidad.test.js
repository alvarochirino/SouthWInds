// Contabilidad: registrar el cobro de cargos (POST /api/comercial/:proyecto/cargos/pagos).
// Requiere la base sembrada con la demostración. Usa unidades distintas de M3-13 (la de residente.test.js,
// que corre en paralelo) y deja los datos como estaban.
process.env.PUSH_HABILITADO = 'false';
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { crearApp } from '../src/server.js';
import { pool } from '../src/db/pool.js';

let srv, B, admin, oper, inv, prop;
let mora, cuotaMora, otro, declaradoId, respaldo;

const pedir = async (m, p, cuerpo, token) => {
  const r = await fetch(B + p, { method: m, headers: { 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}) }, body: cuerpo ? JSON.stringify(cuerpo) : undefined });
  const t = await r.text();
  return { estado: r.status, json: t ? JSON.parse(t) : null };
};
const ingresar = async (email, password) => (await pedir('POST', '/auth/ingresar', { email, password })).json?.token;
const pagar = (cuerpo, token = admin) => pedir('POST', '/comercial/sart/cargos/pagos', cuerpo, token);

before(async () => {
  srv = crearApp().listen(0); B = `http://localhost:${srv.address().port}/api`;
  await pool.query('UPDATE seguridad.usuarios SET intentos_fallidos=0, bloqueado_hasta=NULL');
  admin = await ingresar('admin@atlasocoro.com', 'Atlas2026');
  oper = await ingresar('operaciones@atlasocoro.com', 'Obra2026');
  inv = await ingresar('inversion@atlasocoro.com', 'Banca2026');
  prop = await ingresar('m.delgado@correo.com', 'Casa2026');
  // Una unidad en mora con su cuota sin pagar, y un cargo pendiente de otra unidad
  mora = (await pool.query(`SELECT u.* FROM comercial.unidades u WHERE u.proyecto_id='sart' AND u.estado='mora' AND u.modo_pago='credito' AND u.id<>'M3-13'
     AND EXISTS (SELECT 1 FROM comercial.cargos c WHERE c.proyecto_id=u.proyecto_id AND c.unidad_id=u.id AND c.concepto ILIKE 'Cuota%' AND c.estado<>'Pagado')
     ORDER BY u.id LIMIT 1`)).rows[0];
  cuotaMora = (await pool.query(`SELECT * FROM comercial.cargos WHERE proyecto_id='sart' AND unidad_id=$1 AND concepto ILIKE 'Cuota%' AND estado<>'Pagado' LIMIT 1`, [mora.id])).rows[0];
  otro = (await pool.query(`SELECT * FROM comercial.cargos WHERE proyecto_id='sart' AND estado='Pendiente' AND concepto NOT ILIKE 'Cuota%' AND unidad_id NOT IN ('M3-13',$1) ORDER BY id LIMIT 1`, [mora.id])).rows[0];
  respaldo = { unidad: { estado: mora.estado, pag: mora.cuotas_pagadas }, cuota: { estado: cuotaMora.estado, medio: cuotaMora.medio_pago }, otro: { estado: otro.estado, medio: otro.medio_pago } };
  // El propietario de «otro» ya declaró su pago desde la app (en revisión)
  const uid = (await pool.query("SELECT id FROM seguridad.usuarios WHERE email='m.delgado@correo.com'")).rows[0].id;
  declaradoId = (await pool.query(`INSERT INTO residente.pagos(proyecto_id, unidad_id, usuario_id, tipo, cargos, monto, medio, referencia, fecha_pago)
     VALUES ('sart',$1,$2,'cargos',$3,$4,'Zelle','PRUEBA-CONTA',CURRENT_DATE) RETURNING id`, [otro.unidad_id, uid, [otro.id], otro.monto])).rows[0].id;
});
after(async () => {
  await pool.query('DELETE FROM residente.pagos WHERE id=$1', [declaradoId]);
  await pool.query('UPDATE comercial.unidades SET estado=$2, cuotas_pagadas=$3 WHERE proyecto_id=\'sart\' AND id=$1', [mora.id, respaldo.unidad.estado, respaldo.unidad.pag]);
  await pool.query('UPDATE comercial.cargos SET estado=$2, medio_pago=$3 WHERE proyecto_id=\'sart\' AND id=$1', [cuotaMora.id, respaldo.cuota.estado, respaldo.cuota.medio]);
  await pool.query('UPDATE comercial.cargos SET estado=$2, medio_pago=$3 WHERE proyecto_id=\'sart\' AND id=$1', [otro.id, respaldo.otro.estado, respaldo.otro.medio]);
  srv.close(); await pool.end();
});

test('registrar pago: solo con Contabilidad en edición', async () => {
  assert.equal((await pagar({ ids: [otro.id], medio: 'Wire' }, inv)).estado, 403);    // inversor: sin «conta»
  assert.equal((await pagar({ ids: [otro.id], medio: 'Wire' }, oper)).estado, 403);   // operativo: sin «conta»
  const p = await pagar({ ids: [otro.id], medio: 'Wire' }, prop);                      // el propietario declara con comprobante
  assert.equal(p.estado, 403);
  assert.equal((await pedir('POST', '/comercial/sart/cargos/pagos', { ids: [otro.id], medio: 'Wire' })).estado, 401);
});

test('registrar pago: valida los datos', async () => {
  assert.equal((await pagar({ ids: [], medio: 'Wire' })).estado, 400);
  assert.equal((await pagar({ ids: [cuotaMora.id], medio: 'Efectivo' })).estado, 400);
  assert.equal((await pagar({ ids: ['NO-EXISTE'], medio: 'Wire' })).estado, 404);
});

test('registrar pago: no cobra lo que el propietario declaró desde la app', async () => {
  const r = await pagar({ ids: [otro.id], medio: 'Wire' });
  assert.equal(r.estado, 409);
  assert.match(r.json.mensaje, /App de residentes/);
  assert.equal((await pool.query("SELECT estado FROM comercial.cargos WHERE proyecto_id='sart' AND id=$1", [otro.id])).rows[0].estado, 'Pendiente');
});

test('registrar pago: la cuota de una unidad en mora la regulariza (regla del prototipo)', async () => {
  const r = await pagar({ ids: [cuotaMora.id], medio: 'Zelle' });
  assert.equal(r.estado, 200, JSON.stringify(r.json));
  assert.equal(r.json.cargos[0].estado, 'Pagado');
  assert.equal(r.json.cargos[0].medio_pago, 'Zelle');
  const u = r.json.unidades.find(x => x.id === mora.id);
  assert.equal(u.estado, 'vendido');
  assert.equal(u.cuotas_pagadas, mora.cuotas_pagadas + 1);
  const a = (await pool.query("SELECT * FROM seguridad.auditoria WHERE accion='registrar_pago' AND entidad_id LIKE $1 ORDER BY id DESC LIMIT 1", [`sart:%${cuotaMora.id}%`])).rows[0];
  assert.ok(a, 'queda en la auditoría');
  // Cobrar dos veces el mismo cargo: conflicto
  assert.equal((await pagar({ ids: [cuotaMora.id], medio: 'Zelle' })).estado, 409);
});

test('libro de cargos: la lectura refleja el cobro', async () => {
  const r = await pedir('GET', '/comercial/sart/cargos', null, admin);
  assert.equal(r.estado, 200);
  assert.equal(r.json.cargos.find(c => c.id === cuotaMora.id).estado, 'Pagado');
});
