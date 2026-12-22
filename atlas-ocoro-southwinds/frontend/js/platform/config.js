/* =====================================================================
 * Configuración del frontend Atlas Ocoro · Southwinds
 * ---------------------------------------------------------------------
 * MODO
 *   'auto'     → intenta el backend (API_BASE/salud); si no responde, usa el modo estático.
 *   'api'      → exige backend: login con JWT, base PostgreSQL, archivos y tiempo real.
 *   'estatico' → sin servidor: perfiles de demostración en el navegador y base en memoria
 *                (útil para retocar interfaces con «Live Server» de VS Code).
 * ===================================================================== */
window.ATLAS_CONFIG = Object.assign({
  MODO: 'auto',
  API_BASE: '/api',
  // Carga de la aplicación: 'modulos' (un archivo por módulo, para desarrollo)
  // o 'paquete' (dist/app.js generado por `npm run build`, para producción).
  CARGA: 'modulos'
}, window.ATLAS_CONFIG || {});
