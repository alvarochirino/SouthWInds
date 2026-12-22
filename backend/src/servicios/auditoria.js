import { q } from '../db/pool.js';
export async function auditar(cliente, { usuario, accion, entidad, entidadId, antes, despues, ip }) {
  const db = cliente || { query: q };
  await db.query(
    'INSERT INTO seguridad.auditoria(usuario_email, accion, entidad, entidad_id, antes, despues, ip) VALUES ($1,$2,$3,$4,$5,$6,$7)',
    [usuario || null, accion, entidad, entidadId || null, antes ?? null, despues ?? null, ip || null]);
}
