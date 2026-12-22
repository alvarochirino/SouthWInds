/* =====================================================================
 * Arranque de la plataforma
 * 1. Detecta el modo (API o estático).
 * 2. Carga los conjuntos de datos (Southwinds, POA 2027, plano georreferenciado) y los publica
 *    como <script type="application/json"> con los mismos id que usaba el prototipo.
 * 3. Carga los perfiles de acceso.
 * 4. Carga los módulos de la aplicación en orden (o el paquete dist/app.js).
 * ===================================================================== */
(async function(){
  const C = window.ATLAS_CONFIG, API = window.ATLAS_API;
  let modo = C.MODO;
  if (modo === 'auto') modo = (await API.disponible()) ? 'api' : 'estatico';
  window.ATLAS_RUNTIME_MODO = modo;
  document.documentElement.dataset.modo = modo;

  const json = async url => { const r = await fetch(url); if (!r.ok) throw new Error(url + ' → ' + r.status); return r.json(); };
  const conjuntos = ['sw', 'poa', 'geo'];
  const datos = await Promise.all(conjuntos.map(k =>
    (modo === 'api' ? API.get('/datos/' + k).then(r => r.data) : Promise.reject())
      .catch(() => json('data/' + k + '-data.json'))));
  conjuntos.forEach((k, i) => {
    const s = document.createElement('script'); s.type = 'application/json'; s.id = k + '-data';
    s.textContent = JSON.stringify(datos[i]); document.body.appendChild(s);
  });

  if (modo === 'api') {
    try { window.ATLAS_PERFILES = (await API.get('/auth/perfiles')).perfiles; } catch (_) { window.ATLAS_PERFILES = []; }
    // Sesión guardada: conocer los permisos antes de que los módulos abran la base
    if (API.token) { try { API.permisos = (await API.get('/auth/yo')).permisos; } catch (_) {} }
  } else window.ATLAS_PERFILES = window.ATLAS_PERFILES_DEMO;

  const cargar = src => new Promise((ok, mal) => { const s = document.createElement('script'); s.src = src; s.async = false; s.onload = ok; s.onerror = () => mal(new Error('No se pudo cargar ' + src)); document.body.appendChild(s); });
  try {
    if (C.CARGA === 'paquete') await cargar('dist/app.js');
    else { const orden = await json('js/app/orden-de-carga.json'); await Promise.all(orden.map(f => cargar('js/app/' + f))); }
  } catch (e) {
    document.body.insertAdjacentHTML('beforeend', '<div class="alert bad" style="position:fixed;left:16px;right:16px;bottom:16px;z-index:999">' + e.message + '</div>');
    throw e;
  }
})();
