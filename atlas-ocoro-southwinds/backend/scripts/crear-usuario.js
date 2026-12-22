// Crea o actualiza un usuario desde la terminal.
//   npm run usuario:crear -- --email ana@empresa.com --nombre "Ana Pérez" --cargo "Analista" --rol operativo --password "********"
//   Para propietarios agregue: --proyecto sart --unidad M3-13
//   Roles: admin, operativo, tecnico, inversor, prop
import bcrypt from 'bcryptjs';
import { pool } from '../src/db/pool.js';

const a = Object.fromEntries(process.argv.slice(2).join(' ').split(/\s--/).map(s => s.replace(/^--/, '')).filter(Boolean)
  .map(s => { const i = s.indexOf(' '); return i < 0 ? [s, ''] : [s.slice(0, i), s.slice(i + 1).replace(/^"|"$/g, '')]; }));
const salir = m => { console.error('✖ ' + m); process.exit(1); };
for (const k of ['email', 'nombre', 'cargo', 'rol', 'password']) if (!a[k]) salir('Falta --' + k);
if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(a.email)) salir('Correo electrónico no válido.');
if (a.password.length < 10 || !/[A-Za-z]/.test(a.password) || !/\d/.test(a.password)) salir('La contraseña debe tener al menos 10 caracteres, con letras y números.');
if (a.rol === 'prop' && (!a.proyecto || !a.unidad)) salir('Un propietario necesita --proyecto y --unidad.');
const ini = a.nombre.split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();
try {
  if (!(await pool.query('SELECT 1 FROM seguridad.roles WHERE codigo=$1', [a.rol])).rowCount) salir('Rol desconocido: ' + a.rol + ' (use admin, operativo, tecnico, inversor o prop).');
  await pool.query(`INSERT INTO seguridad.usuarios(email,hash_contrasena,nombre,cargo,rol,iniciales,color,proyecto_id,unidad_id,mostrar_en_acceso)
    VALUES (lower($1),$2,$3,$4,$5,$6,$7,$8,$9,false)
    ON CONFLICT (email) DO UPDATE SET hash_contrasena=EXCLUDED.hash_contrasena, nombre=EXCLUDED.nombre, cargo=EXCLUDED.cargo, rol=EXCLUDED.rol,
      proyecto_id=EXCLUDED.proyecto_id, unidad_id=EXCLUDED.unidad_id, activo=true, intentos_fallidos=0, bloqueado_hasta=NULL`,
    [a.email, await bcrypt.hash(a.password, 12), a.nombre, a.cargo, a.rol, ini, a.color || '#002E6D', a.rol === 'prop' ? a.proyecto : null, a.rol === 'prop' ? a.unidad : null]);
  console.log('✔ usuario listo:', a.email.toLowerCase(), '·', a.rol);
} catch (e) {
  salir(e.code === '23503' ? 'El desarrollo o la unidad no existen.' : e.message);
} finally { await pool.end(); }
