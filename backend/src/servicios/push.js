// =====================================================================
// Notificaciones: push a la app móvil + eventos en tiempo real a la web.
//
// Push: servicio de Expo (https://docs.expo.dev/push/overview/). Expo entrega en Android por
// Firebase Cloud Messaging (FCM v1) y en iOS por APNs, con las credenciales cargadas en EAS:
//   · Android: proyecto de Firebase → google-services.json en la app + clave de cuenta de servicio
//     FCM v1 subida con `eas credentials` (ver docs/09-APP-MOVIL-RESIDENTES.md).
//   · iOS: clave APNs que EAS crea en la primera compilación.
// El servidor no guarda credenciales de Firebase: solo los tokens Expo de cada teléfono.
//
// Flujo de un envío: ticket (aceptado por Expo) → recibo (entregado o no a FCM/APNs, ~1 min después).
// Los recibos se revisan para dar de baja teléfonos desinstalados y detectar credenciales faltantes
// (InvalidCredentials = falta la clave FCM v1 o APNs en EAS). El último resultado queda en estadoPush().
//
//   PUSH_HABILITADO=false        → no se envía nada (pruebas, entornos sin salida a internet)
//   EXPO_ACCESS_TOKEN (opcional) → si el proyecto de Expo exige «enhanced security» para push
// Nunca hace fallar la operación que la dispara.
// =====================================================================
import { q } from '../db/pool.js';
import { emitirEvento } from './tiempo-real.js';

const URL_ENVIO = 'https://exp.host/--/api/v2/push/send';
const URL_RECIBOS = 'https://exp.host/--/api/v2/push/getReceipts';
const ESPERA_RECIBOS_MS = Number(process.env.PUSH_ESPERA_RECIBOS_MS || 60_000);
export const pushHabilitado = () => !['0', 'false', 'no'].includes(String(process.env.PUSH_HABILITADO ?? 'true').toLowerCase());

// Canales de Android (la app crea los mismos en movil/src/push.ts)
export const CANALES = { avisos: 'avisos', pagos: 'pagos', servicios: 'servicios' };

// Diagnóstico para «App de residentes → Notificaciones» (por instancia; se reinicia con el servidor)
const estado = { enviados: 0, entregados: 0, fallidos: 0, ultimoEnvio: null, ultimoError: null, credenciales: null };
const ERRORES = {
  InvalidCredentials: 'Faltan o no son válidas las credenciales de envío en EAS: clave FCM v1 de Firebase (Android) o clave APNs (iOS).',
  MismatchSenderId: 'El google-services.json de la app no corresponde al proyecto de Firebase de la clave FCM v1 cargada en EAS.',
  MessageTooBig: 'El mensaje supera 4 KB.',
  MessageRateExceeded: 'Demasiados mensajes seguidos al mismo teléfono.',
  DeviceNotRegistered: 'El teléfono desinstaló la app o revocó el permiso: se dio de baja.'
};
const registrarError = (codigo, detalle) => {
  estado.fallidos++;
  estado.ultimoError = { codigo, mensaje: ERRORES[codigo] || detalle || codigo, en: new Date().toISOString() };
  if (codigo === 'InvalidCredentials' || codigo === 'MismatchSenderId') estado.credenciales = 'error';
  if (codigo !== 'DeviceNotRegistered') console.warn('[push]', codigo, detalle || '');
};
export const estadoPush = () => ({ habilitado: pushHabilitado(), tokenExpo: !!process.env.EXPO_ACCESS_TOKEN, ...estado });

const cabeceras = () => ({ 'content-type': 'application/json', accept: 'application/json',
  ...(process.env.EXPO_ACCESS_TOKEN ? { authorization: 'Bearer ' + process.env.EXPO_ACCESS_TOKEN } : {}) });
const darDeBaja = tokens => tokens.length ? q('DELETE FROM residente.dispositivos WHERE token = ANY($1)', [tokens]).catch(() => {}) : null;

async function revisarRecibos(ids) {
  try {
    for (let i = 0; i < ids.length; i += 300) {
      const lote = ids.slice(i, i + 300);
      const r = await fetch(URL_RECIBOS, { method: 'POST', signal: AbortSignal.timeout(10_000), headers: cabeceras(), body: JSON.stringify({ ids: lote.map(x => x.id) }) });
      const j = await r.json().catch(() => ({}));
      const muertos = [];
      for (const { id, token } of lote) {
        const rec = j.data?.[id]; if (!rec) continue;
        if (rec.status === 'ok') { estado.entregados++; if (estado.credenciales !== 'error') estado.credenciales = 'ok'; continue; }
        const codigo = rec.details?.error || 'Error';
        registrarError(codigo, rec.message);
        if (codigo === 'DeviceNotRegistered') muertos.push(token);
      }
      await darDeBaja(muertos);
    }
  } catch (e) { console.warn('[push] No se pudieron leer los recibos:', e.message); }
}

async function enviarATokens(tokens, mensaje) {
  if (!tokens.length || !pushHabilitado()) return 0;
  const cuerpo = tokens.map(to => ({ to, sound: 'default', priority: 'high', title: mensaje.titulo, body: mensaje.cuerpo,
    channelId: mensaje.canal || CANALES.avisos, data: { pantalla: mensaje.pantalla || 'avisos', ...(mensaje.datos || {}) } }));
  const tickets = [];
  for (let i = 0; i < cuerpo.length; i += 100) {   // límite de Expo por petición
    const lote = cuerpo.slice(i, i + 100);
    try {
      const r = await fetch(URL_ENVIO, { method: 'POST', signal: AbortSignal.timeout(10_000), headers: cabeceras(), body: JSON.stringify(lote) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { registrarError(j.errors?.[0]?.code || 'HTTP_' + r.status, JSON.stringify(j).slice(0, 300)); continue; }
      const muertos = [];
      (j.data || []).forEach((t, k) => {
        estado.enviados++;
        if (t.status === 'ok' && t.id) tickets.push({ id: t.id, token: lote[k].to });
        else { const c = t.details?.error || 'Error'; registrarError(c, t.message); if (c === 'DeviceNotRegistered') muertos.push(lote[k].to); }
      });
      await darDeBaja(muertos);
    } catch (e) { registrarError('SinConexion', 'No se pudo contactar al servicio de Expo: ' + e.message); }
  }
  estado.ultimoEnvio = new Date().toISOString();
  if (tickets.length) setTimeout(() => revisarRecibos(tickets), ESPERA_RECIBOS_MS).unref();
  return tickets.length;
}

// Datos que viajan a la web junto con el aviso (la app los recibe como push)
const evento = (m, extra) => ({ tipo: m.tipo || 'aviso', titulo: m.titulo, cuerpo: m.cuerpo, pantalla: m.pantalla || null,
  autor: m.autor || null, proyecto: m.proyecto || null, ...(m.datos || {}), ...extra });

// A un usuario: push a todos sus teléfonos + evento a su sesión web
export async function avisarUsuario(usuarioId, mensaje) {
  void emitirEvento('usuario:' + usuarioId, evento(mensaje));
  try {
    const r = await q('SELECT token FROM residente.dispositivos WHERE usuario_id=$1', [usuarioId]);
    return await enviarATokens(r.rows.map(x => x.token), mensaje);
  } catch (e) { console.warn('[push]', e.message); return 0; }
}

// A los propietarios de una unidad (pueden ser varios usuarios)
export async function avisarUnidad(proyectoId, unidadId, mensaje) {
  try {
    const r = await q(`SELECT id FROM seguridad.usuarios WHERE rol='prop' AND activo AND proyecto_id=$1 AND unidad_id=$2`, [proyectoId, unidadId]);
    for (const u of r.rows) await avisarUsuario(u.id, mensaje);
  } catch (e) { console.warn('[push]', e.message); }
}

// A todos los propietarios activos de un desarrollo
export async function avisarProyecto(proyectoId, mensaje) {
  void emitirEvento('propietarios:' + proyectoId, evento(mensaje, { proyecto: proyectoId }));
  try {
    const r = await q(`SELECT d.token FROM residente.dispositivos d JOIN seguridad.usuarios u ON u.id = d.usuario_id
       WHERE u.rol = 'prop' AND u.activo AND u.proyecto_id = $1`, [proyectoId]);
    return await enviarATokens(r.rows.map(x => x.token), mensaje);
  } catch (e) { console.warn('[push]', e.message); return 0; }
}

// Al equipo que atiende (web): pago declarado, solicitud nueva o cancelada, cobros… Solo evento, sin push.
export function avisarGestion(proyectoId, mensaje) {
  return emitirEvento('gestion', evento(mensaje, { proyecto: proyectoId }));
}

// Prueba desde la web: envía y espera el ticket para informar el resultado
export async function pruebaPush(usuarioIds) {
  const r = await q('SELECT token, usuario_id FROM residente.dispositivos WHERE usuario_id = ANY($1)', [usuarioIds]);
  const enviados = await enviarATokens(r.rows.map(x => x.token), { titulo: 'Notificación de prueba',
    cuerpo: 'Si ve este mensaje, las notificaciones de Southwinds funcionan en este teléfono.', canal: CANALES.avisos, pantalla: 'avisos' });
  return { dispositivos: r.rows.length, aceptados: enviados };
}
