/* =====================================================================
 * Adaptador de ejecución: reemplaza el entorno de artifacts de claude.ai.
 * ---------------------------------------------------------------------
 * El código de la aplicación (js/app/**) usa exactamente la misma interfaz que el prototipo:
 *   await claude.use('db')        → base compartida (colecciones de documentos)
 *   await claude.use('assets')    → almacén de archivos (fotos, documentos, evidencias)
 *   await claude.use('downloads') → descarga de archivos generados (CSV, JSON, HTML)
 * Este archivo la implementa contra el backend (modo 'api') o en memoria (modo 'estatico'),
 * así la lógica de negocio no cambia.
 * ===================================================================== */
(function(){
  const API = window.ATLAS_API;
  const modo = () => window.ATLAS_RUNTIME_MODO;
  const PUBLICAS = new Set(['imagenes']);        // legibles antes del login (fondo de la pantalla de acceso)
  const err = (code, message) => Object.assign(new Error(message || code), { code });
  // Colecciones que el rol puede leer (lo informa /api/auth/yo). Evita pedir lo que el servidor rechazaría.
  const legible = c => PUBLICAS.has(c) || !API.permisos || !!(API.permisos.colecciones && API.permisos.colecciones[c] && API.permisos.colecciones[c].lectura);
  const snap = docs => ({ docs: docs.map(d => ({ id: d.id, data: () => d.data, version: d.version, updatedAt: d.updatedAt })), size: docs.length, empty: !docs.length });

  /* ---------- Espera de sesión: las lecturas privadas se difieren hasta el login ---------- */
  const esperando = [];
  const haySesion = () => !!API.token;
  const trasSesion = () => haySesion() ? Promise.resolve() : new Promise(res => esperando.push(res));
  API.onToken(t => { if (t) esperando.splice(0).forEach(r => r()); });

  /* ======================= Base en modo API ======================= */
  function dbApi(){
    // Un solo flujo de eventos para todas las colecciones: los navegadores limitan a 6 las
    // conexiones HTTP/1.1 por servidor, así que un EventSource por colección bloquearía la API.
    const subs = new Set(); let es = null, pendiente = null;
    const recargar = sub => API.get('/db/' + sub.col).then(r => sub.cb(snap(r.docs))).catch(e => sub.onErr && sub.onErr(err(e.code, e.message)));
    const activas = () => [...subs].filter(s => (haySesion() || PUBLICAS.has(s.col)) && legible(s.col));
    function reconectar(){
      clearTimeout(pendiente);
      pendiente = setTimeout(() => {
        if (es) { es.close(); es = null; }
        const cols = [...new Set(activas().map(s => s.col))];
        if (!cols.length) return;
        const t = API.token ? '&token=' + encodeURIComponent(API.token) : '';
        es = new EventSource(API.url('/db/_stream?cols=' + cols.join(',') + t));
        es.addEventListener('cambio', ev => { let c = null; try { c = JSON.parse(ev.data).coleccion; } catch (_) {}
          subs.forEach(s => { if (s.col === c) recargar(s); }); });
      }, 30);
    }
    API.onToken(() => { activas().forEach(recargar); reconectar(); });

    const col = name => ({
      onSnapshot(cb, onErr){
        const sub = { col: name, cb, onErr };
        subs.add(sub);
        if ((haySesion() || PUBLICAS.has(name)) && legible(name)) { recargar(sub); reconectar(); }
        return () => { subs.delete(sub); reconectar(); };
      },
      doc: id => ({
        async get(){
          if (!PUBLICAS.has(name)) await trasSesion();
          if (!legible(name)) return { id, exists: false, data: () => undefined };
          try { const r = await API.get('/db/' + name + '/' + encodeURIComponent(id) + '?opcional=1'); return r.exists === false ? { id, exists: false, data: () => undefined } : { id, exists: true, data: () => r.data }; }
          catch (e) { if (e.status === 404) return { id, exists: false, data: () => undefined }; throw err(e.code, e.message); }
        },
        async set(data){ try { await API.put('/db/' + name + '/' + encodeURIComponent(id), data); } catch (e) { throw err(e.code, e.message); } },
        async update(data){ try { await API.patch('/db/' + name + '/' + encodeURIComponent(id), data); } catch (e) { throw err(e.code, e.message); } },
        async delete(){ try { await API.del('/db/' + name + '/' + encodeURIComponent(id)); } catch (e) { throw err(e.code, e.message); } }
      })
    });
    return { collection: col };
  }

  /* ======================= Base en memoria (modo estático) ======================= */
  function dbMemoria(){
    const store = {}; const subs = {};
    const docs = c => Object.entries(store[c] || {}).map(([id, data]) => ({ id, data }));
    const emit = c => (subs[c] || []).forEach(cb => cb(snap(docs(c))));
    return { collection: c => ({
      onSnapshot(cb){ (subs[c] = subs[c] || []).push(cb); setTimeout(() => cb(snap(docs(c)))); return () => { subs[c] = subs[c].filter(x => x !== cb); }; },
      doc: id => ({
        async get(){ const d = (store[c] || {})[id]; return { id, exists: !!d, data: () => d }; },
        async set(data){ (store[c] = store[c] || {})[id] = JSON.parse(JSON.stringify(data)); emit(c); },
        async update(data){ const cur = (store[c] || {})[id]; if (!cur) throw err('not_found', 'El documento no existe'); Object.assign(cur, JSON.parse(JSON.stringify(data))); emit(c); },
        async delete(){ if (store[c]) delete store[c][id]; emit(c); }
      })
    }) };
  }

  /* ======================= Archivos ======================= */
  function assetsApi(){
    return {
      async upload(blob, options = {}){
        const fd = new FormData();
        fd.append('archivo', blob, blob.name || 'archivo');
        if (options.type) fd.append('tipo', options.type);
        try { return await API.post('/archivos', fd); } catch (e) { throw err(e.code, e.message); }
      },
      async list(){ try { return await API.get('/archivos'); } catch (e) { throw err(e.code, e.message); } },
      async delete(ref){ const id = String(ref).split('/').pop(); try { return await API.del('/archivos/' + id); } catch (e) { throw err(e.code, e.message); } }
    };
  }

  /* ======================= Descargas ======================= */
  const downloads = {
    async save({ filename, data, type }){
      const blob = data instanceof Blob ? data : new Blob([data], { type: type || (filename.endsWith('.csv') ? 'text/csv' : filename.endsWith('.json') ? 'application/json' : filename.endsWith('.html') ? 'text/html' : 'text/plain') + ';charset=utf-8' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename;
      document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
      return { saved: true };
    }
  };

  let DB = null;
  window.claude = {
    async use(nombre){
      if (nombre === 'db') return DB || (DB = modo() === 'api' ? dbApi() : dbMemoria());
      if (nombre === 'downloads') return downloads;
      if (nombre === 'assets') {
        // Igual que en claude.ai: solo quien puede escribir recibe el almacén; los demás reciben null.
        if (modo() !== 'api') return null;
        if (!haySesion()) return null;
        try { const p = await API.get('/auth/yo'); return p.permisos && p.permisos.archivos ? assetsApi() : null; } catch (_) { return null; }
      }
      throw err('capability_removed', 'Capacidad no disponible: ' + nombre);
    }
  };
})();
