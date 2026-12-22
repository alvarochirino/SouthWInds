/* Cliente HTTP del backend. Guarda el JWT en sessionStorage (la sesión dura lo que la pestaña,
 * igual que en el prototipo) y lo envía en la cabecera Authorization. */
(function(){
  const C = window.ATLAS_CONFIG;
  const KEY = 'atlas-token';
  let token = null;
  try { token = sessionStorage.getItem(KEY); } catch (_) {}
  const listeners = new Set();

  function setToken(t, permisos){
    token = t || null;
    window.ATLAS_API.permisos = t ? (permisos || window.ATLAS_API.permisos) : null;
    try { t ? sessionStorage.setItem(KEY, t) : sessionStorage.removeItem(KEY); } catch (_) {}
    listeners.forEach(fn => { try { fn(token); } catch (_) {} });
  }

  async function req(method, path, body, opts = {}){
    const headers = Object.assign({}, opts.headers || {});
    if (token) headers.Authorization = 'Bearer ' + token;
    let payload = body;
    if (body !== undefined && !(body instanceof FormData) && !(body instanceof Blob)) {
      headers['Content-Type'] = 'application/json';
      payload = JSON.stringify(body);
    }
    const r = await fetch(C.API_BASE + path, { method, headers, body: payload });
    if (r.status === 204) return null;
    const ct = r.headers.get('content-type') || '';
    const data = ct.includes('application/json') ? await r.json() : await r.text();
    if (!r.ok) {
      if (r.status === 401 && token && !opts.noLogout) setToken(null);
      const err = new Error((data && data.mensaje) || ('Error ' + r.status));
      err.code = (data && data.codigo) || (r.status === 403 ? 'not_granted' : r.status === 401 ? 'upstream_auth' : r.status === 413 ? 'too_large' : r.status === 415 ? 'unsupported_type' : 'upstream_error');
      err.status = r.status;
      throw err;
    }
    return data;
  }

  async function disponible(){
    try {
      const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 2500);
      const r = await fetch(C.API_BASE + '/salud', { signal: ctl.signal }); clearTimeout(t);
      return r.ok;
    } catch (_) { return false; }
  }

  window.ATLAS_API = {
    get token(){ return token; }, setToken, permisos: null, onToken(fn){ listeners.add(fn); return () => listeners.delete(fn); },
    get: (p, o) => req('GET', p, undefined, o), post: (p, b, o) => req('POST', p, b, o),
    put: (p, b, o) => req('PUT', p, b, o), patch: (p, b, o) => req('PATCH', p, b, o), del: (p, o) => req('DELETE', p, undefined, o),
    disponible, url: p => C.API_BASE + p
  };
})();
