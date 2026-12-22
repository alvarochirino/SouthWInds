// =====================================================================
// Administración de usuarios — /api/usuarios
//   Capacidad «usuarios»  → listar, crear, editar, activar/desactivar, restablecer contraseña, cerrar sesiones
//   Capacidad «auditoria» → GET /api/usuarios/auditoria
// Reglas de protección:
//   · Siempre debe quedar al menos un Administrador general activo.
//   · Nadie puede desactivarse, quitarse el rol ni cerrarse las sesiones a sí mismo desde aquí.
//   · Un propietario debe tener desarrollo y unidad existentes.
// =====================================================================
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { q } from '../db/pool.js';
import { requiereSesion, perfilPublico } from '../middleware/autenticacion.js';
import { tieneCapacidad, invalidarPermisos, rolExiste, matrizPermisos } from '../servicios/permisos.js';
import { auditar } from '../servicios/auditoria.js';
import { validarContrasena } from './auth.js';
import { prohibido, invalido, noEncontrado, conflicto } from '../servicios/errores.js';

export const usuarios = Router();
usuarios.use(requiereSesion);

const exigir = capacidad => async (req, _res, next) => {
  if (!(await tieneCapacidad(req.usuario.rol, capacidad))) throw prohibido();
  next();
};

const CAMPOS = 'id, email, nombre, cargo, rol, iniciales, color, proyecto_id, unidad_id, activo, mostrar_en_acceso, orden_acceso, ultimo_ingreso, creado_en, actualizado_en, bloqueado_hasta';
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const COLOR = /^#[0-9A-Fa-f]{6}$/;
const iniciales = nombre => String(nombre).trim().split(/\s+/).map(w => w[0] || '').join('').slice(0, 2).toUpperCase() || 'U';

async function validar(b, actual) {
  const final = { ...actual, ...b };
  if ('email' in b && !EMAIL.test(String(b.email || '').trim())) throw invalido('Correo electrónico no válido.');
  if ('nombre' in b && !String(b.nombre || '').trim()) throw invalido('Falta el nombre.');
  if ('nombre' in b && String(b.nombre).length > 120) throw invalido('El nombre es demasiado largo.');
  if ('cargo' in b && !String(b.cargo || '').trim()) throw invalido('Falta el cargo.');
  if ('rol' in b && !(await rolExiste(b.rol))) throw invalido('Rol desconocido: ' + b.rol);
  if ('color' in b && b.color && !COLOR.test(b.color)) throw invalido('El color debe tener la forma #RRGGBB.');
  if ('ini' in b && b.ini && !/^[A-Za-zÁÉÍÓÚÑ]{1,3}$/.test(b.ini)) throw invalido('Las iniciales deben ser 1 a 3 letras.');
  if (final.rol === 'prop') {
    if (!final.proyecto_id || !final.unidad_id) throw invalido('Un propietario necesita desarrollo y unidad.');
    const u = await q('SELECT estado FROM comercial.unidades WHERE proyecto_id=$1 AND id=$2', [final.proyecto_id, final.unidad_id]);
    if (!u.rowCount) throw invalido(`La unidad ${final.unidad_id} no existe en el desarrollo ${final.proyecto_id}.`);
    // Solo se da acceso a quien compró o reservó: primero se registra la venta en Comercialización
    const cambiaUnidad = !actual.unidad_id || actual.unidad_id !== final.unidad_id || actual.proyecto_id !== final.proyecto_id;
    if (cambiaUnidad && u.rows[0].estado === 'disponible') throw invalido(`La unidad ${final.unidad_id} está disponible: registre primero su reserva o venta en Comercialización.`);
  }
}

async function adminsActivos(excepto) {
  return (await q("SELECT count(*)::int n FROM seguridad.usuarios WHERE rol='admin' AND activo AND id<>$1", [excepto])).rows[0].n;
}

// ---------- Consulta ----------
usuarios.get('/', exigir('usuarios'), async (_req, res) => {
  res.json({ usuarios: (await q(`SELECT ${CAMPOS} FROM seguridad.usuarios ORDER BY activo DESC, orden_acceso, creado_en`)).rows });
});

usuarios.get('/roles', exigir('usuarios'), async (_req, res) => {
  res.json({ roles: (await q(`SELECT * FROM seguridad.roles ORDER BY array_position(ARRAY['admin','operativo','tecnico','inversor','prop'], codigo), codigo`)).rows });
});

// Matriz completa de permisos (módulos, colecciones, capacidades) para la pantalla «Usuarios y permisos»
usuarios.get('/permisos', exigir('usuarios'), async (_req, res) => {
  res.json(await matrizPermisos());
});

// Unidades disponibles para asignar a un propietario
usuarios.get('/unidades', exigir('usuarios'), async (_req, res) => {
  const r = await q('SELECT proyecto_id, id, tipo, estado FROM comercial.unidades ORDER BY proyecto_id, id');
  res.json({ proyectos: (await q('SELECT id, nombre FROM comercial.proyectos ORDER BY id')).rows, unidades: r.rows });
});

usuarios.get('/auditoria', exigir('auditoria'), async (req, res) => {
  const lim = Math.min(500, Math.max(1, Number(req.query.limite) || 100));
  res.json({ eventos: (await q('SELECT id, ocurrido_en, usuario_email, accion, entidad, entidad_id, ip FROM seguridad.auditoria ORDER BY ocurrido_en DESC LIMIT $1', [lim])).rows });
});

// ---------- Alta ----------
usuarios.post('/', exigir('usuarios'), async (req, res) => {
  const b = req.body || {};
  for (const k of ['email', 'password', 'nombre', 'cargo', 'rol']) if (!b[k]) throw invalido(`Falta «${k}».`);
  validarContrasena(b.password);
  await validar(b, {});
  const r = (await q(`INSERT INTO seguridad.usuarios(email, hash_contrasena, nombre, cargo, rol, iniciales, color, proyecto_id, unidad_id, mostrar_en_acceso)
    VALUES (lower(trim($1)),$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING ${CAMPOS}`,
    [b.email, await bcrypt.hash(String(b.password), 12), String(b.nombre).trim(), String(b.cargo).trim(), b.rol, (b.ini || iniciales(b.nombre)).toUpperCase(),
      b.color || '#002E6D', b.rol === 'prop' ? b.proyecto_id : null, b.rol === 'prop' ? b.unidad_id : null, !!b.mostrar_en_acceso])).rows[0];
  await auditar(null, { usuario: req.usuario.email, accion: 'crear', entidad: 'usuarios', entidadId: r.id, despues: perfilPublico(r), ip: req.ip });
  res.status(201).json(r);
});

// ---------- Edición ----------
usuarios.patch('/:id', exigir('usuarios'), async (req, res) => {
  const b = req.body || {};
  if (!/^[0-9a-f-]{36}$/i.test(req.params.id)) throw noEncontrado();
  const actual = (await q(`SELECT ${CAMPOS} FROM seguridad.usuarios WHERE id=$1`, [req.params.id])).rows[0];
  if (!actual) throw noEncontrado('El usuario no existe.');
  const propio = actual.id === req.usuario.id;
  if (propio && b.activo === false) throw conflicto('No puede desactivar su propia cuenta.');
  if (propio && 'rol' in b && b.rol !== actual.rol) throw conflicto('No puede cambiar su propio rol.');
  const dejaDeSerAdmin = actual.rol === 'admin' && actual.activo && (b.activo === false || ('rol' in b && b.rol !== 'admin'));
  if (dejaDeSerAdmin && (await adminsActivos(actual.id)) === 0) throw conflicto('Debe quedar al menos un Administrador general activo.');
  await validar(b, actual);

  const sets = []; const vals = [actual.id];
  const mapa = { email: 'email', nombre: 'nombre', cargo: 'cargo', rol: 'rol', ini: 'iniciales', color: 'color', activo: 'activo',
    proyecto_id: 'proyecto_id', unidad_id: 'unidad_id', mostrar_en_acceso: 'mostrar_en_acceso', orden_acceso: 'orden_acceso' };
  for (const [k, c] of Object.entries(mapa)) if (k in b) {
    let v = b[k];
    if (k === 'email') v = String(v).trim().toLowerCase();
    if (k === 'ini') v = String(v).toUpperCase();
    if (k === 'activo' || k === 'mostrar_en_acceso') v = !!v;
    if (k === 'orden_acceso') v = Number(v) || 100;
    vals.push(v); sets.push(`${c}=$${vals.length}`);
  }
  // Al dejar de ser propietario se limpian desarrollo y unidad
  if ('rol' in b && b.rol !== 'prop') { sets.push('proyecto_id=NULL', 'unidad_id=NULL'); }
  if (b.password) { validarContrasena(b.password); vals.push(await bcrypt.hash(String(b.password), 12)); sets.push(`hash_contrasena=$${vals.length}`, 'intentos_fallidos=0', 'bloqueado_hasta=NULL'); }
  if (b.desbloquear) sets.push('intentos_fallidos=0', 'bloqueado_hasta=NULL');
  if (!sets.length) throw invalido('Nada que actualizar.');
  const r = (await q(`UPDATE seguridad.usuarios SET ${[...new Set(sets)].join(', ')} WHERE id=$1 RETURNING ${CAMPOS}`, vals)).rows[0];
  // Cambios sensibles: cerrar todas las sesiones del usuario (salvo si se edita a sí mismo)
  if (!propio && (b.password || b.activo === false || ('rol' in b && b.rol !== actual.rol) || 'email' in b))
    await q('UPDATE seguridad.sesiones SET revocada_en=now() WHERE usuario_id=$1 AND revocada_en IS NULL', [r.id]);
  invalidarPermisos();
  const { password, ...resto } = b;
  await auditar(null, { usuario: req.usuario.email, accion: 'actualizar', entidad: 'usuarios', entidadId: r.id,
    antes: perfilPublico(actual), despues: { ...resto, ...(password ? { password: '***' } : {}) }, ip: req.ip });
  res.json(r);
});

// Cerrar todas las sesiones abiertas de un usuario
usuarios.post('/:id/cerrar-sesiones', exigir('usuarios'), async (req, res) => {
  if (!/^[0-9a-f-]{36}$/i.test(req.params.id)) throw noEncontrado();
  if (req.params.id === req.usuario.id) throw conflicto('Para cerrar su propia sesión use «Salir».');
  const r = await q('UPDATE seguridad.sesiones SET revocada_en=now() WHERE usuario_id=$1 AND revocada_en IS NULL', [req.params.id]);
  await auditar(null, { usuario: req.usuario.email, accion: 'cerrar_sesiones', entidad: 'usuarios', entidadId: req.params.id, despues: { sesiones: r.rowCount }, ip: req.ip });
  res.json({ cerradas: r.rowCount });
});
