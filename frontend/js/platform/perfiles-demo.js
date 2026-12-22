/* Perfiles de demostración del prototipo, usados SOLO en modo estático (sin backend).
 * En modo API los perfiles vienen de la tabla seguridad.usuarios y las contraseñas se validan
 * en el servidor. Mantener esta lista igual a database/semillas/datos/usuarios-demo.json. */
window.ATLAS_PERFILES_DEMO = [
  {email:'admin@atlasocoro.com',pass:'Atlas2026',nombre:'Álvaro Chirino',cargo:'Administrador general',rol:'admin',ini:'AC',color:'#002E6D'},
  {email:'operaciones@atlasocoro.com',pass:'Obra2026',nombre:'Coordinación de Obra',cargo:'Administrador operativo',rol:'operativo',ini:'AO',color:'#3C6799'},
  {email:'tecnico@arqplan.com',pass:'Urbano2026',nombre:'Consultoría técnica ARQPLAN',cargo:'Consultor técnico · análisis urbano',rol:'tecnico',ini:'CT',color:'#9C6A12'},
  {email:'inversion@atlasocoro.com',pass:'Banca2026',nombre:'Comité de inversión',cargo:'Inversor · banco',rol:'inversor',ini:'IB',color:'#007900'},
  {email:'m.delgado@correo.com',pass:'Casa2026',nombre:'María Delgado',cargo:'Propietaria',rol:'prop',ini:'MD',color:'#00837F'}];
