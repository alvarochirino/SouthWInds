// Aplica en orden los archivos de database/migraciones que aún no se aplicaron.
//   npm run db:migrar               → aplica pendientes
//   npm run db:migrar -- --reiniciar → BORRA los esquemas y vuelve a crear todo (solo desarrollo)
import fs from 'node:fs';
import path from 'node:path';
import { config } from '../src/config.js';
import { pool } from '../src/db/pool.js';

const dir = path.join(config.raiz, 'database/migraciones');
const c = await pool.connect();
try {
  if (process.argv.includes('--reiniciar')) {
    if (config.entorno === 'production') throw new Error('No se permite --reiniciar en producción.');
    await c.query('DROP SCHEMA IF EXISTS residente, comercial, operacion, contenido, seguridad CASCADE; DROP TABLE IF EXISTS public.migraciones_aplicadas');
    console.log('Esquemas eliminados.');
  }
  await c.query('CREATE TABLE IF NOT EXISTS public.migraciones_aplicadas (archivo text PRIMARY KEY, aplicada_en timestamptz NOT NULL DEFAULT now())');
  const hechas = new Set((await c.query('SELECT archivo FROM public.migraciones_aplicadas')).rows.map(r => r.archivo));
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.sql')).sort()) {
    if (hechas.has(f)) continue;
    await c.query('BEGIN');
    try {
      await c.query(fs.readFileSync(path.join(dir, f), 'utf8'));
      await c.query('INSERT INTO public.migraciones_aplicadas(archivo) VALUES ($1)', [f]);
      await c.query('COMMIT'); console.log('✔', f);
    } catch (e) { await c.query('ROLLBACK'); throw new Error(`${f}: ${e.message}`); }
  }
  console.log('Migraciones al día.');
} catch (e) {
  console.error('✖ Migración: ' + e.message);
  process.exitCode = 1;
} finally { c.release(); await pool.end(); }
