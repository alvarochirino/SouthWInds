// =====================================================================
// Permisos por rol — fuente única: tablas seguridad.* (sembradas desde
// database/semillas/datos/roles-y-modulos.json y permisos.json).
// Se guardan en memoria y se recargan cada minuto (o al invalidarlos).
//
// Tres niveles:
//   1. Módulos   (seguridad.rol_modulos)       → qué pantallas ve el rol y si son L (lectura) o E (edición)
//   2. Colecciones (seguridad.permisos_coleccion) → lectura / escritura de los datos de /api/db
//   3. Capacidades (seguridad.capacidades_rol)  → archivos, usuarios, conjuntos_datos, auditoria
// =====================================================================
import { q } from '../db/pool.js';

// Colecciones que la interfaz usa a través de claude.use('db') → tabla en el esquema «operacion».
export const COLECCIONES = ['imagenes', 'modulos', 'evidencias', 'poa_partidas', 'poa_mov', 'poa_indicadores', 'poa_hitos', 'poa_riesgos', 'poa_permisos'];
// Colecciones legibles sin sesión (fondo de la pantalla de acceso)
export const PUBLICAS = new Set(['imagenes']);
export const CAPACIDADES = ['archivos', 'usuarios', 'conjuntos_datos', 'auditoria'];

let cache = null, cargado = 0;
async function cargar() {
  if (cache && Date.now() - cargado < 60_000) return cache;
  const [col, cap, mods, roles] = await Promise.all([
    q('SELECT coleccion, rol, lectura, escritura FROM seguridad.permisos_coleccion'),
    q('SELECT rol, capacidad FROM seguridad.capacidades_rol'),
    q('SELECT rol, modulo, grupo_menu, etiqueta, orden, acceso FROM seguridad.rol_modulos ORDER BY rol, orden'),
    q(`SELECT * FROM seguridad.roles ORDER BY array_position(ARRAY['admin','operativo','tecnico','inversor','prop'], codigo), codigo`)
  ]);
  const c = { col: {}, cap: {}, mods: {}, menu: {}, roles: {} };
  for (const r of col.rows) (c.col[r.rol] ||= {})[r.coleccion] = { lectura: r.lectura, escritura: r.escritura };
  for (const r of cap.rows) (c.cap[r.rol] ||= new Set()).add(r.capacidad);
  for (const r of mods.rows) {
    (c.mods[r.rol] ||= {})[r.modulo] = r.acceso;
    (c.menu[r.rol] ||= []).push({ modulo: r.modulo, grupo: r.grupo_menu, etiqueta: r.etiqueta, orden: r.orden, acceso: r.acceso });
  }
  for (const r of roles.rows) c.roles[r.codigo] = r;
  cache = c; cargado = Date.now(); return c;
}
export const invalidarPermisos = () => { cache = null; };

export async function rolExiste(rol) { return !!(await cargar()).roles[rol]; }
export async function listaRoles() { return Object.values((await cargar()).roles); }

export async function puedeLeer(rol, coleccion) {
  if (PUBLICAS.has(coleccion)) return true;
  if (!rol) return false;
  return !!(await cargar()).col[rol]?.[coleccion]?.lectura;
}
export async function puedeEscribir(rol, coleccion) {
  if (!rol) return false;
  return !!(await cargar()).col[rol]?.[coleccion]?.escritura;
}
export async function tieneCapacidad(rol, capacidad) {
  return !!(await cargar()).cap[rol]?.has(capacidad);
}
// ¿El rol ve alguno de estos módulos? (acceso 'L' o 'E')
export async function veAlgunModulo(rol, modulos) {
  const m = (await cargar()).mods[rol] || {};
  return modulos.some(k => m[k]);
}

// 'E' (edición), 'L' (solo lectura) o null (sin acceso)
export async function accesoModulo(rol, modulo) {
  return ((await cargar()).mods[rol] || {})[modulo] || null;
}

export async function resumenPermisos(rol) {
  const c = await cargar();
  const r = c.roles[rol];
  return {
    rol: r ? { codigo: r.codigo, nombre: r.nombre, insignia: r.insignia, clase_css: r.clase_css, descripcion: r.descripcion,
      elige_proyecto: r.elige_proyecto, solo_lectura_total: r.solo_lectura_total } : null,
    archivos: !!c.cap[rol]?.has('archivos'),
    usuarios: !!c.cap[rol]?.has('usuarios'),
    conjuntos_datos: !!c.cap[rol]?.has('conjuntos_datos'),
    auditoria: !!c.cap[rol]?.has('auditoria'),
    colecciones: c.col[rol] || {},
    modulos: c.mods[rol] || {},
    menu: c.menu[rol] || []          // menú lateral en orden: [{modulo, grupo, etiqueta, orden, acceso}]
  };
}

// Matriz completa para la pantalla «Usuarios y permisos»
export async function matrizPermisos() {
  const c = await cargar();
  return {
    roles: Object.values(c.roles),
    modulos: c.mods,
    menu: c.menu,
    colecciones: c.col,
    capacidades: Object.fromEntries(Object.entries(c.cap).map(([r, s]) => [r, [...s]]))
  };
}
