// Notificaciones push a la app móvil por el servicio de Expo (https://docs.expo.dev/push/sending-notifications/).
// Nunca hace fallar la operación que la dispara: si el envío falla, se registra en el log y se sigue.
//   PUSH_HABILITADO=false        → no se envía nada (pruebas, entornos sin salida a internet)
//   EXPO_ACCESS_TOKEN (opcional) → si el proyecto de Expo exige «enhanced security» para push
import { q } from '../db/pool.js';

const URL_EXPO = 'https://exp.host/--/api/v2/push/send';
const habilitado = () => !['0', 'false', 'no'].includes(String(process.env.PUSH_HABILITADO ?? 'true').toLowerCase());

// Canales de Android (la app crea los mismos en src/push.ts)
export const CANALES = { avisos: 'avisos', pagos: 'pagos', servicios: 'servicios' };

async function enviarATokens(tokens, mensaje) {
  if (!tokens.length || !habilitado()) return;
  const cuerpo = tokens.map(to => ({ to, sound: 'default', priority: 'high', title: mensaje.titulo, body: mensaje.cuerpo,
    channelId: mensaje.canal || CANALES.avisos, data: { pantalla: mensaje.pantalla || 'avisos', ...(mensaje.datos || {}) } }));
  const lotes = [];
  for (let i = 0; i < cuerpo.length; i += 100) lotes.push(cuerpo.slice(i, i + 100));   // límite de Expo por petición
  for (const lote of lotes) {
    try {
      const r = await fetch(URL_EXPO, {
        method: 'POST', signal: AbortSignal.timeout(10_000),
        headers: { 'content-type': 'application/json', accept: 'application/json',
          ...(process.env.EXPO_ACCESS_TOKEN ? { authorization: 'Bearer ' + process.env.EXPO_ACCESS_TOKEN } : {}) },
        body: JSON.stringify(lote)
      });
      const j = await r.json().catch(() => ({}));
      // Teléfonos que ya no existen (app desinstalada): se dan de baja
      const muertos = (j.data || []).map((t, k) => (t.status === 'error' && t.details?.error === 'DeviceNotRegistered' ? lote[k].to : null)).filter(Boolean);
      if (muertos.length) await q('DELETE FROM residente.dispositivos WHERE token = ANY($1)', [muertos]);
      if (!r.ok) console.warn('[push] Expo respondió', r.status, JSON.stringify(j).slice(0, 300));
    } catch (e) { console.warn('[push] No se pudo enviar:', e.message); }
  }
}

// A un usuario (todos sus teléfonos)
export async function avisarUsuario(usuarioId, mensaje) {
  try {
    const r = await q('SELECT token FROM residente.dispositivos WHERE usuario_id=$1', [usuarioId]);
    await enviarATokens(r.rows.map(x => x.token), mensaje);
  } catch (e) { console.warn('[push]', e.message); }
}

// A todos los propietarios activos de un desarrollo
export async function avisarProyecto(proyectoId, mensaje) {
  try {
    const r = await q(`SELECT d.token FROM residente.dispositivos d JOIN seguridad.usuarios u ON u.id = d.usuario_id
       WHERE u.rol = 'prop' AND u.activo AND u.proyecto_id = $1`, [proyectoId]);
    await enviarATokens(r.rows.map(x => x.token), mensaje);
  } catch (e) { console.warn('[push]', e.message); }
}
