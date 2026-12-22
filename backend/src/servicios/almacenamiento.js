// Almacenamiento de archivos en disco (carpeta STORAGE_DIR). Para S3 o similar, reemplace
// guardar(), abrir() y borrar() manteniendo la misma firma.
import fs from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { config } from '../config.js';
import { q } from '../db/pool.js';

export const TIPOS_PERMITIDOS = new Set(['image/png', 'image/jpeg', 'image/gif', 'image/webp', 'image/svg+xml', 'video/mp4', 'video/webm',
  'application/pdf', 'text/csv', 'text/markdown', 'application/json', 'text/plain',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/zip']);
export const LIMITE_BYTES = 20 * 1048576;

export const nuevoId = () => crypto.randomBytes(16).toString('hex');   // 32 caracteres, como el prototipo
export const sha256 = buf => crypto.createHash('sha256').update(buf).digest('hex');

const rutaDe = id => path.join(config.almacenamiento, id.slice(0, 2), id);

export async function guardar(id, buffer) {
  const p = rutaDe(id);
  await fs.mkdir(path.dirname(p), { recursive: true });
  await fs.writeFile(p, buffer);
  return path.relative(config.almacenamiento, p);
}
export const abrir = id => createReadStream(rutaDe(id));
export async function borrar(id) { await fs.rm(rutaDe(id), { force: true }); }

// Guarda un archivo y lo registra en operacion.archivos respetando la cuota de almacenamiento.
// db: cliente de una transacción (o null). Devuelve { id, sha256 }.
export async function registrarArchivo(db, { buffer, nombre, tipo, subidoPor, privado = false }) {
  const consulta = db ? (t, p) => db.query(t, p) : q;
  const uso = (await consulta('SELECT count(*)::int n, COALESCE(sum(bytes),0)::bigint b FROM operacion.archivos')).rows[0];
  if (uso.n >= config.maxArchivos || Number(uso.b) + buffer.length > config.cuotaArchivosBytes) {
    const e = new Error('Se alcanzó la cuota de almacenamiento.'); e.estado = 409; e.codigo = 'quota_or_state'; throw e;
  }
  const id = nuevoId(), hash = sha256(buffer);
  const ruta = await guardar(id, buffer);
  try {
    await consulta('INSERT INTO operacion.archivos(id,nombre,tipo_contenido,bytes,sha256,ruta,subido_por,privado) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)',
      [id, nombre, tipo, buffer.length, hash, ruta, subidoPor, privado]);
  } catch (e) { await borrar(id); throw e; }
  return { id, sha256: hash };
}
