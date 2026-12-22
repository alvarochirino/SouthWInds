import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { config } from '../config.js';
import { q } from '../db/pool.js';
import { requiereSesion, perfilPublico } from '../middleware/autenticacion.js';
import { resumenPermisos } from '../servicios/permisos.js';
import { auditar } from '../servicios/auditoria.js';
import { ErrorApi, invalido, demasiados } from '../servicios/errores.js';

export const auth = Router();

// Reglas de contraseña (las mismas para crear usuarios, restablecer y cambiar la propia)
export function validarContrasena(p) {
  const s = String(p || '');
  if (s.length < config.longitudMinimaContrasena) throw invalido(`La contraseña debe tener al menos ${config.longitudMinimaContrasena} caracteres.`);
  if (s.length > 128) throw invalido('La contraseña no puede superar 128 caracteres.');
  if (!/[A-Za-zÁÉÍÓÚÑáéíóúñ]/.test(s) || !/\d/.test(s)) throw invalido('La contraseña debe combinar letras y números.');
}
const HASH_FALSO = bcrypt.hashSync('sin-usuario', 12); // iguala el tiempo de respuesta si el correo no existe

// Contraseñas de prueba para completar el formulario (solo con DEMO_MODE=true)
function credencialesDemo() {
  try {
    const f = path.join(config.raiz, 'database/semillas/datos/usuarios-demo.json');
    return Object.fromEntries(JSON.parse(fs.readFileSync(f, 'utf8')).map(u => [u.email, u.pass]));
  } catch (_) { return {}; }
}

// Límite de intentos de ingreso por IP (ventana de 15 minutos, en memoria).
// Complementa el bloqueo por cuenta: frena a quien prueba muchos correos distintos.
const intentosIp = new Map();
const VENTANA = 15 * 60_000;
setInterval(() => { const t = Date.now(); for (const [ip, v] of intentosIp) if (t - v.desde > VENTANA) intentosIp.delete(ip); }, 60_000).unref();
// Solo cuentan los intentos fallidos: una oficina con muchos usuarios detrás de una IP no se bloquea.
function limitarIp(req) {
  const v = intentosIp.get(req.ip || 'desconocida');
  if (v && Date.now() - v.desde <= VENTANA && v.n >= config.ingresosPorIpCada15Min)
    throw demasiados('Demasiados intentos fallidos desde esta conexión. Espere 15 minutos.');
}
function registrarFalloIp(req) {
  const ip = req.ip || 'desconocida', t = Date.now(), v = intentosIp.get(ip);
  if (!v || t - v.desde > VENTANA) intentosIp.set(ip, { n: 1, desde: t }); else v.n++;
}

// Perfiles para las tarjetas de la pantalla de acceso, en el orden del prototipo.
// Solo en modo demostración: en producción no se publica la lista de usuarios (sería entregar sus correos).
auth.get('/perfiles', async (_req, res) => {
  if (!config.modoDemo) return res.json({ modoDemo: false, perfiles: [] });
  const r = await q(`SELECT u.* FROM seguridad.usuarios u
     WHERE u.activo AND u.mostrar_en_acceso ORDER BY u.orden_acceso, u.creado_en`);
  const demo = credencialesDemo();
  res.json({ modoDemo: true, perfiles: r.rows.map(u => ({ ...perfilPublico(u), ...(demo[u.email] ? { pass: demo[u.email] } : {}) })) });
});

auth.post('/ingresar', async (req, res) => {
  limitarIp(req);
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  if (!email || !password) throw invalido('Ingrese correo y contraseña.');
  const u = (await q('SELECT * FROM seguridad.usuarios WHERE email=$1', [email])).rows[0];
  const fallo = new ErrorApi(401, 'credenciales', 'El correo o la contraseña no coinciden.');
  if (!u) { await bcrypt.compare(password, HASH_FALSO); registrarFalloIp(req); throw fallo; }
  if (u.bloqueado_hasta && new Date(u.bloqueado_hasta) > new Date()) {
    const min = Math.max(1, Math.ceil((new Date(u.bloqueado_hasta) - Date.now()) / 60_000));
    throw new ErrorApi(423, 'cuenta_bloqueada', `Demasiados intentos fallidos. Intente de nuevo en ${min} minuto${min === 1 ? '' : 's'}.`);
  }
  if (!(await bcrypt.compare(password, u.hash_contrasena))) {
    registrarFalloIp(req);
    const n = u.intentos_fallidos + 1;
    const bloquear = n >= config.intentosMaximos;
    await q(`UPDATE seguridad.usuarios SET intentos_fallidos=$2::int,
               bloqueado_hasta = CASE WHEN $3::boolean THEN now() + make_interval(mins => $4::int) ELSE NULL END WHERE id=$1`,
      [u.id, bloquear ? 0 : n, bloquear, config.minutosBloqueo]);
    await auditar(null, { usuario: email, accion: 'ingreso_fallido', entidad: 'usuarios', entidadId: u.id, ip: req.ip });
    throw fallo;
  }
  // Se informa después de validar la contraseña: así no se revela qué correos existen.
  if (!u.activo) throw new ErrorApi(423, 'cuenta_inactiva', 'La cuenta está desactivada. Contacte al administrador.');
  // App móvil (dispositivo: 'movil'): solo propietarios; su sesión dura más (JWT_EXPIRES_MOVIL) y se revoca igual.
  const movil = req.body?.dispositivo === 'movil';
  if (movil && u.rol !== 'prop') throw new ErrorApi(403, 'solo_propietarios', 'La app móvil es para propietarios. Ingrese desde la plataforma web.');
  const jti = crypto.randomUUID();
  const token = jwt.sign({ sub: u.id, rol: u.rol, jti }, config.jwt.secreto, { expiresIn: movil ? config.jwt.duracionMovil : config.jwt.duracion });
  const { exp } = jwt.decode(token);
  await q('INSERT INTO seguridad.sesiones(jti, usuario_id, expira_en, ip, agente) VALUES ($1,$2,to_timestamp($3),$4,$5)', [jti, u.id, exp, req.ip, req.get('user-agent') || null]);
  await q('UPDATE seguridad.usuarios SET intentos_fallidos=0, bloqueado_hasta=NULL, ultimo_ingreso=now() WHERE id=$1', [u.id]);
  await auditar(null, { usuario: email, accion: 'ingresar', entidad: 'usuarios', entidadId: u.id, despues: movil ? { dispositivo: 'movil' } : null, ip: req.ip });
  res.json({ token, usuario: perfilPublico(u), permisos: await resumenPermisos(u.rol) });
});

auth.get('/yo', requiereSesion, async (req, res) => {
  res.json({ usuario: perfilPublico(req.usuario), proyecto_id: req.usuario.proyecto_id, unidad_id: req.usuario.unidad_id, permisos: await resumenPermisos(req.usuario.rol) });
});

auth.post('/salir', requiereSesion, async (req, res) => {
  await q('UPDATE seguridad.sesiones SET revocada_en=now() WHERE jti=$1', [req.usuario.jti]);
  await auditar(null, { usuario: req.usuario.email, accion: 'salir', entidad: 'usuarios', entidadId: req.usuario.id, ip: req.ip });
  res.status(204).end();
});

auth.post('/cambiar-contrasena', requiereSesion, async (req, res) => {
  const { actual, nueva } = req.body || {};
  validarContrasena(nueva);
  if (String(nueva) === String(actual || '')) throw invalido('La nueva contraseña debe ser distinta de la actual.');
  const u = (await q('SELECT hash_contrasena FROM seguridad.usuarios WHERE id=$1', [req.usuario.id])).rows[0];
  // 400 (no 401): un 401 haría que la interfaz cerrara la sesión
  if (!(await bcrypt.compare(String(actual || ''), u.hash_contrasena))) throw new ErrorApi(400, 'credenciales', 'La contraseña actual no coincide.');
  await q('UPDATE seguridad.usuarios SET hash_contrasena=$2 WHERE id=$1', [req.usuario.id, await bcrypt.hash(String(nueva), 12)]);
  await q('UPDATE seguridad.sesiones SET revocada_en=now() WHERE usuario_id=$1 AND jti<>$2 AND revocada_en IS NULL', [req.usuario.id, req.usuario.jti]);
  await auditar(null, { usuario: req.usuario.email, accion: 'cambiar_contrasena', entidad: 'usuarios', entidadId: req.usuario.id, ip: req.ip });
  res.status(204).end();
});
