// =====================================================================
// Atención de la app de residentes desde la web — /api/gestion-residentes
//   Módulo «residentes» (seguridad.rol_modulos): ver con L, atender solicitudes y publicar avisos con E.
//   Validar o rechazar pagos exige además el módulo «conta» (Contabilidad) con E.
// Al validar un pago:
//   · cuotas → avanzan las cuotas pagadas de la unidad y los cargos «Cuota…» pendientes pasan a Pagado
//     (la misma regla que aplica la web al pagar cuotas);
//   · cargos → los cargos declarados pasan a Pagado con el medio de pago.
// Cada acción queda en seguridad.auditoria y se avisa al propietario por notificación push.
// =====================================================================
import { Router } from 'express';
import { q, transaccion } from '../db/pool.js';
import { requiereSesion } from '../middleware/autenticacion.js';
import { accesoModulo } from '../servicios/permisos.js';
import { auditar } from '../servicios/auditoria.js';
import { avisarUsuario, avisarProyecto, avisarGestion, estadoPush, pruebaPush, CANALES } from '../servicios/push.js';
import { prohibido, invalido, noEncontrado, conflicto, reglaNegocio } from '../servicios/errores.js';
import { planDe, tienePlan, r2 } from '../servicios/cuenta-propietario.js';
import { pagoPublico, enviarComprobante, cancelarSolicitud } from './residente.js';

export const gestionResidentes = Router();
gestionResidentes.use(requiereSesion);

const exigir = (modulo, escribir = false) => async (req, _res, next) => {
  const a = await accesoModulo(req.usuario.rol, modulo);
  if (!a) throw prohibido(modulo === 'conta' ? 'Validar pagos requiere el módulo Contabilidad.' : 'Su perfil no tiene acceso a la atención de residentes.');
  if (escribir && a !== 'E') throw prohibido('Su perfil solo puede consultar esta sección.');
  next();
};
gestionResidentes.use(exigir('residentes'));

async function proyectoDe(req) {
  const p = String(req.query.proyecto || req.body?.proyecto_id || '');
  if (!p) throw invalido('Indique el desarrollo (proyecto).');
  if (!(await q('SELECT 1 FROM comercial.proyectos WHERE id=$1', [p])).rows[0]) throw invalido('Desarrollo desconocido: ' + p);
  return p;
}
const ESTADOS_PAGO = ['En revisión', 'Validado', 'Rechazado'];
const ESTADOS_SOLICITUD = ['Solicitada', 'Programada', 'Completada', 'Cancelada'];
// Avance permitido de una solicitud (Cancelada se trata aparte)
const SIGUIENTE = { Solicitada: ['Programada'], Programada: ['Completada'], Completada: [], Cancelada: [] };

// ---------- Resumen para la pestaña ----------
gestionResidentes.get('/resumen', async (req, res) => {
  const p = await proyectoDe(req);
  const [pg, so, av, us] = await Promise.all([
    q(`SELECT count(*) FILTER (WHERE estado='En revisión')::int n, COALESCE(sum(monto) FILTER (WHERE estado='En revisión'),0) monto FROM residente.pagos WHERE proyecto_id=$1`, [p]),
    q(`SELECT count(*) FILTER (WHERE estado IN ('Solicitada','Programada'))::int n FROM residente.solicitudes WHERE proyecto_id=$1`, [p]),
    q('SELECT count(*)::int n FROM residente.avisos WHERE proyecto_id=$1 AND retirado_en IS NULL', [p]),
    q(`SELECT count(DISTINCT u.id)::int n FROM seguridad.usuarios u JOIN residente.dispositivos d ON d.usuario_id=u.id WHERE u.rol='prop' AND u.activo AND u.proyecto_id=$1`, [p])]);
  res.json({ pagosEnRevision: pg.rows[0].n, montoEnRevision: Number(pg.rows[0].monto), solicitudesAbiertas: so.rows[0].n, avisosVigentes: av.rows[0].n,
    propietariosConApp: us.rows[0].n, puedeValidarPagos: (await accesoModulo(req.usuario.rol, 'conta')) === 'E',
    puedeEditar: (await accesoModulo(req.usuario.rol, 'residentes')) === 'E' });
});

// ---------- Pagos declarados ----------
gestionResidentes.get('/pagos', async (req, res) => {
  const p = await proyectoDe(req);
  const estado = req.query.estado ? String(req.query.estado) : null;
  if (estado && !ESTADOS_PAGO.includes(estado)) throw invalido('Estado no válido.');
  const r = await q(`SELECT x.*, u.propietario, us.nombre usuario_nombre, us.email usuario_email,
        (SELECT json_agg(json_build_object('id', c.id, 'concepto', c.concepto, 'monto', c.monto) ORDER BY c.id) FROM comercial.cargos c
          WHERE c.proyecto_id = x.proyecto_id AND c.id = ANY(x.cargos)) detalle
      FROM residente.pagos x JOIN comercial.unidades u ON u.proyecto_id=x.proyecto_id AND u.id=x.unidad_id
      JOIN seguridad.usuarios us ON us.id = x.usuario_id
     WHERE x.proyecto_id=$1 ${estado ? 'AND x.estado=$2' : ''}
     ORDER BY (x.estado='En revisión') DESC, x.creado_en DESC LIMIT 300`, estado ? [p, estado] : [p]);
  res.json({ pagos: r.rows.map(x => ({ ...pagoPublico(x), unidad: x.unidad_id, propietario: x.propietario, usuario: { nombre: x.usuario_nombre, email: x.usuario_email },
    revisadoPor: x.revisado_por, detalle: (x.detalle || []).map(c => ({ ...c, monto: Number(c.monto) })) })) });
});

gestionResidentes.get('/pagos/:id/comprobante', async (req, res) => {
  const x = (await q('SELECT comprobante_id FROM residente.pagos WHERE id=$1', [Number(req.params.id) || 0])).rows[0];
  if (!x?.comprobante_id) throw noEncontrado('No hay comprobante.');
  await enviarComprobante(res, x.comprobante_id);
});

async function pagoParaRevisar(db, id) {
  const x = (await db.query('SELECT * FROM residente.pagos WHERE id=$1 FOR UPDATE', [Number(id) || 0])).rows[0];
  if (!x) throw noEncontrado('No se encontró el pago.');
  if (x.estado !== 'En revisión') throw conflicto(`El pago ya está «${x.estado}».`);
  return x;
}

gestionResidentes.post('/pagos/:id/validar', exigir('residentes', true), exigir('conta', true), async (req, res) => {
  const pago = await transaccion(async db => {
    const x = await pagoParaRevisar(db, req.params.id);
    const u = (await db.query('SELECT * FROM comercial.unidades WHERE proyecto_id=$1 AND id=$2 FOR UPDATE', [x.proyecto_id, x.unidad_id])).rows[0];
    const antes = { cuotas_pagadas: u.cuotas_pagadas };
    if (x.tipo === 'cuotas') {
      if (!tienePlan(u)) throw reglaNegocio('La unidad ya no tiene plan de pagos a crédito: rechace el pago.');
      if (x.cuota_desde !== u.cuotas_pagadas + 1) throw reglaNegocio(`La unidad ya tiene ${u.cuotas_pagadas} cuotas pagadas: el pago declara desde la cuota ${x.cuota_desde}. Rechácelo y pida una nueva declaración.`);
      if (x.cuota_hasta > planDe(u).n) throw reglaNegocio('El pago supera las cuotas del plan.');
      await db.query('UPDATE comercial.unidades SET cuotas_pagadas=$3 WHERE proyecto_id=$1 AND id=$2', [x.proyecto_id, x.unidad_id, x.cuota_hasta]);
      await db.query(`UPDATE comercial.cargos SET estado='Pagado', medio_pago=$3 WHERE proyecto_id=$1 AND unidad_id=$2 AND estado<>'Pagado' AND concepto ILIKE 'Cuota%'`,
        [x.proyecto_id, x.unidad_id, x.medio]);
    } else {
      const cs = (await db.query('SELECT id, estado FROM comercial.cargos WHERE proyecto_id=$1 AND unidad_id=$2 AND id = ANY($3) FOR UPDATE', [x.proyecto_id, x.unidad_id, x.cargos])).rows;
      if (cs.length !== x.cargos.length) throw reglaNegocio('Algún cargo del pago ya no existe: rechace el pago.');
      if (cs.some(c => c.estado === 'Pagado')) throw reglaNegocio('Algún cargo ya figura como pagado: rechace el pago para no cobrar dos veces.');
      await db.query(`UPDATE comercial.cargos SET estado='Pagado', medio_pago=$3 WHERE proyecto_id=$1 AND id = ANY($2)`, [x.proyecto_id, x.cargos, x.medio]);
    }
    const recibo = `AO-${x.unidad_id}-P${String(x.id).padStart(5, '0')}`;
    const y = (await db.query(`UPDATE residente.pagos SET estado='Validado', revisado_por=$2, revisado_en=now(), recibo=$3 WHERE id=$1 RETURNING *`,
      [x.id, req.usuario.email, recibo])).rows[0];
    await auditar(db, { usuario: req.usuario.email, accion: 'validar_pago', entidad: 'residente.pagos', entidadId: String(x.id), antes: { estado: x.estado, ...antes },
      despues: { estado: 'Validado', recibo, monto: Number(x.monto), cuotas: x.tipo === 'cuotas' ? [x.cuota_desde, x.cuota_hasta] : null, cargos: x.cargos }, ip: req.ip });
    return y;
  });
  void avisarUsuario(pago.usuario_id, { tipo: 'pago_validado', titulo: 'Pago validado', cuerpo: `Su pago de US$ ${r2(pago.monto).toFixed(2)} fue validado. Recibo ${pago.recibo}.`,
    canal: CANALES.pagos, pantalla: 'pagos', datos: { pagoId: Number(pago.id) } });
  void avisarGestion(pago.proyecto_id, { tipo: 'pago_validado', titulo: 'Pago validado', cuerpo: `${pago.unidad_id} · recibo ${pago.recibo}`, autor: req.usuario.email });
  res.json(pagoPublico(pago));
});

gestionResidentes.post('/pagos/:id/rechazar', exigir('residentes', true), exigir('conta', true), async (req, res) => {
  const motivo = String(req.body?.motivo || '').trim();
  if (motivo.length < 5 || motivo.length > 300) throw invalido('Explique el motivo del rechazo (5 a 300 caracteres): el propietario lo verá en la app.');
  const pago = await transaccion(async db => {
    const x = await pagoParaRevisar(db, req.params.id);
    const y = (await db.query(`UPDATE residente.pagos SET estado='Rechazado', motivo_rechazo=$2, revisado_por=$3, revisado_en=now() WHERE id=$1 RETURNING *`,
      [x.id, motivo, req.usuario.email])).rows[0];
    await auditar(db, { usuario: req.usuario.email, accion: 'rechazar_pago', entidad: 'residente.pagos', entidadId: String(x.id), antes: { estado: x.estado },
      despues: { estado: 'Rechazado', motivo }, ip: req.ip });
    return y;
  });
  void avisarUsuario(pago.usuario_id, { tipo: 'pago_rechazado', titulo: 'Pago rechazado', cuerpo: `Su pago de US$ ${r2(pago.monto).toFixed(2)} no se pudo validar: ${motivo}`,
    canal: CANALES.pagos, pantalla: 'pagos', datos: { pagoId: Number(pago.id) } });
  void avisarGestion(pago.proyecto_id, { tipo: 'pago_rechazado', titulo: 'Pago rechazado', cuerpo: pago.unidad_id, autor: req.usuario.email });
  res.json(pagoPublico(pago));
});

// ---------- Solicitudes de servicio ----------
gestionResidentes.get('/solicitudes', async (req, res) => {
  const p = await proyectoDe(req);
  const estado = req.query.estado ? String(req.query.estado) : null;
  if (estado && !ESTADOS_SOLICITUD.includes(estado)) throw invalido('Estado no válido.');
  const r = await q(`SELECT s.*, u.propietario, c.estado cargo_estado FROM residente.solicitudes s
      JOIN comercial.unidades u ON u.proyecto_id=s.proyecto_id AND u.id=s.unidad_id
      LEFT JOIN comercial.cargos c ON c.proyecto_id=s.proyecto_id AND c.id=s.cargo_id
     WHERE s.proyecto_id=$1 ${estado ? 'AND s.estado=$2' : ''}
     ORDER BY (s.estado IN ('Solicitada','Programada')) DESC, s.fecha_inicio, s.creado_en DESC LIMIT 300`, estado ? [p, estado] : [p]);
  res.json({ solicitudes: r.rows.map(s => ({ id: Number(s.id), unidad: s.unidad_id, propietario: s.propietario, servicio: s.servicio, periodo: s.periodo,
    cantidad: s.cantidad, total: Number(s.total), fechaInicio: s.fecha_inicio.toISOString().slice(0, 10), nota: s.nota, estado: s.estado,
    cargoId: s.cargo_id, cargoEstado: s.cargo_estado, creadoEn: s.creado_en })) });
});

gestionResidentes.patch('/solicitudes/:id', exigir('residentes', true), async (req, res) => {
  const nuevo = String(req.body?.estado || '');
  if (!ESTADOS_SOLICITUD.includes(nuevo)) throw invalido('Estado no válido.');
  const y = await transaccion(async db => {
    const s = (await db.query('SELECT * FROM residente.solicitudes WHERE id=$1 FOR UPDATE', [Number(req.params.id) || 0])).rows[0];
    if (!s) throw noEncontrado('No se encontró la solicitud.');
    if (nuevo === 'Cancelada') {
      if (!['Solicitada', 'Programada'].includes(s.estado)) throw reglaNegocio(`La solicitud está «${s.estado}»: no se puede cancelar.`);
      return cancelarSolicitud(db, s, { usuario: req.usuario.email, ip: req.ip, motivo: String(req.body?.motivo || '').slice(0, 300) || 'Cancelada por la administración' });
    }
    if (!SIGUIENTE[s.estado].includes(nuevo)) throw reglaNegocio(`No se puede pasar de «${s.estado}» a «${nuevo}».`);
    const z = (await db.query('UPDATE residente.solicitudes SET estado=$2 WHERE id=$1 RETURNING *', [s.id, nuevo])).rows[0];
    await auditar(db, { usuario: req.usuario.email, accion: 'actualizar_solicitud', entidad: 'residente.solicitudes', entidadId: String(s.id),
      antes: { estado: s.estado }, despues: { estado: nuevo }, ip: req.ip });
    return z;
  });
  const txt = { Programada: 'quedó programada', Completada: 'se completó', Cancelada: 'fue cancelada por la administración' }[y.estado];
  void avisarGestion(y.proyecto_id, { tipo: 'solicitud_actualizada', titulo: 'Solicitud ' + y.estado.toLowerCase(), cuerpo: `${y.unidad_id} · ${y.servicio}`, autor: req.usuario.email });
  if (txt) void avisarUsuario(y.usuario_id, { tipo: 'solicitud_actualizada', titulo: 'Servicio ' + y.estado.toLowerCase(), cuerpo: `Su solicitud de ${y.servicio} ${txt}.`,
    canal: CANALES.servicios, pantalla: 'solicitudes', datos: { solicitudId: Number(y.id) } });
  res.json({ id: Number(y.id), estado: y.estado });
});

// ---------- Avisos ----------
const TIPOS_AVISO = ['general', 'servicio', 'clima', 'pagos'];
gestionResidentes.get('/avisos', async (req, res) => {
  const p = await proyectoDe(req);
  const r = await q(`SELECT a.*, (SELECT count(*)::int FROM residente.avisos_leidos l WHERE l.aviso_id=a.id) lecturas
      FROM residente.avisos a WHERE a.proyecto_id=$1 ORDER BY a.publicado_en DESC LIMIT 200`, [p]);
  res.json({ avisos: r.rows.map(a => ({ id: Number(a.id), tipo: a.tipo, titulo: a.titulo, cuerpo: a.cuerpo, publicadoPor: a.publicado_por,
    publicadoEn: a.publicado_en, retiradoEn: a.retirado_en, lecturas: a.lecturas })) });
});

gestionResidentes.post('/avisos', exigir('residentes', true), async (req, res) => {
  const p = await proyectoDe(req);
  const tipo = String(req.body?.tipo || 'general');
  const titulo = String(req.body?.titulo || '').trim(), cuerpo = String(req.body?.cuerpo || '').trim();
  if (!TIPOS_AVISO.includes(tipo)) throw invalido('Tipo de aviso no válido.');
  if (titulo.length < 3 || titulo.length > 120) throw invalido('El título debe tener entre 3 y 120 caracteres.');
  if (cuerpo.length < 3 || cuerpo.length > 2000) throw invalido('El texto debe tener entre 3 y 2000 caracteres.');
  const a = (await q('INSERT INTO residente.avisos(proyecto_id,tipo,titulo,cuerpo,publicado_por) VALUES ($1,$2,$3,$4,$5) RETURNING *',
    [p, tipo, titulo, cuerpo, req.usuario.email])).rows[0];
  await auditar(null, { usuario: req.usuario.email, accion: 'publicar_aviso', entidad: 'residente.avisos', entidadId: String(a.id), despues: { proyecto: p, tipo, titulo }, ip: req.ip });
  void avisarGestion(p, { tipo: 'aviso_publicado', titulo: 'Aviso publicado', cuerpo: titulo, autor: req.usuario.email });
  void avisarProyecto(p, { tipo: 'aviso_nuevo', titulo, cuerpo: cuerpo.length > 160 ? cuerpo.slice(0, 157) + '…' : cuerpo, canal: CANALES.avisos, pantalla: 'avisos', datos: { avisoId: Number(a.id) } });
  res.status(201).json({ id: Number(a.id) });
});

gestionResidentes.post('/avisos/:id/retirar', exigir('residentes', true), async (req, res) => {
  const a = (await q('UPDATE residente.avisos SET retirado_en=now() WHERE id=$1 AND retirado_en IS NULL RETURNING id, titulo', [Number(req.params.id) || 0])).rows[0];
  if (!a) throw noEncontrado('El aviso no existe o ya fue retirado.');
  await auditar(null, { usuario: req.usuario.email, accion: 'retirar_aviso', entidad: 'residente.avisos', entidadId: String(a.id), antes: { titulo: a.titulo }, ip: req.ip });
  res.status(204).end();
});

// ---------- Notificaciones push: diagnóstico y prueba ----------
// Estado del envío (credenciales de Firebase/APNs en EAS, últimos errores) y teléfonos registrados del desarrollo.
gestionResidentes.get('/push', async (req, res) => {
  const p = await proyectoDe(req);
  const r = await q(`SELECT u.id, u.nombre, u.email, u.unidad_id, d.plataforma, d.actualizado_en
      FROM residente.dispositivos d JOIN seguridad.usuarios u ON u.id=d.usuario_id
     WHERE u.rol='prop' AND u.activo AND u.proyecto_id=$1 ORDER BY u.unidad_id, d.actualizado_en DESC`, [p]);
  res.json({ ...estadoPush(), dispositivos: r.rows.map(x => ({ usuarioId: x.id, nombre: x.nombre, email: x.email, unidad: x.unidad_id, plataforma: x.plataforma, registrado: x.actualizado_en })) });
});
// Envía una notificación de prueba a un propietario (usuario_id) o a todos los del desarrollo
gestionResidentes.post('/push/prueba', exigir('residentes', true), async (req, res) => {
  const p = await proyectoDe(req);
  const u = req.body?.usuario_id ? String(req.body.usuario_id) : null;
  const ids = (await q(`SELECT id FROM seguridad.usuarios WHERE rol='prop' AND activo AND proyecto_id=$1 ${u ? 'AND id=$2' : ''}`, u ? [p, u] : [p])).rows.map(x => x.id);
  if (!ids.length) throw noEncontrado('No hay propietarios activos para avisar.');
  const r = await pruebaPush(ids);
  await auditar(null, { usuario: req.usuario.email, accion: 'prueba_push', entidad: 'residente.dispositivos', entidadId: p, despues: r, ip: req.ip });
  res.json({ ...r, ...estadoPush() });
});
