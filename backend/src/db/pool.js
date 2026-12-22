import pg from 'pg';
import { config } from '../config.js';

// numeric → number (los montos del POA y de ventas se usan como números en la interfaz)
pg.types.setTypeParser(1700, v => (v === null ? null : Number(v)));

export const pool = new pg.Pool({
  connectionString: config.baseDatos,
  ssl: config.sslBaseDatos,
  max: Number(process.env.DB_POOL_MAX || 10),
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 10_000
});

// Un cliente inactivo que pierde la conexión emite «error» en el pool: registrarlo en vez de tumbar el proceso.
pool.on('error', e => console.error('[db] conexión inactiva perdida:', e.message));

export const q = (text, params) => pool.query(text, params);

export async function transaccion(fn) {
  const c = await pool.connect();
  try { await c.query('BEGIN'); const r = await fn(c); await c.query('COMMIT'); return r; }
  catch (e) { await c.query('ROLLBACK').catch(() => {}); throw e; }
  finally { c.release(); }
}
