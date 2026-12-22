// Archivos: fotos del sistema, documentos de obra y evidencias MRV.
// Equivale a claude.use('assets'): upload, list, delete. Se sirven en /_blob/:id.
import { Router } from 'express';
import multer from 'multer';
import { q } from '../db/pool.js';
import { config } from '../config.js';
import { requiereSesion } from '../middleware/autenticacion.js';
import { tieneCapacidad } from '../servicios/permisos.js';
import { TIPOS_PERMITIDOS, LIMITE_BYTES, nuevoId, sha256, guardar, abrir, borrar } from '../servicios/almacenamiento.js';
import { auditar } from '../servicios/auditoria.js';
import { ErrorApi, prohibido, invalido, noEncontrado } from '../servicios/errores.js';

export const archivos = Router();
const subida = multer({ storage: multer.memoryStorage(), limits: { fileSize: LIMITE_BYTES, files: 1 } });
const exigir = async req => { if (!(await tieneCapacidad(req.usuario.rol, 'archivos'))) throw prohibido('Su perfil no puede subir ni quitar archivos.'); };
const url = id => '/_blob/' + id;

archivos.post('/', requiereSesion, async (req, res, next) => { try { await exigir(req); next(); } catch (e) { next(e); } },
  (req, res, next) => subida.single('archivo')(req, res, e => {
    if (e?.code === 'LIMIT_FILE_SIZE') return next(new ErrorApi(413, 'too_large', 'El archivo supera 20 MB.'));
    next(e);
  }),
  async (req, res) => {
    const f = req.file; if (!f || !f.size) throw invalido('Adjunte un archivo no vacío en el campo «archivo».');
    const tipo = (req.body?.tipo || f.mimetype || '').split(';')[0].trim();
    if (!TIPOS_PERMITIDOS.has(tipo)) throw new ErrorApi(415, 'unsupported_type', 'Tipo de archivo no admitido: ' + (tipo || 'desconocido'));
    const uso = (await q('SELECT count(*)::int n, COALESCE(sum(bytes),0)::bigint b FROM operacion.archivos')).rows[0];
    if (uso.n >= config.maxArchivos || Number(uso.b) + f.size > config.cuotaArchivosBytes)
      throw new ErrorApi(409, 'quota_or_state', 'Se alcanzó la cuota de almacenamiento.');
    const id = nuevoId(), hash = sha256(f.buffer);
    const ruta = await guardar(id, f.buffer);
    const nombre = Buffer.from(f.originalname, 'latin1').toString('utf8');
    await q('INSERT INTO operacion.archivos(id,nombre,tipo_contenido,bytes,sha256,ruta,subido_por) VALUES ($1,$2,$3,$4,$5,$6,$7)',
      [id, nombre, tipo, f.size, hash, ruta, req.usuario.email]);
    await auditar(null, { usuario: req.usuario.email, accion: 'subir_archivo', entidad: 'archivos', entidadId: id, despues: { nombre, bytes: f.size, sha256: hash }, ip: req.ip });
    res.status(201).json({ id, url: url(id), sizeBytes: f.size, contentType: tipo, sha256: hash });
  });

archivos.get('/', requiereSesion, async (req, res) => {
  await exigir(req);
  const r = await q('SELECT id, tipo_contenido, bytes, subido_en FROM operacion.archivos ORDER BY subido_en');
  const bytes = r.rows.reduce((s, x) => s + Number(x.bytes), 0);
  res.json({
    assets: r.rows.map(x => ({ id: x.id, url: url(x.id), contentType: x.tipo_contenido, sizeBytes: Number(x.bytes), createdAt: x.subido_en })),
    usage: { files: r.rows.length, bytes, maxFiles: config.maxArchivos, maxBytes: config.cuotaArchivosBytes }
  });
});

archivos.delete('/:id', requiereSesion, async (req, res) => {
  await exigir(req);
  const r = await q('DELETE FROM operacion.archivos WHERE id=$1 RETURNING nombre', [req.params.id]);
  if (r.rows[0]) { await borrar(req.params.id); await auditar(null, { usuario: req.usuario.email, accion: 'eliminar_archivo', entidad: 'archivos', entidadId: req.params.id, antes: r.rows[0], ip: req.ip }); }
  res.json({ deleted: !!r.rows[0] });
});

// Entrega pública por identificador opaco (igual que /_blob/<id> en el prototipo)
export async function servirBlob(req, res) {
  if (!/^[0-9a-f]{32}$/.test(req.params.id)) throw noEncontrado();
  const r = (await q('SELECT nombre, tipo_contenido, bytes FROM operacion.archivos WHERE id=$1 AND NOT privado', [req.params.id])).rows[0];
  if (!r) throw noEncontrado();
  res.set({ 'Content-Type': r.tipo_contenido, 'Content-Length': r.bytes, 'Cache-Control': 'private, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff',
    'Content-Disposition': `inline; filename*=UTF-8''${encodeURIComponent(r.nombre)}` });
  if (r.tipo_contenido === 'image/svg+xml') res.set('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'");
  abrir(req.params.id).on('error', () => res.status(404).end()).pipe(res);
}
