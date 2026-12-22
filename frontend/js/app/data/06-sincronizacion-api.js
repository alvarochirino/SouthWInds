// ======================= Datos comerciales desde la API =======================
// seed() (05-datos-demo-comercial.js) arma en memoria el desarrollo activo, igual que el prototipo.
// En modo API, este archivo reemplaza esas cifras por las de PostgreSQL (/api/comercial), que es la
// fuente de verdad: Mi propiedad y Contabilidad muestran lo que valida la administración y lo que
// declara el propietario desde la app de residentes. En modo estático no hace nada.
//
//   sincronizarComercial({forzar})  → trae unidades, cargos y reservas; devuelve true si algo cambió
//   refrescarComercial()            → lo mismo con un mínimo de 10 s entre consultas; vuelve a dibujar la vista
//   D.cuentaApi                     → estado de cuenta del propietario (/residente/cuenta): cuotas y cargos «En revisión»
//   D.revision                      → para Contabilidad: cargos y unidades con pagos declarados en revisión
//   D.avisosApi                     → avisos de la administración para el propietario (/residente/avisos)
//   conectarEventos()               → tiempo real (/api/eventos/_stream): lo que pasa en la app y en otras sesiones
//                                     llega como aviso, actualiza el contador de «App de residentes» y redibuja la vista
const modoApi=()=>window.ATLAS_RUNTIME_MODO==='api'&&!!(window.ATLAS_API&&ATLAS_API.token);
const SYNC={ultima:0,enCurso:null,yo:null,firma:''};
const unidadDeApi=x=>({owner:x.propietario||null,estado:x.estado,modo:x.modo_pago||null,pag:Number(x.cuotas_pagadas)||0,pool:!!x.en_pool_alquiler,
  adr:x.tarifa_noche==null?undefined:Number(x.tarifa_noche),kwh:Number(x.kwh_mes)||0,m3:Number(x.m3_mes)||0,precio:Number(x.precio),sup:Number(x.superficie_m2),
  modelo:x.modelo||null,tipo:x.tipo,esq:!!x.esquina,vendedor:x.vendedor||null});
const cargoDeApi=x=>({id:x.id,unit:x.unidad_id,owner:x.propietario||'',con:x.concepto,monto:Number(x.monto),est:x.estado,medio:x.medio_pago||'—'});
const reservaDeApi=x=>({id:x.id,unit:x.unidad_id,ini:Number(x.dia_inicio),fin:Number(x.dia_fin),canal:x.canal,noches:Number(x.noches),tarifa:Number(x.tarifa),huesped:x.huesped||''});
const leerApi=(ruta,clave)=>ATLAS_API.get(ruta).then(r=>clave?r[clave]:r).catch(e=>{if(e.status===403||e.status===404)return null;throw e});
const tieneModulo=m=>!!(ATLAS_API.permisos&&ATLAS_API.permisos.modulos&&ATLAS_API.permisos.modulos[m]);

async function sincronizarComercial(o={}){
  if(!modoApi()||!S.user)return false;
  if(SYNC.enCurso)return SYNC.enCurso;
  SYNC.enCurso=(async()=>{
    const prop=S.user.rol==='prop';
    // El propietario ve el desarrollo y la unidad que le asignó el administrador (no siempre M3-13 de Paraíso Escondido)
    if(prop&&!SYNC.yo){const y=await ATLAS_API.get('/auth/yo');SYNC.yo={proyecto:y.proyecto_id,unidad:y.unidad_id}}
    let reconstruir=false;
    if(prop&&SYNC.yo.proyecto&&D.p.id!==SYNC.yo.proyecto){const pr=PROYECTOS.find(p=>p.id===SYNC.yo.proyecto);if(pr){seed(pr);reconstruir=true}}
    const p=D.p.id,completo=o.forzar||D._apiBase!==D.units;
    const [us,cs,rs,cta,rev,avs]=await Promise.all([
      leerApi(`/comercial/${p}/unidades`,'unidades'),
      leerApi(`/comercial/${p}/cargos`,'cargos'),
      prop||completo?leerApi(`/comercial/${p}/reservas`,'reservas'):null,
      prop&&tieneModulo('cuenta')?leerApi('/residente/cuenta'):null,
      !prop&&tieneModulo('conta')&&tieneModulo('residentes')?leerApi(`/gestion-residentes/pagos?proyecto=${encodeURIComponent(p)}&estado=${encodeURIComponent('En revisión')}`,'pagos'):null,
      prop&&tieneModulo('portal')?leerApi('/residente/avisos','avisos'):null]);
    if(p!==D.p.id)return false; // cambió el desarrollo mientras se consultaba
    // Unidades: la primera vez se toman completas; después solo las que cambiaron en la base, para no pisar
    // lo que otros módulos de demostración (Comercialización) cambian en memoria.
    if(us){const prev=completo?{}:(D._apiUnidades||{}),nuevo={};
      us.forEach(x=>{const j=JSON.stringify(x);nuevo[x.id]=j;if(prev[x.id]===j)return;const u=D.units.find(z=>z.id===x.id);if(u)Object.assign(u,unidadDeApi(x))});
      D._apiUnidades=Object.assign(completo?{}:(D._apiUnidades||{}),nuevo)}
    if(prop&&SYNC.yo.unidad)D.ownerUnit=SYNC.yo.unidad;
    // Cargos: la base manda. El propietario recibe solo los suyos.
    if(cs){const m=cs.map(cargoDeApi);D.cargos=prop?D.cargos.filter(c=>c.unit!==D.ownerUnit).concat(m):m}
    if(rs){const m=rs.map(reservaDeApi);D.bookings=prop?D.bookings.filter(b=>b.unit!==D.ownerUnit).concat(m):m}
    D.cuentaApi=cta||null;D.avisosApi=avs||null;
    if(rev){const cargos=new Set(),cuotas=new Set();rev.forEach(x=>{if(x.tipo==='cargos')x.cargos.forEach(id=>cargos.add(id));else cuotas.add(x.unidad)});D.revision={cargos,cuotas}}
    else if(!prop)D.revision=null;
    D._apiBase=D.units;SYNC.ultima=Date.now();
    const firma=JSON.stringify([D.p.id,D.ownerUnit,us,cs,rs&&rs.length,cta,rev&&rev.map(x=>x.id),avs&&avs.map(a=>a.id+(a.leido?'l':''))]);
    const cambio=firma!==SYNC.firma||reconstruir;SYNC.firma=firma;
    if(reconstruir)buildShell();
    conectarEventos();actualizarPendientes();
    return cambio})();
  try{return await SYNC.enCurso}
  catch(e){console.warn('No se pudieron leer los datos comerciales:',e.message);return false}
  finally{SYNC.enCurso=null}}

// Se llama al abrir una vista que usa estas cifras: consulta como máximo cada 10 s y redibuja si cambió algo.
function refrescarComercial(){if(!modoApi()||Date.now()-SYNC.ultima<10000)return;const v=S.view;
  sincronizarComercial().then(c=>{if(c&&S.user&&S.view===v&&$('#modal').hidden)go(v)})}
// Después de una acción propia (declarar un pago, registrar un cobro, pedir un servicio): relee y redibuja.
async function releerComercial(v){await sincronizarComercial({forzar:true});if(S.user)go(v||S.view)}
// ---------- Tiempo real: app ⇄ web ----------
// El servidor emite un evento por cada pago declarado, validado o rechazado, cobro, cargo, solicitud o aviso.
// Esta sesión recibe los suyos (como propietario) o los del equipo (con «App de residentes» o «Contabilidad»).
const EVT={es:null,token:null};
const VISTAS_VIVAS=['mi','cuenta','consumos','renta','servicios','conta','comercial','resumen','finanzas','alquiler'];
function conectarEventos(){if(!modoApi()||typeof EventSource==='undefined')return;const t=ATLAS_API.token;if(!t){cerrarEventos();return}if(EVT.es&&EVT.token===t)return;
  cerrarEventos();EVT.token=t;const es=new EventSource(ATLAS_API.url('/eventos/_stream?token='+encodeURIComponent(t)));EVT.es=es;
  es.addEventListener('aviso',ev=>{let m=null;try{m=JSON.parse(ev.data)}catch(_){}if(m)recibirEvento(m)})}
function cerrarEventos(){if(EVT.es){EVT.es.close();EVT.es=null}EVT.token=null}
function recibirEvento(m){if(!S.user)return;
  const otroProyecto=m.proyecto&&S.user.rol!=='prop'&&m.proyecto!==D.p.id;
  if(!(m.autor&&m.autor===S.user.email)&&m.titulo&&!otroProyecto)toast(m.titulo+(m.cuerpo?' · '+m.cuerpo:''));
  if(otroProyecto)return;
  actualizarPendientes();SYNC.ultima=0;
  const v=S.view;if(!$('#modal').hidden)return;
  if(v==='residentes'){go('residentes');return}
  if(VISTAS_VIVAS.includes(v))sincronizarComercial({forzar:true}).then(c=>{if(c&&S.user&&S.view===v&&$('#modal').hidden)go(v)})}
// Contador del menú «App de residentes»: pagos por revisar + solicitudes abiertas del desarrollo activo
async function actualizarPendientes(){if(!modoApi()||!S.user||S.user.rol==='prop'||!tieneModulo('residentes'))return;
  let r;try{r=await ATLAS_API.get('/gestion-residentes/resumen?proyecto='+encodeURIComponent(D.p.id))}catch(_){return}
  const b=document.querySelector('#nav button[data-v="residentes"]');if(!b)return;const n=(r.pagosEnRevision||0)+(r.solicitudesAbiertas||0);
  let i=b.querySelector('.navcuenta');if(!n){if(i)i.remove();return}
  if(!i){i=document.createElement('span');i.className='navcuenta';i.style.cssText='margin-left:auto;min-width:20px;height:20px;padding:0 6px;border-radius:10px;background:var(--gold,#C99A2E);color:#1b1b1b;font:700 11px/20px var(--f-body,sans-serif);text-align:center';b.appendChild(i)}
  i.textContent=n>99?'99+':String(n);i.title=`${r.pagosEnRevision} pagos por revisar · ${r.solicitudesAbiertas} solicitudes abiertas`}
ATLAS_API&&ATLAS_API.onToken&&ATLAS_API.onToken(t=>{if(!t)cerrarEventos()});
// Al cerrar sesión se olvida al usuario anterior
document.addEventListener('atlas:sesion',()=>{SYNC.yo=null;SYNC.firma='';SYNC.ultima=0;D._apiBase=null});
