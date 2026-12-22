// ======================= Acceso y roles =======================
// Autenticación: el backend valida la contraseña (bcrypt) y emite un JWT. Ver docs/03-USUARIOS-Y-ROLES.md.
// Los perfiles ya no viven en el código: los entrega la capa de plataforma (js/platform/auth.js),
// que los lee del backend (/api/auth/perfiles) o, en modo estático, de js/platform/perfiles-demo.js.
// Forma de cada perfil: {email, nombre, cargo, rol, ini, color, pass?}. «pass» solo existe en modo demostración.
const USERS=ATLAS_AUTH.perfiles();
const ICON={
  resumen:'<path d="M3 13h8V3H3zM13 21h8V11h-8zM3 21h8v-6H3zM13 3v6h8V3z"/>',obras:'<path d="M2 20h20M4 20V9l8-5 8 5v11M9 20v-6h6v6"/>',
  comercial:'<path d="M3 9l9-6 9 6v11H3z"/><path d="M9 20v-7h6v7"/>',alquiler:'<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M3 9h18M8 2v4M16 2v4"/>',
  finanzas:'<path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 6-7"/>',conta:'<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 7h8M8 11h8M8 15h5"/>',
  energia:'<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/>',agua:'<path d="M12 2s7 8 7 13a7 7 0 01-14 0c0-5 7-13 7-13z"/>',
  mrv:'<path d="M5 21c0-9 6-15 15-16-1 9-7 15-15 16z"/><path d="M5 21l8-8"/>',mi:'<path d="M3 11l9-7 9 7v10H3z"/>',imagenes:'<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 17l-5-5-9 8"/>',cuenta:'<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/>',
  consumos:'<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',renta:'<path d="M3 21V9l9-6 9 6v12"/><path d="M8 13h8M8 17h8"/>',servicios:'<path d="M14.7 6.3a4 4 0 00-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 005.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z"/>',
  portal:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  geohabitat:'<path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2z"/><path d="M9 4v14M15 6v14"/>',
  gestionobras:'<path d="M3 21h18"/><path d="M5 21V10l7-4 7 4v11"/><path d="M9 21v-5h6v5"/><path d="M12 2v4"/>',
  dataroom:'<path d="M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2z"/><path d="M8 13h8M8 16h5"/>',
  urbano:'<path d="M3 21V8l5-3 5 3v13"/><path d="M13 21V12l4-2 4 2v9"/><path d="M6 11h4M6 15h4M16 15h2"/>',
  poa:'<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M3 9h18M8 2v4M16 2v4M7 13h4M7 17h7M15 13h2"/>',
  respaldos:'<path d="M12 3s6 7 6 11a6 6 0 01-12 0c0-4 6-11 6-11z"/><path d="M9 14l2 2 4-4"/>',
  usuarios:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0113 0"/><path d="M16 4.5a3.5 3.5 0 010 7M18 14.5a6.5 6.5 0 013.5 5.5"/>',
  residentes:'<rect x="6" y="2" width="12" height="20" rx="2.5"/><path d="M10 18h4"/><path d="M9.5 9.5l2 2 3.5-3.5"/>'};
// Menú por rol. En modo API se reemplaza por el que entrega el servidor (seguridad.rol_modulos, ver aplicarPermisosServidor);
// esta copia se usa en modo estático y para contar los módulos en las tarjetas de acceso.
const NAV={
  admin:[['Dirección',[['portal','Portal de módulos'],['resumen','Resumen'],['imagenes','Imágenes del sistema'],['usuarios','Usuarios y permisos'],['residentes','App de residentes']]],
    ['Comercial',[['comercial','Comercialización'],['alquiler','Alquileres vacacionales']]],
    ['Seguimiento de obra',[['geohabitat','Visor de avance GEOHABITAT'],['obras','Obras y unidades'],['gestionobras','Gestión de obras GEOHABITAD'],['dataroom','Data Room']]],
    ['Análisis urbano',[['urbano','Análisis urbano–construcción']]],
    ['Finanzas',[['poa','POA 2027 · Presupuesto'],['finanzas','Administración financiera'],['conta','Contabilidad']]],
    ['Servicios urbanos',[['energia','Energía solar'],['agua','Agua y desalinización'],['mrv','MRV de carbono']]],
    ['Respaldos climáticos',[['respaldos','Finanzas climáticas y agua']]]],
  operativo:[['Dirección',[['portal','Portal de módulos'],['resumen','Resumen'],['poa','POA 2027 · Presupuesto'],['residentes','App de residentes']]],
    ['Seguimiento de obra',[['geohabitat','Visor de avance GEOHABITAT'],['obras','Obras y unidades'],['gestionobras','Gestión de obras GEOHABITAD'],['dataroom','Data Room']]],
    ['Análisis urbano',[['urbano','Análisis urbano–construcción']]],
    ['Servicios urbanos',[['energia','Energía solar'],['agua','Agua y desalinización'],['mrv','MRV de carbono']]],
    ['Respaldos climáticos',[['respaldos','Finanzas climáticas y agua']]],
    ['Comercial · consulta',[['comercial','Comercialización'],['alquiler','Alquileres vacacionales']]]],
  tecnico:[['Inicio',[['portal','Portal de módulos']]],
    ['Análisis urbano',[['urbano','Análisis urbano–construcción']]],
    ['Seguimiento de obra',[['geohabitat','Visor de avance GEOHABITAT'],['dataroom','Data Room']]]],
  inversor:[['Inicio',[['portal','Portal de módulos'],['resumen','Resumen']]],
    ['Seguimiento de obra',[['geohabitat','Visor de avance GEOHABITAT']]],
    ['Finanzas',[['poa','POA 2027 · Presupuesto'],['finanzas','Administración financiera']]],
    ['Respaldos climáticos',[['respaldos','Finanzas climáticas y agua']]]],
  prop:[['Inicio',[['portal','Portal']]],['Mi propiedad',[['mi','Mi unidad'],['cuenta','Estado de cuenta'],['consumos','Mis consumos'],['renta','Mi alquiler'],['servicios','Servicios']]]]};
const ROLE_META={
  admin:{badge:'Administrador general',cls:'rb-admin',proj:true,ro:[],desc:'Todo el sistema, usuarios y marca'},
  operativo:{badge:'Administrador operativo',cls:'rb-op',proj:true,ro:['comercial','alquiler'],desc:'Seguimiento de obra, análisis urbano, servicios y respaldos climáticos'},
  tecnico:{badge:'Consultor técnico',cls:'rb-tec',proj:false,ro:['geohabitat','dataroom'],desc:'Análisis urbano–construcción y verificación de parámetros'},
  inversor:{badge:'Inversor · banco',cls:'rb-inv',proj:false,ro:'*',desc:'Lectura de avance, finanzas y preparación climática'},
  prop:{badge:'Propietario',cls:'rb-prop',proj:false,ro:[],desc:'Su unidad, pagos, consumos y alquiler'}};
// Toma del servidor el menú, las insignias y el nivel de acceso (L/E) del rol que ingresó.
// Así los permisos se definen en un solo lugar: database/semillas/datos/roles-y-modulos.json → seguridad.rol_modulos.
function aplicarPermisosServidor(rol){
  const P=window.ATLAS_API&&ATLAS_API.permisos;if(!P||!Array.isArray(P.menu)||!P.menu.length)return;
  const grupos=[];P.menu.filter(m=>typeof VIEWS==='undefined'||VIEWS[m.modulo]).forEach(m=>{let g=grupos.find(x=>x[0]===m.grupo);if(!g)grupos.push(g=[m.grupo,[]]);g[1].push([m.modulo,m.etiqueta])});
  if(!grupos.length)return;NAV[rol]=grupos;
  const r=P.rol||{},prev=ROLE_META[rol]||{};
  ROLE_META[rol]={badge:r.insignia||prev.badge||rol,cls:r.clase_css||prev.cls||'',proj:r.elige_proyecto??prev.proj??false,
    ro:r.solo_lectura_total?'*':P.menu.filter(m=>m.acceso==='L').map(m=>m.modulo),desc:r.descripcion||prev.desc||''}}
const isRO=v=>{const r=ROLE_META[S.user.rol].ro;return r==='*'||r.includes(v)};
const canW=()=>!isRO(S.view);
const S={user:null,view:null,sub:{},sel:null,filt:{disponible:true,reservado:true,vendido:true,mora:true,precio:400000,tipo:'todos'},hero:['villa','dia'],ctx:{dist:''},pick:null};

// Pantalla de acceso: con perfiles de demostración muestra las tarjetas; en producción solo el formulario.
function textosAcceso(){const demo=USERS.length>0;$('#demoUsers').hidden=!demo;
  const p=$('#login .lhead p');if(p)p.textContent=demo?'Elija su perfil para ver a qué módulos accede y luego ingrese.':'Ingrese con el correo y la contraseña que le asignó el administrador de la plataforma.';
  const n=$('#loginNota');if(n)n.textContent=demo?'Modo demostración: al elegir un perfil se completan sus credenciales de prueba.':'Acceso protegido: contraseñas cifradas, sesión con token que vence y bloqueo tras intentos fallidos. Si olvidó su contraseña, pida al administrador que la restablezca.'}
function demoButtons(){textosAcceso();$('#demoUsers').innerHTML=USERS.map((u,i)=>{const mods=NAV[u.rol].flatMap(g=>g[1].map(x=>x[1])).filter(x=>!/^Portal/.test(x));
  return `<button type="button" data-u="${i}" aria-pressed="${S.pick===i}"><span class="pi" style="background:${u.color}"><svg viewBox="0 0 24 24" aria-hidden="true">${ICON[NAV[u.rol][1]?NAV[u.rol][1][1][0][0]:'portal']}</svg></span><b>${esc(u.cargo)}</b><small>${esc(ROLE_META[u.rol].desc)} · ${mods.length} módulos</small></button>`}).join('')}
$('#demoUsers').addEventListener('click',e=>{const b=e.target.closest('[data-u]');if(!b)return;S.pick=+b.dataset.u;const u=USERS[S.pick];$('#lEmail').value=u.email;$('#lPass').value=u.pass||'';$('#lErr').textContent='';demoButtons();$('#lGo').focus()});
$('#loginForm').addEventListener('submit',async e=>{e.preventDefault();const em=$('#lEmail').value.trim().toLowerCase(),pw=$('#lPass').value;
  let u=null;$('#lGo').disabled=true;try{u=await ATLAS_AUTH.ingresar(em,pw)}catch(err){$('#lGo').disabled=false;$('#lErr').textContent=err.message||'No se pudo conectar con el servidor.';return}$('#lGo').disabled=false;
  if(!u){$('#lErr').textContent='El correo o la contraseña no coinciden.'+(USERS.length?' Elija un perfil de la lista para completar las credenciales de prueba.':'');return}$('#lErr').textContent='';
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;if(reduce){enter(u);return}$('#login').classList.add('leaving');setTimeout(()=>{$('#login').classList.remove('leaving');enter(u,true)},430)});
function enter(u,anim){S.user=u;aplicarPermisosServidor(u.rol);try{sessionStorage.setItem('atlas-u',u.email)}catch(_){}ATLAS_AUTH.alIngresar(u);
  seed(PROYECTOS[0]);$('#login').hidden=true;$('#app').hidden=false;if(anim){$('#app').classList.add('entering');setTimeout(()=>$('#app').classList.remove('entering'),700)}buildShell();go(NAV[u.rol][0][1][0][0]);sincronizarComercial().then(c=>{if(c&&S.user)go(S.view)})}
function logout(){ATLAS_AUTH.salir();S.user=null;S.pick=null;try{sessionStorage.removeItem('atlas-u')}catch(_){}$('#app').hidden=true;$('#login').hidden=false;$('#lPass').value='';$('#lEmail').value='';demoButtons();$('#lEmail').focus()}
function curTheme(){const t=document.documentElement.dataset.theme;return t||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light')}
function themeLabel(){const b=$('#btnTheme');if(b)b.textContent=curTheme()==='dark'?'Claro':'Oscuro';b.title='Cambiar a modo '+(curTheme()==='dark'?'claro':'oscuro')}
function toggleTheme(){const n=curTheme()==='dark'?'light':'dark';document.documentElement.dataset.theme=n;try{localStorage.setItem('atlas-tema',n)}catch(_){}themeLabel();if(S.user)go(S.view)}
try{const t=localStorage.getItem('atlas-tema');if(t)document.documentElement.dataset.theme=t}catch(_){}
function buildShell(){const u=S.user;const rm=ROLE_META[u.rol];
  $('#nav').innerHTML=NAV[u.rol].map(([g,items])=>`<div class="grp">${esc(g)}</div>`+items.map(([k,l])=>`<button data-v="${k}"><svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>${esc(l)}</button>`).join('')).join('');
  $('#userBox').innerHTML=`<button type="button" class="av" id="btnCuenta" style="background:${esc(u.color)}" title="Mi cuenta · ${esc(u.email)}" aria-label="Mi cuenta">${esc(u.ini)}</button><div class="uname"><b>${esc(u.nombre)}</b><small>${esc(u.email)}</small></div><span class="rolebadge ${rm.cls}">${esc(rm.badge)}</span><button class="btn ghost" id="btnTheme"></button><button class="btn ghost" id="btnOut">Salir</button>`;
  $('#btnOut').onclick=logout;$('#btnTheme').onclick=toggleTheme;$('#btnCuenta').onclick=miCuenta;themeLabel();
  $('#projBox').innerHTML=rm.proj?`<label for="selProj" class="muted small">Comercial</label><select id="selProj">${PROYECTOS.map(p=>`<option value="${p.id}">${esc(p.nombre)}</option>`).join('')}</select>`
    :`<span class="muted small">Desarrollo</span><b class="small">${esc(u.rol==='prop'?D.p.nombre:'Southwinds Integrated Development')}</b>`;
  $('#distBox').innerHTML=u.rol==='prop'?'':`<label for="selDist" class="muted small">Distrito</label><span class="dchip" id="dChip" style="background:${S.ctx.dist?dcol(S.ctx.dist):'var(--line)'}"></span><select id="selDist"><option value="">Todo el plan maestro</option>${SW.distritos.map(d=>`<option value="${d.id}"${d.id===S.ctx.dist?' selected':''}>${d.id} · ${esc(d.corto)}</option>`).join('')}</select>`;
  const sd=$('#selDist');if(sd)sd.onchange=()=>{setDist(sd.value)};
  const sp=$('#selProj');if(sp)sp.onchange=()=>{seed(PROYECTOS.find(p=>p.id===sp.value));S.sel=null;go(S.view);sincronizarComercial().then(c=>{if(c&&S.user)go(S.view)});toast(`Desarrollo comercial activo: ${D.p.nombre}`)}}
function setDist(id){S.ctx.dist=id||'';const sd=$('#selDist');if(sd)sd.value=S.ctx.dist;const c=$('#dChip');if(c)c.style.background=S.ctx.dist?dcol(S.ctx.dist):'var(--line)';if(S.user)go(S.view)}
$('#nav').addEventListener('click',e=>{const b=e.target.closest('[data-v]');if(b){go(b.dataset.v);$('#rail').classList.remove('open');$('#navToggle').setAttribute('aria-expanded','false')}});
$('#navToggle').addEventListener('click',()=>{const o=$('#rail').classList.toggle('open');$('#navToggle').setAttribute('aria-expanded',String(o))});
$('#demoX').addEventListener('click',()=>{$('#demoband').hidden=true;try{localStorage.setItem('atlas-demo-x','1')}catch(_){}});
try{if(localStorage.getItem('atlas-demo-x'))$('#demoband').hidden=true}catch(_){}
// Grupo y nombre de cada vista según el menú del rol actual (antes mezclaba los de todos los roles y el
// Administrador general veía «Comercial · consulta» en las migas de Comercialización).
const VIEWNAME=()=>Object.fromEntries((S.user?NAV[S.user.rol]:Object.values(NAV).flat()).flatMap(g=>g[1].map(([k,l])=>[k,[g[0],l]])));
// «Mi cuenta»: datos de la sesión y cambio de contraseña (POST /api/auth/cambiar-contrasena)
function miCuenta(){const u=S.user,rm=ROLE_META[u.rol],api=window.ATLAS_RUNTIME_MODO==='api';
  modal(`<div class="eyebrow">Mi cuenta</div><h2 style="margin:0">${esc(u.nombre)}</h2>
  <dl class="kv"><dt>Correo</dt><dd>${esc(u.email)}</dd><dt>Cargo</dt><dd>${esc(u.cargo||'')}</dd><dt>Perfil</dt><dd><span class="rolebadge ${rm.cls}">${esc(rm.badge)}</span></dd></dl>
  ${api?`<form id="fPw" class="grid" autocomplete="on"><h3>Cambiar contraseña</h3><input type="email" autocomplete="username" value="${esc(u.email)}" hidden>
   <label class="field">Contraseña actual<input id="pwA" type="password" autocomplete="current-password" required></label>
   <div class="g2"><label class="field">Nueva contraseña<input id="pwN" type="password" autocomplete="new-password" minlength="10" required></label>
   <label class="field">Repita la nueva<input id="pwR" type="password" autocomplete="new-password" minlength="10" required></label></div>
   <p class="small muted">Al menos 10 caracteres, con letras y números. Se cerrarán sus otras sesiones abiertas.</p>
   <div class="err" id="pwE" role="alert"></div>
   <div class="acciones"><button class="btn primary" type="submit">Guardar contraseña</button><button class="btn" type="button" onclick="closeModal()">Cerrar</button></div></form>`
  :`<div class="alert info">En modo estático (sin servidor) no se pueden cambiar contraseñas.</div><div class="acciones"><button class="btn" type="button" onclick="closeModal()">Cerrar</button></div>`}`);
  const f=$('#fPw');if(!f)return;f.onsubmit=async e=>{e.preventDefault();const a=$('#pwA').value,n=$('#pwN').value,r=$('#pwR').value;
    if(n!==r){$('#pwE').textContent='Las contraseñas nuevas no coinciden.';return}
    if(n.length<10||!/[A-Za-z]/.test(n)||!/\d/.test(n)){$('#pwE').textContent='Use al menos 10 caracteres, con letras y números.';return}
    const b=f.querySelector('[type=submit]');b.disabled=true;
    try{await ATLAS_API.post('/auth/cambiar-contrasena',{actual:a,nueva:n});closeModal();toast('Contraseña actualizada')}
    catch(err){$('#pwE').textContent=err.message||'No se pudo cambiar la contraseña.';b.disabled=false}}}
function go(v){const allowed=NAV[S.user.rol].flatMap(g=>g[1].map(x=>x[0]));if(!allowed.includes(v))v=allowed[0];S.view=v;const ro=isRO(v);
  $$('#nav button').forEach(b=>b.setAttribute('aria-current',b.dataset.v===v));const M=$('#main');M.classList.toggle('ro',ro);
  M.innerHTML=`<section class="view">${ro?`<div class="robar"><b>Solo lectura.</b> Su perfil (${esc(ROLE_META[S.user.rol].badge)}) puede consultar este módulo pero no modificarlo.</div>`:''}${VIEWS[v]()}</section>`;(AFTER[v]||(()=>{}))();window.scrollTo(0,0)}
function head(eye,title,extra=''){const vn=VIEWNAME()[S.view]||[eye,title];return `<header class="top"><div><div class="crumbs"><span>${esc(vn[0])}</span><span>›</span><b>${esc(vn[1])}</b>${S.ctx.dist&&['geohabitat','gestionobras','urbano','respaldos','dataroom'].includes(S.view)?`<span>›</span><span>${esc(S.ctx.dist)} · ${esc(distOf(S.ctx.dist).corto)}</span>`:''}</div><div class="eyebrow" style="margin-top:8px">${esc(eye)}</div><h1>${esc(title)}</h1></div><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">${extra}${S.view==='poa'?'<span class="sample">Fuente: POA 2027 y planilla de presupuesto</span>':(['usuarios','residentes'].includes(S.view)||(modoApi()&&['conta','mi','cuenta'].includes(S.view)))?'':'<span class="sample">Datos de ejemplo</span>'}</div></header>`}
function kpis(arr){return `<div class="kpis">${arr.map(([t,v,s,col])=>`<div class="kpi"><div class="eyebrow">${esc(t)}</div><div class="v" ${col?`style="color:${col}"`:''}>${v}</div><div class="s">${s||''}</div></div>`).join('')}</div>`}
function subtabs(key,items){const cur=S.sub[key]||items[0][0];return `<div class="tabs" role="tablist" data-sub="${key}">${items.map(([k,l])=>`<button role="tab" data-k="${k}" aria-selected="${k===cur}">${esc(l)}</button>`).join('')}</div>`}
document.addEventListener('click',e=>{const b=e.target.closest('.tabs[data-sub] button');if(!b)return;const key=b.parentElement.dataset.sub;S.sub[key]=b.dataset.k;go(S.view)});
