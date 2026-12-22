// Base compartida de la plataforma: /api/db/:coleccion[/:id]
// Misma semántica que claude.use('db') del prototipo: set = reemplazar, update = combinar campos.
import { Router } from 'express';
import { q, transaccion } from '../db/pool.js';
import { sesionOpcional, requiereSesion, leerUsuario } from '../middleware/autenticacion.js';
import { COLECCIONES, puedeLeer, puedeEscribir } from '../servicios/permisos.js';
import { REGLAS } from '../servicios/reglas-negocio.js';
import { auditar } from '../servicios/auditoria.js';
import { notificarCambio, suscribir } from '../servicios/tiempo-real.js';
import { noEncontrado, prohibido, invalido, noAutenticado, reglaNegocio } from '../servicios/errores.js';

export const colecciones = Router();
const tabla = c => { if (!COLECCIONES.includes(c)) throw noEncontrado('Colección desconocida: ' + c); return 'operacion.' + c; };
const fila = r => ({ id: r.id, data: r.datos, version: r.version, updatedAt: r.actualizado_en });

async function exigirLectura(req) {
  if (!(await puedeLeer(req.usuario?.rol, req.params.col))) throw req.usuario ? prohibido() : noAutenticado();
}

// Flujo de cambios de varias colecciones en una sola conexión: /api/db/_stream?cols=a,b&token=…
// (EventSource no envía cabeceras: el token llega en la URL)
colecciones.get('/_stream', async (req, res) => {
  req.usuario = await leerUsuario(req);
  const pedidas = String(req.query.cols || '').split(',').filter(c => COLECCIONES.includes(c));
  const permitidas = [];
  for (const c of pedidas) if (await puedeLeer(req.usuario?.rol, c)) permitidas.push(c);
  if (!permitidas.length) throw req.usuario ? prohibido() : noAutenticado();
  suscribir(permitidas, req, res);
});

colecciones.get('/:col', sesionOpcional, async (req, res) => {
  const t = tabla(req.params.col); await exigirLectura(req);
  const r = await q(`SELECT id, datos, version, actualizado_en FROM ${t} ORDER BY id`);
  res.json({ docs: r.rows.map(fila) });
});

colecciones.get('/:col/:id', sesionOpcional, async (req, res) => {
  const t = tabla(req.params.col); await exigirLectura(req);
  const r = await q(`SELECT id, datos, version, actualizado_en FROM ${t} WHERE id=$1`, [req.params.id]);
  if (!r.rows[0]) { if (req.query.opcional) return res.json({ id: req.params.id, exists: false }); throw noEncontrado('El documento no existe.'); }
  res.json(fila(r.rows[0]));
});

async function escribir(req, res, modo) {
  const col = req.params.col, id = req.params.id, t = tabla(col);
  if (!(await puedeEscribir(req.usuario.rol, col))) throw prohibido();
  const cuerpo = req.body;
  if (!cuerpo || typeof cuerpo !== 'object' || Array.isArray(cuerpo)) throw invalido('El documento debe ser un objeto JSON.');
  if (id.length > 200) throw invalido('Identificador demasiado largo.');
  const r = await transaccion(async db => {
    const prev = (await db.query(`SELECT datos, version FROM ${t} WHERE id=$1 FOR UPDATE`, [id])).rows[0];
    if (modo === 'update' && !prev) throw noEncontrado('El documento no existe.');
    const datos = modo === 'update' ? { ...prev.datos, ...cuerpo } : cuerpo;
    if (REGLAS[col]) await REGLAS[col](datos, id, db);
    const out = (await db.query(
      `INSERT INTO ${t}(id, datos, actualizado_por) VALUES ($1,$2,$3)
       ON CONFLICT (id) DO UPDATE SET datos=EXCLUDED.datos, version=${t}.version+1, actualizado_en=now(), actualizado_por=EXCLUDED.actualizado_por
       RETURNING id, datos, version, actualizado_en`, [id, datos, req.usuario.email])).rows[0];
    await auditar(db, { usuario: req.usuario.email, accion: prev ? (modo === 'update' ? 'actualizar' : 'reemplazar') : 'crear', entidad: col, entidadId: id, antes: prev?.datos, despues: datos, ip: req.ip });
    await notificarCambio(db, col);
    return out;
  }).catch(e => { if (e.code === 'P0001' || e.code === '23514') throw reglaNegocio(e.message); throw e; });
  res.json(fila(r));
}

colecciones.put('/:col/:id', requiereSesion, (req, res) => escribir(req, res, 'set'));
colecciones.patch('/:col/:id', requiereSesion, (req, res) => escribir(req, res, 'update'));

colecciones.delete('/:col/:id', requiereSesion, async (req, res) => {
  const col = req.params.col, t = tabla(col);
  if (!(await puedeEscribir(req.usuario.rol, col))) throw prohibido();
  await transaccion(async db => {
    const prev = (await db.query(`DELETE FROM ${t} WHERE id=$1 RETURNING datos`, [req.params.id])).rows[0];
    if (prev) { await auditar(db, { usuario: req.usuario.email, accion: 'eliminar', entidad: col, entidadId: req.params.id, antes: prev.datos, ip: req.ip }); await notificarCambio(db, col); }
  });
  res.status(204).end();
});
