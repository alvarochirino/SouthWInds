// Desarrollos comerciales.
// Lectura: cada recurso se entrega solo a los roles que ven algún módulo que lo usa (seguridad.rol_modulos).
// El propietario solo ve su unidad, sus cargos y sus reservas, y solo de su desarrollo.
// Escritura (cada cambio queda en la auditoría y se avisa a la app del propietario y a la web del equipo):
//   · Contabilidad (módulo «conta» con E): registrar cobros y crear cargos.
//   · Comercialización (módulo «comercial» con E): reservar, vender, confirmar, liberar y regularizar unidades.
import { Router } from 'express';
import { q, transaccion } from '../db/pool.js';
import { requiereSesion } from '../middleware/autenticacion.js';
import { veAlgunModulo, accesoModulo } from '../servicios/permisos.js';
import { auditar } from '../servicios/auditoria.js';
import { avisarUnidad, avisarGestion, CANALES } from '../servicios/push.js';
import { prohibido, noEncontrado, invalido, conflicto, reglaNegocio } from '../servicios/errores.js';

export const comercial = Router();
comercial.use(requiereSesion);

const esProp = req => req.usuario.rol === 'prop';
function proyectoPermitido(req) {
  if (esProp(req) && req.params.proyecto !== req.usuario.proyecto_id) throw prohibido('Solo puede consultar el desarrollo de su unidad.');
}

// recurso → [tabla, módulos que justifican el acceso]
const RECURSOS = {
  unidades:          ['unidades',          ['resumen', 'comercial', 'obras', 'finanzas', 'conta', 'energia', 'agua', 'mi']],
  reservas:          ['reservas_alquiler', ['resumen', 'alquiler', 'finanzas', 'renta']],
  cargos:            ['cargos',            ['resumen', 'finanzas', 'conta', 'cuenta']],
  visitas:           ['visitas',           ['comercial']],
  obras:             ['obras',             ['resumen', 'obras']],
  'plantas-agua':    ['plantas_agua',      ['resumen', 'agua']],
  'zonas-presion':   ['zonas_presion',     ['agua', 'consumos']],
  tanques:           ['tanques',           ['agua']],
  'energia-horaria': ['energia_horaria',   ['resumen', 'energia', 'consumos']],
  mrv:               ['mrv_fuentes',       ['mrv', 'respaldos']],
  'mrv-bitacora':    ['mrv_bitacora',      ['mrv']]
};
const DEL_PROPIETARIO = { unidades: 'id', reservas: 'unidad_id', cargos: 'unidad_id' };
const MODULOS_COMERCIALES = [...new Set(Object.values(RECURSOS).flatMap(r => r[1]))];

async function exigirModulo(req, modulos) {
  if (!(await veAlgunModulo(req.usuario.rol, modulos))) throw prohibido('Su perfil no tiene acceso a estos datos comerciales.');
}

comercial.get('/proyectos', async (req, res) => {
  await exigirModulo(req, MODULOS_COMERCIALES);
  const r = esProp(req) ? await q('SELECT * FROM comercial.proyectos WHERE id=$1', [req.usuario.proyecto_id]) : await q('SELECT * FROM comercial.proyectos ORDER BY id');
  res.json({ proyectos: r.rows });
});

comercial.get('/canales', async (req, res) => {
  await exigirModulo(req, ['comercial', 'alquiler', 'renta']);
  res.json({ canales: (await q('SELECT * FROM comercial.canales_venta ORDER BY codigo')).rows });
});
comercial.get('/servicios', async (req, res) => {
  await exigirModulo(req, ['servicios', 'conta', 'finanzas']);
  res.json({ servicios: (await q('SELECT * FROM comercial.servicios_condominio ORDER BY nombre')).rows });
});

// ---------- Contabilidad: registrar el cobro de cargos ----------
// Misma regla que la vista Contabilidad del prototipo (views/finanzas/contabilidad.js → payModal):
//   · los cargos pasan a «Pagado» con el medio de pago;
//   · si la unidad está «en mora» y se cobra una cuota, vuelve a «vendido» y suma una cuota pagada.
// No se cobra lo que el propietario ya declaró desde la app y está en revisión: eso se valida en «App de residentes».
export const MEDIOS_CONTABILIDAD = ['Wire', 'Zelle', 'Stripe', 'PayPal', 'Transferencia'];
const esCuota = concepto => /^Cuota/i.test(concepto || '');
const fila = c => ({ ...c, monto: Number(c.monto) });

comercial.post('/:proyecto/cargos/pagos', async (req, res) => {
  if (esProp(req)) throw prohibido('El propietario declara sus pagos con comprobante desde «Estado de cuenta».');
  if ((await accesoModulo(req.usuario.rol, 'conta')) !== 'E') throw prohibido('Registrar pagos requiere el módulo Contabilidad con edición.');
  const p = req.params.proyecto;
  const ids = Array.isArray(req.body?.ids) ? [...new Set(req.body.ids.map(String).filter(Boolean))] : [];
  if (!ids.length || ids.length > 50) throw invalido('Indique entre 1 y 50 cargos.');
  const medio = String(req.body?.medio || '');
  if (!MEDIOS_CONTABILIDAD.includes(medio)) throw invalido('Medio de pago no válido. Use: ' + MEDIOS_CONTABILIDAD.join(', ') + '.');

  const r = await transaccion(async db => {
    const cs = (await db.query('SELECT * FROM comercial.cargos WHERE proyecto_id=$1 AND id = ANY($2) ORDER BY id FOR UPDATE', [p, ids])).rows;
    if (cs.length !== ids.length) throw noEncontrado('Algún cargo no existe en este desarrollo.');
    const pagados = cs.filter(c => c.estado === 'Pagado');
    if (pagados.length) throw conflicto(`Ya figura(n) como pagado(s): ${pagados.map(c => c.id).join(', ')}.`);
    const unidades = [...new Set(cs.map(c => c.unidad_id))];
    const declarados = (await db.query(`SELECT unidad_id, tipo, cargos FROM residente.pagos
       WHERE proyecto_id=$1 AND unidad_id = ANY($2) AND estado='En revisión'`, [p, unidades])).rows;
    const enRevision = cs.filter(c => declarados.some(d => d.unidad_id === c.unidad_id && (d.tipo === 'cargos' ? d.cargos.includes(c.id) : esCuota(c.concepto))));
    if (enRevision.length) throw conflicto(`El propietario ya declaró el pago de ${enRevision.map(c => c.id).join(', ')} desde la app: valídelo o recháchelo en «App de residentes».`);

    await db.query(`UPDATE comercial.cargos SET estado='Pagado', medio_pago=$3 WHERE proyecto_id=$1 AND id = ANY($2)`, [p, ids, medio]);
    const cambios = [];
    for (const uid of unidades) {
      if (!cs.some(c => c.unidad_id === uid && esCuota(c.concepto))) continue;
      const u = (await db.query('SELECT id, estado, cuotas_pagadas FROM comercial.unidades WHERE proyecto_id=$1 AND id=$2 FOR UPDATE', [p, uid])).rows[0];
      if (u?.estado !== 'mora') continue;
      await db.query(`UPDATE comercial.unidades SET estado='vendido', cuotas_pagadas=cuotas_pagadas+1 WHERE proyecto_id=$1 AND id=$2`, [p, uid]);
      cambios.push({ unidad: uid, antes: { estado: 'mora', cuotas_pagadas: u.cuotas_pagadas }, despues: { estado: 'vendido', cuotas_pagadas: u.cuotas_pagadas + 1 } });
    }
    await auditar(db, { usuario: req.usuario.email, accion: 'registrar_pago', entidad: 'comercial.cargos', entidadId: `${p}:${ids.join(',')}`,
      antes: { cargos: cs.map(c => ({ id: c.id, estado: c.estado })) }, despues: { estado: 'Pagado', medio, unidades: cambios }, ip: req.ip });
    const cargos = (await db.query('SELECT * FROM comercial.cargos WHERE proyecto_id=$1 AND id = ANY($2) ORDER BY id', [p, ids])).rows.map(fila);
    const us = (await db.query('SELECT * FROM comercial.unidades WHERE proyecto_id=$1 AND id = ANY($2)', [p, unidades])).rows;
    return { cargos, unidades: us };
  });

  // Aviso al propietario (app y web) y al resto del equipo
  for (const uid of [...new Set(r.cargos.map(c => c.unidad_id))]) {
    const suyos = r.cargos.filter(c => c.unidad_id === uid);
    const total = suyos.reduce((x, c) => x + c.monto, 0);
    void avisarUnidad(p, uid, { tipo: 'pago_registrado', titulo: 'Pago registrado', cuerpo: `La administración registró su pago de ${suyos.map(c => c.concepto).join(', ')} (US$ ${total.toFixed(2)}).`,
      canal: CANALES.pagos, pantalla: 'cuenta' });
  }
  void avisarGestion(p, { tipo: 'cargo_pagado', titulo: 'Cobro registrado', cuerpo: ids.join(', '), autor: req.usuario.email });
  res.json(r);
});

// ---------- Contabilidad: nuevo cargo (expensas, servicios, otros) ----------
comercial.post('/:proyecto/cargos', async (req, res) => {
  if (esProp(req)) throw prohibido();
  if ((await accesoModulo(req.usuario.rol, 'conta')) !== 'E') throw prohibido('Crear cargos requiere el módulo Contabilidad con edición.');
  const p = req.params.proyecto, b = req.body || {};
  const unidad = String(b.unidad_id || ''), concepto = String(b.concepto || '').replace(/\s+/g, ' ').trim(), monto = Math.round(Number(b.monto) * 100) / 100;
  if (concepto.length < 3 || concepto.length > 80) throw invalido('El concepto debe tener entre 3 y 80 caracteres.');
  if (!(monto > 0 && monto <= 100000)) throw invalido('El monto debe ser mayor que 0 y hasta US$ 100.000.');
  const c = await transaccion(async db => {
    const u = (await db.query('SELECT id, estado, propietario FROM comercial.unidades WHERE proyecto_id=$1 AND id=$2', [p, unidad])).rows[0];
    if (!u) throw noEncontrado('La unidad no existe en este desarrollo.');
    if (u.estado === 'disponible' || !u.propietario) throw reglaNegocio('La unidad no tiene propietario: solo se cobran cargos a unidades reservadas o vendidas.');
    const id = 'C' + (await db.query("SELECT nextval('comercial.cargos_manual_seq') n")).rows[0].n;
    const x = (await db.query(`INSERT INTO comercial.cargos(proyecto_id,id,unidad_id,propietario,concepto,monto,estado,medio_pago) VALUES ($1,$2,$3,$4,$5,$6,'Pendiente','—') RETURNING *`,
      [p, id, unidad, u.propietario, concepto, monto])).rows[0];
    await auditar(db, { usuario: req.usuario.email, accion: 'crear_cargo', entidad: 'comercial.cargos', entidadId: `${p}:${id}`, despues: { unidad, concepto, monto }, ip: req.ip });
    return fila(x);
  });
  void avisarUnidad(p, unidad, { tipo: 'cargo_nuevo', titulo: 'Nuevo cargo', cuerpo: `${concepto}: US$ ${monto.toFixed(2)}. Puede pagarlo desde su estado de cuenta.`, canal: CANALES.pagos, pantalla: 'cuenta' });
  void avisarGestion(p, { tipo: 'cargo_nuevo', titulo: 'Nuevo cargo', cuerpo: `${unidad} · ${concepto}`, autor: req.usuario.email });
  res.status(201).json(c);
});

// ---------- Comercialización: estado de una unidad ----------
// Mismas transiciones que la vista del prototipo (views/comercial/comercializacion.js):
//   reservar / vender  → solo una unidad disponible; queda con comprador, modalidad y 0 cuotas pagadas
//   confirmar          → reservada → vendida
//   liberar            → reservada → disponible (sin comprador). No se libera si tiene un usuario propietario activo.
//   regularizar        → en mora → vendida, suma una cuota pagada (pago recibido)
const ACCIONES = {
  reservar: ['disponible'], vender: ['disponible'], confirmar: ['reservado'], liberar: ['reservado'], regularizar: ['mora']
};
comercial.post('/:proyecto/unidades/:id/accion', async (req, res) => {
  if (esProp(req)) throw prohibido();
  if ((await accesoModulo(req.usuario.rol, 'comercial')) !== 'E') throw prohibido('Cambiar el estado de una unidad requiere el módulo Comercialización con edición.');
  const p = req.params.proyecto, accion = String(req.body?.accion || '');
  if (!ACCIONES[accion]) throw invalido('Acción no válida. Use: ' + Object.keys(ACCIONES).join(', ') + '.');
  const u = await transaccion(async db => {
    const x = (await db.query('SELECT * FROM comercial.unidades WHERE proyecto_id=$1 AND id=$2 FOR UPDATE', [p, req.params.id])).rows[0];
    if (!x) throw noEncontrado('La unidad no existe en este desarrollo.');
    if (!ACCIONES[accion].includes(x.estado)) throw conflicto(`La unidad está «${x.estado}»: no se puede ${accion}.`);
    let y;
    if (accion === 'reservar' || accion === 'vender') {
      const comprador = String(req.body?.comprador || '').replace(/\s+/g, ' ').trim(), modo = String(req.body?.modalidad || 'credito');
      if (comprador.length < 3 || comprador.length > 120) throw invalido('Escriba el nombre del comprador.');
      if (!['credito', 'contado'].includes(modo)) throw invalido('Modalidad: credito o contado.');
      y = (await db.query(`UPDATE comercial.unidades SET propietario=$3, modo_pago=$4, estado=$5, cuotas_pagadas=0 WHERE proyecto_id=$1 AND id=$2 RETURNING *`,
        [p, x.id, comprador, modo, accion === 'reservar' ? 'reservado' : 'vendido'])).rows[0];
    } else if (accion === 'confirmar') {
      y = (await db.query(`UPDATE comercial.unidades SET estado='vendido' WHERE proyecto_id=$1 AND id=$2 RETURNING *`, [p, x.id])).rows[0];
    } else if (accion === 'liberar') {
      const usuario = (await db.query(`SELECT email FROM seguridad.usuarios WHERE rol='prop' AND activo AND proyecto_id=$1 AND unidad_id=$2 LIMIT 1`, [p, x.id])).rows[0];
      if (usuario) throw conflicto(`La unidad tiene un usuario propietario activo (${usuario.email}): desactívelo o cámbielo de unidad en «Usuarios y permisos» antes de liberarla.`);
      y = (await db.query(`UPDATE comercial.unidades SET propietario=NULL, modo_pago=NULL, estado='disponible', cuotas_pagadas=0, en_pool_alquiler=false WHERE proyecto_id=$1 AND id=$2 RETURNING *`, [p, x.id])).rows[0];
    } else {
      y = (await db.query(`UPDATE comercial.unidades SET estado='vendido', cuotas_pagadas=cuotas_pagadas+1 WHERE proyecto_id=$1 AND id=$2 RETURNING *`, [p, x.id])).rows[0];
    }
    await auditar(db, { usuario: req.usuario.email, accion: 'unidad_' + accion, entidad: 'comercial.unidades', entidadId: `${p}:${x.id}`,
      antes: { estado: x.estado, propietario: x.propietario, cuotas_pagadas: x.cuotas_pagadas }, despues: { estado: y.estado, propietario: y.propietario, cuotas_pagadas: y.cuotas_pagadas }, ip: req.ip });
    return y;
  });
  if (accion === 'regularizar') void avisarUnidad(p, u.id, { tipo: 'unidad_regularizada', titulo: 'Cuenta al día', cuerpo: 'Se registró su pago y su unidad volvió a estar al día.', canal: CANALES.pagos, pantalla: 'cuenta' });
  void avisarGestion(p, { tipo: 'unidad_actualizada', titulo: 'Unidad ' + u.id, cuerpo: `${accion} → ${u.estado}`, autor: req.usuario.email });
  res.json(u);
});

comercial.get('/:proyecto/resumen', async (req, res) => {
  proyectoPermitido(req); if (esProp(req)) throw prohibido();
  await exigirModulo(req, ['resumen', 'comercial', 'finanzas']);
  const r = (await q('SELECT * FROM comercial.v_ventas_por_proyecto WHERE proyecto_id=$1', [req.params.proyecto])).rows[0];
  if (!r) throw noEncontrado();
  res.json(r);
});

comercial.get('/:proyecto/:recurso', async (req, res) => {
  proyectoPermitido(req);
  const def = RECURSOS[req.params.recurso]; if (!def) throw noEncontrado('Recurso desconocido.');
  const [t, modulos] = def;
  await exigirModulo(req, modulos);
  if (esProp(req)) {
    const col = DEL_PROPIETARIO[req.params.recurso]; if (!col) throw prohibido();
    const r = await q(`SELECT * FROM comercial.${t} WHERE proyecto_id=$1 AND ${col}=$2`, [req.params.proyecto, req.usuario.unidad_id]);
    return res.json({ [req.params.recurso]: r.rows });
  }
  const r = await q(`SELECT * FROM comercial.${t} WHERE proyecto_id=$1`, [req.params.proyecto]);
  res.json({ [req.params.recurso]: r.rows });
});
