// ======================= Usuarios y permisos (Administrador general) =======================
// Altas, edición, roles, activación, restablecimiento de contraseña, cierre de sesiones,
// matriz de permisos por rol y auditoría. Usa /api/usuarios (capacidades «usuarios» y «auditoria»).
const USR={lista:null,matriz:null,unidades:null,eventos:null,error:null};
const USR_ACC={E:['Edición','var(--ok)'],L:['Lectura','var(--warn)']};
const usrApi=()=>window.ATLAS_RUNTIME_MODO==='api'&&window.ATLAS_API;
const fechaHora=s=>{if(!s)return '—';const d=new Date(s);return isNaN(d)?'—':`${fechaCorta(d)} ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`};
const rolInfo=c=>{const r=(USR.matriz&&USR.matriz.roles||[]).find(x=>x.codigo===c);const m=ROLE_META[c]||{};return{nombre:(r&&r.insignia)||m.badge||c,cls:(r&&r.clase_css)||m.cls||'',desc:(r&&r.descripcion)||m.desc||''}};
const rolBadge=c=>{const r=rolInfo(c);return `<span class="rolebadge ${esc(r.cls)}">${esc(r.nombre)}</span>`};

MOD_INFO.usuarios={d:'Altas de usuarios, roles, contraseñas, sesiones abiertas, matriz de permisos y auditoría de acceso.',
  k:()=>[USR.lista?String(USR.lista.filter(u=>u.activo).length):'—','usuarios activos']};

VIEWS.usuarios=()=>{const t=S.sub.usr||'lista';
  return `${head('Dirección · seguridad','Usuarios y permisos',usrApi()&&t==='lista'?'<button class="btn primary" id="uNuevo" type="button">Nuevo usuario</button>':'')}
  ${subtabs('usr',[['lista','Usuarios'],['matriz','Roles y permisos'],['audit','Auditoría']])}
  <div id="usrBody">${usrApi()?'<p class="muted small">Cargando…</p>':`<div class="alert info"><div><b>Requiere el servidor.</b> La administración de usuarios funciona con la API y la base PostgreSQL. En modo estático los perfiles son los de demostración (js/platform/perfiles-demo.js).</div></div>${usrMatrizLocal()}`}</div>`};

AFTER.usuarios=async()=>{if(!usrApi())return;const t=S.sub.usr||'lista';const B=$('#usrBody');
  try{
    if(!USR.matriz)USR.matriz=await ATLAS_API.get('/usuarios/permisos');
    if(t==='lista'){USR.lista=(await ATLAS_API.get('/usuarios')).usuarios;if(S.view==='usuarios'&&(S.sub.usr||'lista')==='lista')B.innerHTML=usrLista()}
    else if(t==='matriz')B.innerHTML=usrMatriz(USR.matriz);
    else{USR.eventos=(await ATLAS_API.get('/usuarios/auditoria?limite=200')).eventos;B.innerHTML=usrAuditoria()}
  }catch(e){B.innerHTML=`<div class="alert bad"><div><b>No se pudo cargar.</b> ${esc(e.message)}</div></div>`}
  const n=$('#uNuevo');if(n)n.onclick=()=>usrEditar(null);
  B.onclick=e=>{const b=e.target.closest('[data-uact]');if(!b)return;const u=(USR.lista||[]).find(x=>x.id===b.dataset.id);if(!u)return;
    if(b.dataset.uact==='editar')usrEditar(u);else if(b.dataset.uact==='estado')usrEstado(u)}};

// ---------- Lista ----------
function usrEstadoPill(u){const bloq=u.bloqueado_hasta&&new Date(u.bloqueado_hasta)>new Date();
  return !u.activo?pill('Inactivo','var(--muted)'):bloq?pill('Bloqueado','var(--bad)'):pill('Activo','var(--ok)')}
function usrLista(){const L=USR.lista||[];const act=L.filter(u=>u.activo);
  const porRol=Object.entries(act.reduce((m,u)=>(m[u.rol]=(m[u.rol]||0)+1,m),{}));
  return `${kpis([['Usuarios activos',String(act.length),`${L.length-act.length} inactivos`],
    ['Administradores',String(act.filter(u=>u.rol==='admin').length),'Administrador general'],
    ['Perfiles en uso',String(porRol.length),`de ${(USR.matriz&&USR.matriz.roles.length)||5} perfiles definidos`],
    ['Ingresaron alguna vez',String(L.filter(u=>u.ultimo_ingreso).length),'con último ingreso registrado']])}
  <div class="panel"><div class="tblwrap"><table class="rtable"><thead><tr><th>Usuario</th><th>Cargo</th><th>Perfil</th><th>Unidad</th><th>Estado</th><th>Último ingreso</th><th class="r">Acciones</th></tr></thead><tbody>
  ${L.map(u=>`<tr${u.activo?'':' class="off"'}>
    <td data-label="Usuario"><span class="ucell"><span class="av" style="background:${esc(u.color)}">${esc(u.iniciales)}</span><span><b>${esc(u.nombre)}</b><small>${esc(u.email)}${u.email===S.user.email?' · usted':''}</small></span></span></td>
    <td data-label="Cargo" class="wrap">${esc(u.cargo)}</td><td data-label="Perfil">${rolBadge(u.rol)}</td>
    <td data-label="Unidad">${u.rol==='prop'?esc(`${u.unidad_id||''} · ${u.proyecto_id||''}`):'—'}</td>
    <td data-label="Estado">${usrEstadoPill(u)}</td><td data-label="Último ingreso" class="num">${fechaHora(u.ultimo_ingreso)}</td>
    <td data-label="Acciones" class="r"><span class="acciones fin"><button class="btn" type="button" data-uact="editar" data-id="${u.id}">Editar</button>
      ${u.email===S.user.email?'':`<button class="btn ghost" type="button" data-uact="estado" data-id="${u.id}">${u.activo?'Desactivar':'Activar'}</button>`}</span></td></tr>`).join('')}
  </tbody></table></div>
  <p class="small muted" style="margin-top:10px">Desactivar un usuario cierra sus sesiones al instante y le impide ingresar; su historial queda en la auditoría. Siempre debe quedar al menos un Administrador general activo.</p></div>`}

// ---------- Alta y edición ----------
async function usrEditar(u){const nuevo=!u;const roles=(USR.matriz&&USR.matriz.roles)||[];
  if(!USR.unidades){try{USR.unidades=await ATLAS_API.get('/usuarios/unidades')}catch(_){USR.unidades={proyectos:[],unidades:[]}}}
  const P=USR.unidades.proyectos,U=USR.unidades.unidades;const propio=u&&u.email===S.user.email;
  const v=u||{nombre:'',email:'',cargo:'',rol:'operativo',iniciales:'',color:'#3C6799',proyecto_id:P[0]&&P[0].id,unidad_id:'',mostrar_en_acceso:false};
  modal(`<div class="eyebrow">${nuevo?'Alta de usuario':'Editar usuario'}</div><h2 style="margin:0">${nuevo?'Nuevo usuario':esc(u.nombre)}</h2>
  <form id="fUsr" class="grid" novalidate>
    <div class="g2"><label class="field">Nombre completo<input id="uN" value="${esc(v.nombre)}" required maxlength="120" autocomplete="off"></label>
    <label class="field">Correo electrónico<input id="uE" type="email" value="${esc(v.email)}" required autocomplete="off"></label></div>
    <div class="g2"><label class="field">Cargo<input id="uC" value="${esc(v.cargo)}" required maxlength="120"></label>
    <label class="field">Perfil (rol)<select id="uR"${propio?' disabled':''}>${roles.map(r=>`<option value="${esc(r.codigo)}"${r.codigo===v.rol?' selected':''}>${esc(r.insignia)}</option>`).join('')}</select></label></div>
    <p class="small muted" id="uRd"></p>
    <div class="g2" id="uProp"><label class="field">Desarrollo<select id="uP">${P.map(p=>`<option value="${esc(p.id)}"${p.id===v.proyecto_id?' selected':''}>${esc(p.nombre)}</option>`).join('')}</select></label>
    <label class="field">Unidad<select id="uU"></select></label></div>
    <div class="g2"><label class="field">Iniciales<input id="uI" value="${esc(v.iniciales)}" maxlength="3" placeholder="Automáticas"></label>
    <label class="field">Color del avatar<input id="uK" type="color" value="${esc(v.color)}"></label></div>
    <label class="field">${nuevo?'Contraseña inicial':'Nueva contraseña (opcional: déjela vacía para no cambiarla)'}<input id="uW" type="password" autocomplete="new-password" minlength="10"${nuevo?' required':''}></label>
    <p class="small muted">Al menos 10 caracteres, con letras y números. Entréguela por un canal seguro; el usuario puede cambiarla desde «Mi cuenta».</p>
    <label class="check"><input id="uM" type="checkbox"${v.mostrar_en_acceso?' checked':''}> Mostrar como tarjeta en la pantalla de acceso (solo en modo demostración)</label>
    ${!nuevo&&u.bloqueado_hasta&&new Date(u.bloqueado_hasta)>new Date()?`<label class="check"><input id="uB" type="checkbox" checked> Desbloquear la cuenta (bloqueada por intentos fallidos)</label>`:''}
    <div class="err" id="uErr" role="alert"></div>
    <div class="acciones"><button class="btn primary" type="submit">${nuevo?'Crear usuario':'Guardar cambios'}</button><button class="btn" type="button" onclick="closeModal()">Cancelar</button>
      ${!nuevo&&!propio?'<button class="btn ghost" type="button" id="uS" style="margin-left:auto">Cerrar sus sesiones</button>':''}</div>
  </form>`);
  const sincronizar=()=>{const r=$('#uR').value;$('#uProp').hidden=r!=='prop';$('#uRd').textContent=rolInfo(r).desc;
    const p=$('#uP').value;$('#uU').innerHTML=U.filter(x=>x.proyecto_id===p).map(x=>`<option value="${esc(x.id)}"${x.id===v.unidad_id?' selected':''}>${esc(x.id)} · ${esc(x.tipo)} · ${esc(x.estado)}</option>`).join('')};
  $('#uR').onchange=sincronizar;$('#uP').onchange=sincronizar;sincronizar();
  const s=$('#uS');if(s)s.onclick=async()=>{try{const r=await ATLAS_API.post(`/usuarios/${u.id}/cerrar-sesiones`,{});toast(`${r.cerradas} sesión(es) cerrada(s)`)}catch(e){$('#uErr').textContent=e.message}};
  $('#fUsr').onsubmit=async e=>{e.preventDefault();const err=$('#uErr');err.textContent='';
    const b={nombre:$('#uN').value.trim(),email:$('#uE').value.trim().toLowerCase(),cargo:$('#uC').value.trim(),color:$('#uK').value,mostrar_en_acceso:$('#uM').checked};
    if(!propio)b.rol=$('#uR').value;
    const ini=$('#uI').value.trim();if(ini)b.ini=ini;
    if((b.rol||v.rol)==='prop'){b.proyecto_id=$('#uP').value;b.unidad_id=$('#uU').value}
    const pw=$('#uW').value;if(pw)b.password=pw;
    if($('#uB')&&$('#uB').checked)b.desbloquear=true;
    if(!b.nombre||!b.cargo){err.textContent='Complete nombre y cargo.';return}
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(b.email)){err.textContent='Correo electrónico no válido.';return}
    if((nuevo||pw)&&(pw.length<10||!/[A-Za-z]/.test(pw)||!/\d/.test(pw))){err.textContent='La contraseña debe tener al menos 10 caracteres, con letras y números.';return}
    const btn=e.target.querySelector('[type=submit]');btn.disabled=true;
    try{const r=nuevo?await ATLAS_API.post('/usuarios',b):await ATLAS_API.patch('/usuarios/'+u.id,b);
      closeModal();toast(nuevo?`Usuario creado: ${r.email}`:'Cambios guardados');
      if(propio){S.user=Object.assign({},S.user,{nombre:r.nombre,cargo:r.cargo,ini:r.iniciales,color:r.color,email:r.email});buildShell()}
      go('usuarios')}
    catch(x){err.textContent=x.message||'No se pudo guardar.';btn.disabled=false}}}

function usrEstado(u){const act=!u.activo;
  modal(`<h2>${act?'Activar':'Desactivar'} usuario</h2><p class="small">${act?`<b>${esc(u.nombre)}</b> podrá volver a ingresar con su contraseña.`:`<b>${esc(u.nombre)}</b> (${esc(u.email)}) no podrá ingresar y sus sesiones abiertas se cerrarán ahora.`}</p>
  <div class="err" id="uErr" role="alert"></div><div class="acciones"><button class="btn primary" id="uOk" type="button">${act?'Activar':'Desactivar'}</button><button class="btn" type="button" onclick="closeModal()">Cancelar</button></div>`);
  $('#uOk').onclick=async()=>{try{await ATLAS_API.patch('/usuarios/'+u.id,{activo:act});closeModal();toast(act?'Usuario activado':'Usuario desactivado');go('usuarios')}catch(e){$('#uErr').textContent=e.message}}}

// ---------- Matriz de permisos ----------
function usrMatriz(M){const roles=M.roles.map(r=>r.codigo);
  const mods=[];roles.forEach(r=>(M.menu[r]||[]).forEach(m=>{if(!mods.find(x=>x[0]===m.modulo))mods.push([m.modulo,m.etiqueta])}));
  const cols=[...new Set(Object.values(M.colecciones).flatMap(o=>Object.keys(o)))].sort();
  const CAP={archivos:'Subir y quitar archivos',usuarios:'Administrar usuarios',conjuntos_datos:'Publicar conjuntos de datos',auditoria:'Ver auditoría'};
  const cel=a=>a?`<span class="acc acc-${a}">${USR_ACC[a][0]}</span>`:'<span class="muted">—</span>';
  return `<div class="cards rolcards">${M.roles.map(r=>`<div class="panel"><div>${rolBadge(r.codigo)}</div><p class="small" style="margin-top:8px">${esc(r.descripcion)}</p>
    <p class="small muted" style="margin-top:6px">${(M.menu[r.codigo]||[]).length} módulos · ${r.solo_lectura_total?'solo lectura en todo':r.elige_proyecto?'puede cambiar de desarrollo comercial':'un solo desarrollo'}</p>
    <p class="small muted">${(M.capacidades[r.codigo]||[]).map(c=>CAP[c]||c).join(' · ')||'Sin capacidades administrativas'}</p></div>`).join('')}</div>
  <div class="panel"><h2>Módulos por perfil</h2><p class="small muted" style="margin-bottom:10px">Edición = ve y modifica · Lectura = ve con la franja «Solo lectura» · — = no aparece en su menú.</p>
    <div class="tblwrap tall"><table class="matriz"><thead><tr><th>Módulo</th>${roles.map(r=>`<th>${esc(rolInfo(r).nombre)}</th>`).join('')}</tr></thead>
    <tbody>${mods.map(([k,l])=>`<tr><td><span class="ucell"><svg viewBox="0 0 24 24" class="mico" aria-hidden="true">${ICON[k]||''}</svg>${esc(l)}</span></td>${roles.map(r=>`<td>${cel((M.modulos[r]||{})[k])}</td>`).join('')}</tr>`).join('')}</tbody></table></div></div>
  <div class="grid"><div class="panel"><h2>Datos compartidos</h2><p class="small muted" style="margin-bottom:10px">Permisos que el servidor aplica en cada lectura y escritura.</p>
    <div class="tblwrap"><table class="matriz"><thead><tr><th>Colección</th>${roles.map(r=>`<th>${esc(rolInfo(r).nombre)}</th>`).join('')}</tr></thead>
    <tbody>${cols.map(c=>`<tr><td class="num">${esc(c)}</td>${roles.map(r=>{const p=(M.colecciones[r]||{})[c];return `<td>${p&&p.escritura?cel('E'):p&&p.lectura?cel('L'):cel()}</td>`}).join('')}</tr>`).join('')}</tbody></table></div></div>
  <div class="panel"><h2>Capacidades administrativas</h2><div class="tblwrap"><table class="matriz"><thead><tr><th>Capacidad</th>${roles.map(r=>`<th>${esc(rolInfo(r).nombre)}</th>`).join('')}</tr></thead>
    <tbody>${Object.entries(CAP).map(([k,l])=>`<tr><td class="wrap">${esc(l)}</td>${roles.map(r=>`<td>${(M.capacidades[r]||[]).includes(k)?'<span class="acc acc-E">Sí</span>':'<span class="muted">—</span>'}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
    <p class="small muted" style="margin-top:10px">Para cambiar estos permisos edite <span class="num">database/semillas/datos/roles-y-modulos.json</span> y <span class="num">permisos.json</span>; se aplican en el siguiente despliegue (o con <span class="num">npm run db:sembrar</span>).</p></div></div>`}
// Matriz con los datos locales (modo estático)
function usrMatrizLocal(){const roles=Object.keys(NAV);const menu={},modulos={};
  roles.forEach(r=>{menu[r]=NAV[r].flatMap(g=>g[1].map(([k,l])=>({modulo:k,etiqueta:l})));const ro=ROLE_META[r].ro;modulos[r]=Object.fromEntries(menu[r].map(m=>[m.modulo,ro==='*'||ro.includes(m.modulo)?'L':'E']))});
  return usrMatriz({roles:roles.map(r=>({codigo:r,insignia:ROLE_META[r].badge,clase_css:ROLE_META[r].cls,descripcion:ROLE_META[r].desc,elige_proyecto:ROLE_META[r].proj,solo_lectura_total:ROLE_META[r].ro==='*'})),menu,modulos,colecciones:{},capacidades:{}})}

// ---------- Auditoría ----------
function usrAuditoria(){const E=USR.eventos||[];const ACC={ingresar:'Ingreso',salir:'Salida',ingreso_fallido:'Ingreso fallido',crear:'Alta',actualizar:'Actualización',reemplazar:'Reemplazo',eliminar:'Eliminación',subir_archivo:'Subida de archivo',eliminar_archivo:'Archivo quitado',cambiar_contrasena:'Cambio de contraseña',cerrar_sesiones:'Sesiones cerradas',publicar_conjunto:'Conjunto publicado'};
  const col=a=>a==='ingreso_fallido'||a.startsWith('eliminar')?'var(--bad)':a==='ingresar'||a==='salir'?'var(--info)':'var(--ok)';
  return `<div class="panel"><div class="toolbar"><input id="audQ" type="search" placeholder="Filtrar por usuario, acción o entidad" aria-label="Filtrar auditoría"><span class="small muted">Últimos ${E.length} eventos</span></div>
  <div class="tblwrap tall"><table class="rtable" id="audT"><thead><tr><th>Fecha</th><th>Usuario</th><th>Acción</th><th>Entidad</th><th>Registro</th><th>IP</th></tr></thead><tbody>
  ${E.map(x=>`<tr><td data-label="Fecha" class="num">${fechaHora(x.ocurrido_en)}</td><td data-label="Usuario">${esc(x.usuario_email||'—')}</td><td data-label="Acción">${pill(ACC[x.accion]||x.accion,col(x.accion))}</td><td data-label="Entidad">${esc(x.entidad)}</td><td data-label="Registro" class="num">${esc(String(x.entidad_id||'—').slice(0,24))}</td><td data-label="IP" class="num">${esc(x.ip||'—')}</td></tr>`).join('')}
  </tbody></table></div></div>`}
document.addEventListener('input',e=>{if(e.target.id!=='audQ')return;const t=e.target.value.toLowerCase();$$('#audT tbody tr').forEach(r=>{r.hidden=!!t&&!r.textContent.toLowerCase().includes(t)})});
