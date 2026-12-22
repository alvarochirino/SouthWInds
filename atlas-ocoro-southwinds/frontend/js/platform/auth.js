/* Capa de autenticación que usa core/06-acceso-y-roles.js.
 *   ATLAS_AUTH.perfiles()          → lista de perfiles para las tarjetas del login
 *   ATLAS_AUTH.ingresar(email,pw)  → perfil del usuario o null si las credenciales no coinciden
 *   ATLAS_AUTH.restaurar()         → perfil si hay una sesión vigente
 *   ATLAS_AUTH.alIngresar(u)       → se ejecuta al entrar: reactiva permisos de archivos y la base
 *   ATLAS_AUTH.salir()             → cierra la sesión
 * El perfil conserva la forma del prototipo: {email,nombre,cargo,rol,ini,color}. */
(function(){
  const API = window.ATLAS_API;
  const estatico = () => window.ATLAS_RUNTIME_MODO === 'estatico';
  let actual = null;
  const limpio = u => u && ({ email: u.email, nombre: u.nombre, cargo: u.cargo, rol: u.rol, ini: u.ini, color: u.color, pass: u.pass });

  window.ATLAS_AUTH = {
    perfiles(){ return (window.ATLAS_PERFILES || []).map(limpio); },
    async ingresar(email, pass){
      if (estatico()) {
        const u = (window.ATLAS_PERFILES_DEMO || []).find(x => x.email === email && x.pass === pass);
        if (u) { actual = limpio(u); try { sessionStorage.setItem('atlas-estatico-u', u.email); } catch (_) {} }
        return u ? actual : null;
      }
      try {
        const r = await API.post('/auth/ingresar', { email, password: pass }, { noLogout: true });
        API.setToken(r.token, r.permisos); actual = r.usuario; return actual;
      } catch (e) {
        if (e.status === 401) return null;            // credenciales incorrectas: mensaje del prototipo
        if (e.status === 423 || e.status === 429) throw new Error(e.message); // cuenta bloqueada o inactiva, o demasiados intentos
        throw new Error('No se pudo conectar con el servidor. Intente de nuevo.');
      }
    },
    async restaurar(){
      if (estatico()) {
        let em = null; try { em = sessionStorage.getItem('atlas-estatico-u'); } catch (_) {}
        const u = (window.ATLAS_PERFILES_DEMO || []).find(x => x.email === em);
        actual = u ? limpio(u) : null; return actual;
      }
      if (!API.token) return null;
      try { const r = await API.get('/auth/yo'); API.permisos = r.permisos; actual = r.usuario; return actual; } catch (_) { API.setToken(null); return null; }
    },
    alIngresar(u){
      // El prototipo pedía los permisos de archivos antes del login; aquí se vuelven a pedir con el rol real.
      window.claude.use('assets').then(a => { try { ASSETS = a; } catch (_) {} }).catch(() => {});
      document.dispatchEvent(new CustomEvent('atlas:sesion', { detail: u }));
    },
    salir(){
      actual = null;
      try { sessionStorage.removeItem('atlas-estatico-u'); } catch (_) {}
      if (!estatico()) { API.post('/auth/salir', {}).catch(() => {}); API.setToken(null); }
      try { ASSETS = null; } catch (_) {}
    },
    get usuario(){ return actual; }
  };
})();
