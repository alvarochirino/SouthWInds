// Verifica el JWT (cabecera Authorization: Bearer … o ?token= para EventSource),
// comprueba que la sesión no esté revocada y carga el usuario en req.usuario.
import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { q } from '../db/pool.js';
import { noAutenticado } from '../servicios/errores.js';

export async function leerUsuario(req) {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : (req.query.token || null);
  if (!token) return null;
  let p;
  try { p = jwt.verify(token, config.jwt.secreto); } catch (_) { throw noAutenticado('La sesión expiró. Ingrese de nuevo.'); }
  const r = await q(`SELECT u.id, u.email, u.nombre, u.cargo, u.rol, u.iniciales, u.color, u.proyecto_id, u.unidad_id, u.activo
      FROM seguridad.sesiones s JOIN seguridad.usuarios u ON u.id = s.usuario_id
     WHERE s.jti = $1 AND s.revocada_en IS NULL AND s.expira_en > now()`, [p.jti]);
  const u = r.rows[0];
  if (!u || !u.activo) throw noAutenticado('La sesión no es válida. Ingrese de nuevo.');
  return { ...u, jti: p.jti };
}

// Adjunta el usuario si hay token (rutas públicas con contenido opcional)
export const sesionOpcional = (req, _res, next) => leerUsuario(req).then(u => { req.usuario = u; next(); }).catch(next);
// Exige sesión
export const requiereSesion = (req, _res, next) => leerUsuario(req).then(u => { if (!u) throw noAutenticado(); req.usuario = u; next(); }).catch(next);

// Forma del perfil que espera la interfaz (igual que el arreglo USERS del prototipo)
export const perfilPublico = u => ({ email: u.email, nombre: u.nombre, cargo: u.cargo, rol: u.rol, ini: u.iniciales, color: u.color });
