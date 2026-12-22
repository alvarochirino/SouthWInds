// Tiempo real con Server-Sent Events. Los cambios se difunden con LISTEN/NOTIFY de PostgreSQL,
// así funciona con varias instancias del backend detrás de un balanceador.
import { pool } from '../db/pool.js';

const suscriptores = new Map(); // coleccion → Set<res>
const CANAL = 'atlas_cambios';
let oyente = null, latido = null, detenido = false;

export async function iniciarTiempoReal() {
  detenido = false;
  if (!latido) latido = setInterval(() => {
    new Set([...suscriptores.values()].flatMap(s => [...s])).forEach(res => res.write(': latido\n\n'));
  }, 25_000).unref();
  try {
    const c = await pool.connect();
    c.on('notification', m => difundirLocal(m.payload));
    c.on('error', e => {
      // Conexión perdida (reinicio de la base, red): liberar el cliente roto y reintentar
      console.error('[tiempo-real] conexión LISTEN perdida:', e.message);
      try { c.release(true); } catch (_) {}
      oyente = null;
      if (!detenido) setTimeout(() => iniciarTiempoReal().catch(() => {}), 2000);
    });
    await c.query('LISTEN ' + CANAL);
    oyente = c;
  } catch (e) {
    console.error('[tiempo-real] no se pudo escuchar cambios:', e.message);
    if (!detenido) setTimeout(() => iniciarTiempoReal().catch(() => {}), 5000);
  }
}

export function detenerTiempoReal() {
  detenido = true;
  clearInterval(latido); latido = null;
  for (const s of suscriptores.values()) for (const res of s) res.end();
  suscriptores.clear();
  if (oyente) { try { oyente.release(); } catch (_) {} oyente = null; }
}

function difundirLocal(carga) {
  // Eventos de negocio: {"canal":"…","evento":{…}} → «event: aviso» a quienes escuchan ese canal
  if (carga && carga[0] === '{') {
    let m; try { m = JSON.parse(carga); } catch (_) { return; }
    for (const res of suscriptores.get('evt:' + m.canal) || []) res.write(`event: aviso\ndata: ${JSON.stringify(m.evento)}\n\n`);
    return;
  }
  // Cambios de colecciones (nombre de la colección)
  for (const res of suscriptores.get(carga) || []) res.write(`event: cambio\ndata: ${JSON.stringify({ coleccion: carga })}\n\n`);
}

export async function notificarCambio(cliente, coleccion) {
  await (cliente || pool).query('SELECT pg_notify($1, $2)', [CANAL, coleccion]);
}

/* Eventos de negocio entre la app y la web (ver rutas/eventos.js). Canales:
 *   usuario:<id>          lo que le pasa a un usuario (pago validado, solicitud programada, nuevo cargo…)
 *   propietarios:<proy>   avisos de la administración a los propietarios de un desarrollo
 *   gestion               lo que hacen los propietarios y otros miembros del equipo (pago declarado, solicitud…)
 * Nunca hace fallar la operación que lo dispara. */
export async function emitirEvento(canal, evento) {
  try {
    const carga = JSON.stringify({ canal, evento: { ...evento, en: new Date().toISOString() } });
    if (carga.length > 7500) return;   // límite de pg_notify
    await pool.query('SELECT pg_notify($1, $2)', [CANAL, carga]);
  } catch (e) { console.warn('[eventos]', e.message); }
}

export function suscribir(colecciones, req, res) {
  res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
  res.write('retry: 3000\n\n');
  for (const c of colecciones) { if (!suscriptores.has(c)) suscriptores.set(c, new Set()); suscriptores.get(c).add(res); }
  req.on('close', () => colecciones.forEach(c => suscriptores.get(c)?.delete(res)));
}
