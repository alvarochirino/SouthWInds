// =====================================================================
// App móvil de residentes — /api/residente
// Solo para el perfil Propietario («prop»), y siempre sobre SU unidad (seguridad.usuarios.unidad_id).
// Cada recurso exige el mismo módulo que la web (seguridad.rol_modulos):
//   mi → inicio · cuenta → plan, cargos, pagos y recibos · consumos · renta → alquiler
//   servicios → catálogo y solicitudes · portal → avisos
// Escribir exige acceso «E» al módulo. Toda escritura queda en seguridad.auditoria.
// Reglas de negocio que se respetan:
//   · Los pagos se DECLARAN con comprobante; el estado de cuenta solo cambia cuando la administración
//     los valida (ver gestion-residentes.js).
//   · Las cuotas se pagan en orden, desde la siguiente pendiente; una sola declaración de cuotas en revisión.
//   · Las cuotas del plan se pagan desde «Cuotas», no como cargo suelto.
//   · Un servicio solicitado agrega un cargo pendiente al estado de cuenta (igual que la web).
// =====================================================================
import { Router } from 'express';
import multer from 'multer';
import { q, transaccion } from '../db/pool.js';
import { requiereSesion } from '../middleware/autenticacion.js';
import { accesoModulo, resumenPermisos } from '../servicios/permisos.js';
import { auditar } from '../servicios/auditoria.js';
import { registrarArchivo, abrir, borrar } from '../servicios/almacenamiento.js';
import { avisarGestion } from '../servicios/push.js';
import { ErrorApi, prohibido, invalido, noEncontrado, conflicto, reglaNegocio } from '../servicios/errores.js';
import { MODELOS, PERIODO_CONSUMOS, FACTOR_CO2_KG_KWH, r2, resumenPlan, reciboCuota, tienePlan, planDe, liquidacionAlquiler } from '../servicios/cuenta-propietario.js';

export const residente = Router();
residente.use(requiereSesion);
residente.use((req, _res, next) => {
  if (req.usuario.rol !== 'prop') throw prohibido('La app de residentes es para propietarios. Use la plataforma web.');
  if (!req.usuario.proyecto_id || !req.usuario.unidad_id) throw prohibido('Su cuenta no tiene una unidad asignada. Contacte a la administración.');
  next();
});

export const MEDIOS_PAGO = ['Wire', 'Zelle', 'Transferencia', 'PayPal'];
export const TIPOS_COMPROBANTE = new Set(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']);
const LIMITE_COMPROBANTE = 10 * 1048576;
const subida = multer({ storage: multer.memoryStorage(), limits: { fileSize: LIMITE_COMPROBANTE, files: 1, fields: 20 } });

// ---------- utilidades ----------
const modulo = (m, escribir = false) => async (req, _res, next) => {
  const a = await accesoModulo(req.usuario.rol, m);
  if (!a) throw prohibido('Su perfil no tiene acceso a esta sección.');
  if (escribir && a !== 'E') throw prohibido('Su perfil solo puede consultar esta sección.');
  next();
};
const ctx = req => ({ proyecto: req.usuario.proyecto_id, unidad: req.usuario.unidad_id });
export const hoyBelice = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Belize', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const fechaValida = s => FECHA.test(s) && !Number.isNaN(Date.parse(s + 'T00:00:00Z')) && new Date(s + 'T00:00:00Z').toISOString().slice(0, 10) === s;
const sumarDias = (s, n) => { const d = new Date(s + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
export const esCuotaDelPlan = concepto => /^Cuota/i.test(concepto || '');
const textoLimpio = (v, max) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max);

async function miUnidad(req, db) {
  const { proyecto, unidad } = ctx(req);
  const r = await (db || { query: q }).query(`SELECT * FROM comercial.unidades WHERE proyecto_id=$1 AND id=$2${db ? ' FOR UPDATE' : ''}`, [proyecto, unidad]);
  if (!r.rows[0]) throw noEncontrado('No se encontró su unidad.');
  return r.rows[0];
}
const unidadPublica = u => ({ id: u.id, manzano: u.manzano, numero: u.numero, tipo: u.tipo, modelo: u.modelo, modeloInfo: MODELOS[u.modelo] || null,
  superficie_m2: Number(u.superficie_m2), precio: Number(u.precio), estado: u.estado, propietario: u.propietario, modo_pago: u.modo_pago,
  en_pool_alquiler: u.en_pool_alquiler, tarifa_noche: u.tarifa_noche == null ? null : Number(u.tarifa_noche) });
const cargoPublico = (c, enRevision) => ({ id: c.id, concepto: c.concepto, monto: Number(c.monto), estado: enRevision.has(c.id) && c.estado !== 'Pagado' ? 'En revisión' : c.estado,
  medio: c.medio_pago && c.medio_pago !== '—' ? c.medio_pago : null, esCuota: esCuotaDelPlan(c.concepto),
  pagable: c.estado !== 'Pagado' && !enRevision.has(c.id) && !esCuotaDelPlan(c.concepto) });
export const pagoPublico = p => ({ id: Number(p.id), tipo: p.tipo, cuotaDesde: p.cuota_desde, cuotaHasta: p.cuota_hasta, cargos: p.cargos, monto: Number(p.monto),
  medio: p.medio, referencia: p.referencia, fechaPago: p.fecha_pago instanceof Date ? p.fecha_pago.toISOString().slice(0, 10) : p.fecha_pago,
  tieneComprobante: !!p.comprobante_id, estado: p.estado, motivoRechazo: p.motivo_rechazo, revisadoEn: p.revisado_en, recibo: p.recibo, creadoEn: p.creado_en });
const solicitudPublica = s => ({ id: Number(s.id), servicio: s.servicio, periodo: s.periodo, cantidad: s.cantidad, precioUnitario: Number(s.precio_unitario),
  total: Number(s.total), fechaInicio: s.fecha_inicio instanceof Date ? s.fecha_inicio.toISOString().slice(0, 10) : s.fecha_inicio, nota: s.nota,
  estado: s.estado, cargoId: s.cargo_id, creadoEn: s.creado_en, actualizadoEn: s.actualizado_en });
// Catálogo: «Internet satelital (mes)» → servicio mensual; el resto, por día (misma regla que la web)
export const servicioDeCatalogo = s => {
  const mensual = /\(mes\)/i.test(s.nombre);
  return { nombre: s.nombre, concepto: s.nombre.replace(/\s*\(mes\)\s*/i, '').trim(), periodo: mensual ? 'mes' : 'día', precio: Number(s.precio_usd) };
};

async function idsCargosEnRevision(proyecto, unidad, db) {
  const r = await (db || { query: q }).query(`SELECT unnest(cargos) id FROM residente.pagos WHERE proyecto_id=$1 AND unidad_id=$2 AND tipo='cargos' AND estado='En revisión'`, [proyecto, unidad]);
  return new Set(r.rows.map(x => x.id));
}
async function cuotasEnRevision(proyecto, unidad, db) {
  const r = await (db || { query: q }).query(`SELECT cuota_desde, cuota_hasta FROM residente.pagos WHERE proyecto_id=$1 AND unidad_id=$2 AND tipo='cuotas' AND estado='En revisión'`, [proyecto, unidad]);
  return r.rows[0] ? { desde: r.rows[0].cuota_desde, hasta: r.rows[0].cuota_hasta } : null;
}
async function parametros() {
  const r = await q('SELECT clave, valor FROM comercial.parametros');
  return Object.fromEntries(r.rows.map(x => [x.clave, Number(x.valor)]));
}
async function alquilerDe(proyecto, unidad) {
  const [res, can, par, pr] = await Promise.all([
    q('SELECT * FROM comercial.reservas_alquiler WHERE proyecto_id=$1 AND unidad_id=$2', [proyecto, unidad]),
    q('SELECT * FROM comercial.canales_venta'), parametros(),
    q('SELECT dias_mes FROM comercial.proyectos WHERE id=$1', [proyecto])]);
  return liquidacionAlquiler(res.rows, can.rows, { gestion: par.gestion_alquiler ?? 0.2, limpieza: par.limpieza_reserva ?? 55, dias: pr.rows[0]?.dias_mes ?? 31 });
}

// ---------- Inicio ----------
residente.get('/inicio', modulo('mi'), async (req, res) => {
  const { proyecto, unidad } = ctx(req);
  const [u, pr, cargos, enRev, avisos, pagosRev, permisos] = await Promise.all([
    miUnidad(req), q('SELECT id, nombre, lugar FROM comercial.proyectos WHERE id=$1', [proyecto]),
    q('SELECT * FROM comercial.cargos WHERE proyecto_id=$1 AND unidad_id=$2', [proyecto, unidad]),
    idsCargosEnRevision(proyecto, unidad),
    q(`SELECT count(*)::int n FROM residente.avisos a WHERE a.proyecto_id=$1 AND a.retirado_en IS NULL
         AND NOT EXISTS (SELECT 1 FROM residente.avisos_leidos l WHERE l.aviso_id=a.id AND l.usuario_id=$2)`, [proyecto, req.usuario.id]),
    q(`SELECT count(*)::int n FROM residente.pagos WHERE proyecto_id=$1 AND unidad_id=$2 AND estado='En revisión'`, [proyecto, unidad]),
    resumenPermisos(req.usuario.rol)]);
  const pend = cargos.rows.filter(c => c.estado !== 'Pagado');
  const plan = resumenPlan(u, { cuotasEnRevision: await cuotasEnRevision(proyecto, unidad) });
  if (plan.tienePlan) delete plan.cuotas;
  const alquiler = permisos.modulos.renta ? await alquilerDe(proyecto, unidad) : null;
  res.json({
    proyecto: pr.rows[0], unidad: unidadPublica(u), plan,
    cargosPendientes: { cantidad: pend.length, monto: r2(pend.reduce((s, c) => s + Number(c.monto), 0)), vencidos: pend.filter(c => c.estado === 'Vencido').length,
      enRevision: pend.filter(c => enRev.has(c.id)).length },
    alquiler: alquiler && { periodo: alquiler.periodo, noches: alquiler.noches, ocupacion: alquiler.ocupacion, neto: alquiler.neto },
    avisosNoLeidos: avisos.rows[0].n, pagosEnRevision: pagosRev.rows[0].n,
    modulos: permisos.modulos
  });
});

// ---------- Estado de cuenta ----------
residente.get('/cuenta', modulo('cuenta'), async (req, res) => {
  const { proyecto, unidad } = ctx(req);
  const [u, cargos, enRev, cuotasRev, pagos] = await Promise.all([
    miUnidad(req), q('SELECT * FROM comercial.cargos WHERE proyecto_id=$1 AND unidad_id=$2 ORDER BY id', [proyecto, unidad]),
    idsCargosEnRevision(proyecto, unidad), cuotasEnRevision(proyecto, unidad),
    q('SELECT * FROM residente.pagos WHERE proyecto_id=$1 AND unidad_id=$2 ORDER BY creado_en DESC LIMIT 5', [proyecto, unidad])]);
  res.json({ plan: resumenPlan(u, { cuotasEnRevision: cuotasRev }), cargos: cargos.rows.map(c => cargoPublico(c, enRev)), medios: MEDIOS_PAGO,
    pagosRecientes: pagos.rows.map(pagoPublico), puedePagar: (await accesoModulo(req.usuario.rol, 'cuenta')) === 'E' });
});

residente.get('/recibos/cuotas/:k', modulo('cuenta'), async (req, res) => {
  const u = await miUnidad(req), k = Number(req.params.k);
  if (!tienePlan(u)) throw noEncontrado('Su unidad no tiene plan de pagos.');
  if (!Number.isInteger(k) || k < 1 || k > u.cuotas_pagadas) throw noEncontrado('Esa cuota todavía no está pagada.');
  res.json(reciboCuota(u, k));
});

// ---------- Pagos declarados ----------
residente.get('/pagos', modulo('cuenta'), async (req, res) => {
  const { proyecto, unidad } = ctx(req);
  const r = await q('SELECT * FROM residente.pagos WHERE proyecto_id=$1 AND unidad_id=$2 ORDER BY creado_en DESC LIMIT 100', [proyecto, unidad]);
  res.json({ pagos: r.rows.map(pagoPublico) });
});

residente.get('/pagos/:id', modulo('cuenta'), async (req, res) => {
  const { proyecto, unidad } = ctx(req);
  const r = await q('SELECT * FROM residente.pagos WHERE id=$1 AND proyecto_id=$2 AND unidad_id=$3', [Number(req.params.id) || 0, proyecto, unidad]);
  if (!r.rows[0]) throw noEncontrado('No se encontró el pago.');
  const p = pagoPublico(r.rows[0]);
  if (r.rows[0].comprobante_id) p.comprobanteTipo = (await q('SELECT tipo_contenido FROM operacion.archivos WHERE id=$1', [r.rows[0].comprobante_id])).rows[0]?.tipo_contenido ?? null;
  if (p.tipo === 'cargos') p.detalle = (await q('SELECT id, concepto, monto FROM comercial.cargos WHERE proyecto_id=$1 AND id = ANY($2)', [proyecto, r.rows[0].cargos])).rows
    .map(c => ({ id: c.id, concepto: c.concepto, monto: Number(c.monto) }));
  res.json(p);
});

export async function enviarComprobante(res, archivoId) {
  const a = (await q('SELECT nombre, tipo_contenido, bytes FROM operacion.archivos WHERE id=$1', [archivoId])).rows[0];
  if (!a) throw noEncontrado('El comprobante ya no está disponible.');
  res.set({ 'Content-Type': a.tipo_contenido, 'Content-Length': a.bytes, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff',
    'Content-Disposition': `inline; filename*=UTF-8''${encodeURIComponent(a.nombre)}` });
  abrir(archivoId).on('error', () => res.status(404).end()).pipe(res);
}
residente.get('/pagos/:id/comprobante', modulo('cuenta'), async (req, res) => {
  const { proyecto, unidad } = ctx(req);
  const p = (await q('SELECT comprobante_id FROM residente.pagos WHERE id=$1 AND proyecto_id=$2 AND unidad_id=$3', [Number(req.params.id) || 0, proyecto, unidad])).rows[0];
  if (!p?.comprobante_id) throw noEncontrado('No hay comprobante.');
  await enviarComprobante(res, p.comprobante_id);
});

residente.post('/pagos', modulo('cuenta', true),
  (req, res, next) => subida.single('comprobante')(req, res, e => {
    if (e?.code === 'LIMIT_FILE_SIZE') return next(new ErrorApi(413, 'too_large', 'El comprobante supera 10 MB.'));
    next(e);
  }),
  async (req, res) => {
    const { proyecto, unidad } = ctx(req);
    const b = req.body || {};
    const tipo = String(b.tipo || '');
    if (!['cuotas', 'cargos'].includes(tipo)) throw invalido('Indique qué paga: cuotas o cargos.');
    const medio = String(b.medio || '');
    if (!MEDIOS_PAGO.includes(medio)) throw invalido('Medio de pago no válido. Use: ' + MEDIOS_PAGO.join(', ') + '.');
    const referencia = textoLimpio(b.referencia, 80);
    if (referencia.length < 3) throw invalido('Escriba el número de operación o referencia del pago (3 caracteres o más).');
    const fecha = String(b.fecha_pago || '');
    const hoy = hoyBelice();
    if (!fechaValida(fecha)) throw invalido('La fecha del pago debe tener el formato AAAA-MM-DD.');
    if (fecha > hoy) throw invalido('La fecha del pago no puede ser futura.');
    if (fecha < sumarDias(hoy, -365)) throw invalido('La fecha del pago no puede tener más de un año.');
    const f = req.file;
    if (!f || !f.size) throw invalido('Adjunte el comprobante del pago (foto o PDF).');
    const tipoArchivo = (f.mimetype || '').split(';')[0].trim();
    if (!TIPOS_COMPROBANTE.has(tipoArchivo)) throw new ErrorApi(415, 'unsupported_type', 'El comprobante debe ser una foto (JPG, PNG, WEBP) o un PDF.');

    let archivo = null;
    try {
      const pago = await transaccion(async db => {
        const u = await miUnidad(req, db);   // bloquea la unidad: dos declaraciones simultáneas no se cruzan
        let desde = null, hasta = null, ids = [], monto = 0;
        if (tipo === 'cuotas') {
          if (!tienePlan(u)) throw reglaNegocio('Su unidad no tiene un plan de pagos a crédito.');
          const n = Number(b.cantidad);
          if (!Number.isInteger(n) || n < 1 || n > 24) throw invalido('Indique cuántas cuotas paga (1 a 24).');
          if (await cuotasEnRevision(proyecto, unidad, db)) throw conflicto('Ya tiene un pago de cuotas en revisión. Espere a que la administración lo valide.');
          const pl = planDe(u);
          desde = u.cuotas_pagadas + 1; hasta = u.cuotas_pagadas + n;
          if (hasta > pl.n) throw reglaNegocio(`Solo le quedan ${pl.n - u.cuotas_pagadas} cuota(s) por pagar.`);
          monto = r2(pl.total * n);
        } else {
          ids = [...new Set(String(b.cargos || '').split(',').map(s => s.trim()).filter(Boolean))];
          if (!ids.length || ids.length > 50) throw invalido('Marque al menos un cargo pendiente.');
          const cs = (await db.query('SELECT * FROM comercial.cargos WHERE proyecto_id=$1 AND unidad_id=$2 AND id = ANY($3) FOR UPDATE', [proyecto, unidad, ids])).rows;
          if (cs.length !== ids.length) throw invalido('Algún cargo no pertenece a su unidad.');
          if (cs.some(c => c.estado === 'Pagado')) throw reglaNegocio('Algún cargo marcado ya está pagado.');
          if (cs.some(c => esCuotaDelPlan(c.concepto))) throw reglaNegocio('Las cuotas del plan se pagan desde «Cuotas», en orden.');
          const enRev = await idsCargosEnRevision(proyecto, unidad, db);
          if (ids.some(id => enRev.has(id))) throw conflicto('Algún cargo ya tiene un pago en revisión.');
          monto = r2(cs.reduce((s, c) => s + Number(c.monto), 0));
        }
        if (!(monto > 0)) throw reglaNegocio('El monto a pagar debe ser mayor que cero.');
        archivo = await registrarArchivo(db, { buffer: f.buffer, nombre: Buffer.from(f.originalname || 'comprobante', 'latin1').toString('utf8'),
          tipo: tipoArchivo, subidoPor: req.usuario.email, privado: true });
        const p = (await db.query(`INSERT INTO residente.pagos(proyecto_id,unidad_id,usuario_id,tipo,cuota_desde,cuota_hasta,cargos,monto,medio,referencia,fecha_pago,comprobante_id)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING *`,
          [proyecto, unidad, req.usuario.id, tipo, desde, hasta, ids, monto, medio, referencia, fecha, archivo.id])).rows[0];
        await auditar(db, { usuario: req.usuario.email, accion: 'declarar_pago', entidad: 'residente.pagos', entidadId: String(p.id),
          despues: { tipo, cuotas: desde ? [desde, hasta] : null, cargos: ids, monto, medio, referencia, fecha_pago: fecha, comprobante_sha256: archivo.sha256 }, ip: req.ip });
        return p;
      });
      void avisarGestion(proyecto, { tipo: 'pago_declarado', titulo: 'Pago declarado', cuerpo: `${unidad} · ${req.usuario.nombre} · US$ ${Number(pago.monto).toFixed(2)}`, autor: req.usuario.email, datos: { pagoId: Number(pago.id) } });
      res.status(201).json(pagoPublico(pago));
    } catch (e) {
      if (archivo) await borrar(archivo.id).catch(() => {});   // la transacción se deshizo: no dejar el archivo suelto
      throw e;
    }
  });

// ---------- Consumos ----------
residente.get('/consumos', modulo('consumos'), async (req, res) => {
  const { proyecto } = ctx(req);
  const [u, par, en, zonas] = await Promise.all([miUnidad(req), parametros(),
    q('SELECT sum(carga_kw) carga, sum(importacion_kw) imp FROM comercial.energia_horaria WHERE proyecto_id=$1', [proyecto]),
    q('SELECT * FROM comercial.zonas_presion WHERE proyecto_id=$1 ORDER BY zona', [proyecto])]);
  const kwh = Number(u.kwh_mes), m3 = Number(u.m3_mes);
  const carga = Number(en.rows[0]?.carga || 0), imp = Number(en.rows[0]?.imp || 0);
  const solar = carga > 0 ? Math.max(0, Math.min(1, 1 - imp / carga)) : 0;
  // Red domiciliaria de su manzano (Mz 1–3 o Mz 4–6)
  const z = zonas.rows.find(x => (u.manzano <= 3 ? /Mz 1[–-]3/ : /Mz 4[–-]6/).test(x.zona)) || zonas.rows[0] || null;
  res.json({
    periodo: PERIODO_CONSUMOS,
    energia: { kwh, tarifa: par.tarifa_kwh, costo: r2(kwh * (par.tarifa_kwh || 0)), fraccionSolar: solar, co2EvitadoKg: Math.round(kwh * solar * FACTOR_CO2_KG_KWH) },
    agua: { m3, tarifa: par.tarifa_m3, costo: r2(m3 * (par.tarifa_m3 || 0)), umbralFuga: r2(m3 * 1.3) },
    presion: z && { zona: z.zona, bar: Number(z.presion_bar), minimo: Number(z.minimo_bar), maximo: Number(z.maximo_bar),
      estado: Number(z.presion_bar) < Number(z.minimo_bar) ? 'Baja' : Number(z.presion_bar) > Number(z.maximo_bar) ? 'Alta' : 'Normal' },
    consejos: ['Programe lavadora y bomba de piscina entre 10:00 y 15:00, cuando la planta solar tiene excedente.',
      `Un consumo de agua sobre ${r2(m3 * 1.3)} m³ al mes puede indicar una fuga; le avisaremos si ocurre.`]
  });
});

// ---------- Alquiler vacacional ----------
residente.get('/alquiler', modulo('renta'), async (req, res) => {
  const { proyecto, unidad } = ctx(req);
  const u = await miUnidad(req);
  res.json({ enPool: u.en_pool_alquiler, tarifaNoche: u.tarifa_noche == null ? null : Number(u.tarifa_noche), ...(await alquilerDe(proyecto, unidad)) });
});

// ---------- Servicios ----------
residente.get('/servicios', modulo('servicios'), async (req, res) => {
  const r = await q('SELECT * FROM comercial.servicios_condominio ORDER BY nombre');
  res.json({ servicios: r.rows.map(servicioDeCatalogo), nota: 'Precios de ejemplo. El servicio se agrega a su estado de cuenta como cargo pendiente.',
    puedeSolicitar: (await accesoModulo(req.usuario.rol, 'servicios')) === 'E' });
});

residente.get('/solicitudes', modulo('servicios'), async (req, res) => {
  const { proyecto, unidad } = ctx(req);
  const r = await q('SELECT * FROM residente.solicitudes WHERE proyecto_id=$1 AND unidad_id=$2 ORDER BY creado_en DESC LIMIT 100', [proyecto, unidad]);
  res.json({ solicitudes: r.rows.map(solicitudPublica) });
});

residente.post('/solicitudes', modulo('servicios', true), async (req, res) => {
  const { proyecto, unidad } = ctx(req);
  const b = req.body || {};
  const s = (await q('SELECT * FROM comercial.servicios_condominio WHERE nombre=$1', [String(b.servicio || '')])).rows[0];
  if (!s) throw invalido('Elija un servicio del catálogo.');
  const cat = servicioDeCatalogo(s);
  const cantidad = Number(b.cantidad);
  if (!Number.isInteger(cantidad) || cantidad < 1 || cantidad > (cat.periodo === 'mes' ? 24 : 60)) throw invalido(`Indique ${cat.periodo === 'mes' ? 'los meses (1 a 24)' : 'los días (1 a 60)'}.`);
  const fecha = String(b.fecha_inicio || ''), hoy = hoyBelice();
  if (!fechaValida(fecha)) throw invalido('La fecha de inicio debe tener el formato AAAA-MM-DD.');
  if (fecha < hoy) throw invalido('La fecha de inicio no puede ser anterior a hoy.');
  if (fecha > sumarDias(hoy, 365)) throw invalido('La fecha de inicio no puede ser dentro de más de un año.');
  const nota = textoLimpio(b.nota, 500) || null;
  const total = r2(cat.precio * cantidad);
  const sol = await transaccion(async db => {
    const u = await miUnidad(req, db);
    const x = (await db.query(`INSERT INTO residente.solicitudes(proyecto_id,unidad_id,usuario_id,servicio,periodo,cantidad,precio_unitario,total,fecha_inicio,nota)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`, [proyecto, unidad, req.usuario.id, cat.concepto, cat.periodo, cantidad, cat.precio, total, fecha, nota])).rows[0];
    const cargoId = 'SV' + x.id;
    await db.query(`INSERT INTO comercial.cargos(proyecto_id,id,unidad_id,propietario,concepto,monto,estado,medio_pago) VALUES ($1,$2,$3,$4,$5,$6,'Pendiente','—')`,
      [proyecto, cargoId, unidad, u.propietario, cat.concepto, total]);
    const y = (await db.query('UPDATE residente.solicitudes SET cargo_id=$2 WHERE id=$1 RETURNING *', [x.id, cargoId])).rows[0];
    await auditar(db, { usuario: req.usuario.email, accion: 'solicitar_servicio', entidad: 'residente.solicitudes', entidadId: String(x.id),
      despues: { servicio: cat.concepto, cantidad, periodo: cat.periodo, total, fecha_inicio: fecha, cargo: cargoId }, ip: req.ip });
    return y;
  });
  void avisarGestion(proyecto, { tipo: 'solicitud_nueva', titulo: 'Nueva solicitud de servicio', cuerpo: `${unidad} · ${sol.servicio}`, autor: req.usuario.email });
  res.status(201).json(solicitudPublica(sol));
});

// Cancelar: solo mientras está «Solicitada» y su cargo no está pagado ni en revisión. Se quita el cargo pendiente.
export async function cancelarSolicitud(db, s, { usuario, ip, motivo }) {
  if (s.cargo_id) {
    const c = (await db.query('SELECT estado FROM comercial.cargos WHERE proyecto_id=$1 AND id=$2 FOR UPDATE', [s.proyecto_id, s.cargo_id])).rows[0];
    if (c?.estado === 'Pagado') throw reglaNegocio('El servicio ya está pagado: no se puede cancelar.');
    const enRev = await idsCargosEnRevision(s.proyecto_id, s.unidad_id, db);
    if (enRev.has(s.cargo_id)) throw conflicto('El cargo del servicio tiene un pago en revisión: no se puede cancelar.');
    if (c) await db.query('DELETE FROM comercial.cargos WHERE proyecto_id=$1 AND id=$2', [s.proyecto_id, s.cargo_id]);
  }
  const y = (await db.query(`UPDATE residente.solicitudes SET estado='Cancelada' WHERE id=$1 RETURNING *`, [s.id])).rows[0];
  await auditar(db, { usuario, accion: 'cancelar_solicitud', entidad: 'residente.solicitudes', entidadId: String(s.id), antes: { estado: s.estado, cargo: s.cargo_id },
    despues: { estado: 'Cancelada', motivo: motivo || null }, ip });
  return y;
}

residente.post('/solicitudes/:id/cancelar', modulo('servicios', true), async (req, res) => {
  const { proyecto, unidad } = ctx(req);
  const y = await transaccion(async db => {
    const s = (await db.query('SELECT * FROM residente.solicitudes WHERE id=$1 AND proyecto_id=$2 AND unidad_id=$3 FOR UPDATE', [Number(req.params.id) || 0, proyecto, unidad])).rows[0];
    if (!s) throw noEncontrado('No se encontró la solicitud.');
    if (s.estado !== 'Solicitada') throw reglaNegocio(`La solicitud está «${s.estado}»: ya no se puede cancelar desde la app. Contacte a la administración.`);
    return cancelarSolicitud(db, s, { usuario: req.usuario.email, ip: req.ip });
  });
  void avisarGestion(proyecto, { tipo: 'solicitud_cancelada', titulo: 'Solicitud cancelada por el propietario', cuerpo: `${unidad} · ${y.servicio}`, autor: req.usuario.email });
  res.json(solicitudPublica(y));
});

// ---------- Avisos ----------
const avisoPublico = a => ({ id: Number(a.id), tipo: a.tipo, titulo: a.titulo, cuerpo: a.cuerpo, publicadoEn: a.publicado_en, leido: !!a.leido });
residente.get('/avisos', modulo('portal'), async (req, res) => {
  const r = await q(`SELECT a.*, l.leido_en IS NOT NULL leido FROM residente.avisos a
      LEFT JOIN residente.avisos_leidos l ON l.aviso_id=a.id AND l.usuario_id=$2
     WHERE a.proyecto_id=$1 AND a.retirado_en IS NULL ORDER BY a.publicado_en DESC LIMIT 100`, [req.usuario.proyecto_id, req.usuario.id]);
  res.json({ avisos: r.rows.map(avisoPublico) });
});
residente.post('/avisos/leidos', modulo('portal'), async (req, res) => {
  const ids = Array.isArray(req.body?.ids) ? req.body.ids.map(Number).filter(Number.isInteger).slice(0, 200) : null;
  await q(`INSERT INTO residente.avisos_leidos(aviso_id, usuario_id)
     SELECT a.id, $2 FROM residente.avisos a WHERE a.proyecto_id=$1 AND a.retirado_en IS NULL ${ids ? 'AND a.id = ANY($3)' : ''}
     ON CONFLICT DO NOTHING`, ids ? [req.usuario.proyecto_id, req.usuario.id, ids] : [req.usuario.proyecto_id, req.usuario.id]);
  res.status(204).end();
});

// ---------- Teléfonos para notificaciones ----------
const TOKEN_EXPO = /^Expo(nent)?PushToken\[[^\]]{10,200}\]$/;
residente.post('/dispositivos', async (req, res) => {
  const token = String(req.body?.token || ''), plataforma = String(req.body?.plataforma || '');
  if (!TOKEN_EXPO.test(token)) throw invalido('Token de notificaciones no válido.');
  if (!['ios', 'android'].includes(plataforma)) throw invalido('Plataforma no válida.');
  // Un teléfono pertenece a una sola cuenta: si otra persona inicia sesión en él, el token pasa a la nueva cuenta.
  await q(`INSERT INTO residente.dispositivos(token, usuario_id, plataforma) VALUES ($1,$2,$3)
     ON CONFLICT (token) DO UPDATE SET usuario_id=EXCLUDED.usuario_id, plataforma=EXCLUDED.plataforma, actualizado_en=now()`, [token, req.usuario.id, plataforma]);
  res.status(204).end();
});
residente.post('/dispositivos/baja', async (req, res) => {
  await q('DELETE FROM residente.dispositivos WHERE token=$1 AND usuario_id=$2', [String(req.body?.token || ''), req.usuario.id]);
  res.status(204).end();
});
