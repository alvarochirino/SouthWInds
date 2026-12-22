// ======================= App de residentes (atención desde la web) =======================
// Lo que los propietarios envían desde la app móvil (carpeta movil/): pagos declarados con comprobante,
// solicitudes de servicios y avisos. Usa /api/gestion-residentes (módulo «residentes»).
// Validar o rechazar pagos exige además el módulo Contabilidad con edición (Administrador general).
const RES={resumen:null,pagos:null,solicitudes:null,avisos:null,push:null};
const resApi=()=>window.ATLAS_RUNTIME_MODO==='api'&&window.ATLAS_API;
const resProy=()=>(typeof D!=='undefined'&&D.p&&D.p.id)||'sart';
const RES_EST={'En revisión':'var(--warn)','Validado':'var(--ok)','Rechazado':'var(--bad)','Solicitada':'var(--warn)','Programada':'var(--info)','Completada':'var(--ok)','Cancelada':'var(--muted)'};
const RES_TIPO={general:'General',servicio:'Servicio',clima:'Clima',pagos:'Pagos'};
const resFecha=s=>{if(!s)return '—';const d=new Date(s.length===10?s+'T12:00:00':s);return isNaN(d)?'—':fechaCorta(d)};

MOD_INFO.residentes={d:'Pagos declarados por los propietarios desde la app móvil, solicitudes de servicios y avisos al desarrollo.',
  k:()=>[RES.resumen?String(RES.resumen.pagosEnRevision):'—','pagos por revisar']};

VIEWS.residentes=()=>{const t=S.sub.res||'pagos';
  return `${head('Dirección · propietarios','App de residentes',resApi()&&t==='avisos'&&canW()?'<button class="btn primary" id="rNuevoAviso" type="button">Nuevo aviso</button>':'')}
  ${subtabs('res',[['pagos','Pagos declarados'],['solicitudes','Solicitudes de servicio'],['avisos','Avisos'],['push','Notificaciones']])}
  <div id="resBody">${resApi()?'<p class="muted small">Cargando…</p>':`<div class="alert info"><div><b>Requiere el servidor.</b> La atención de la app de residentes funciona con la API y la base PostgreSQL. En modo estático no hay pagos, solicitudes ni avisos que mostrar.</div></div>`}</div>`};

AFTER.residentes=async()=>{if(!resApi())return;const t=S.sub.res||'pagos';const B=$('#resBody');const p=encodeURIComponent(resProy());
  try{
    RES.resumen=await ATLAS_API.get('/gestion-residentes/resumen?proyecto='+p);
    if(t==='pagos'){RES.pagos=(await ATLAS_API.get('/gestion-residentes/pagos?proyecto='+p)).pagos;B.innerHTML=resKpis()+resPagos()}
    else if(t==='solicitudes'){RES.solicitudes=(await ATLAS_API.get('/gestion-residentes/solicitudes?proyecto='+p)).solicitudes;B.innerHTML=resKpis()+resSolicitudes()}
    else if(t==='push'){RES.push=await ATLAS_API.get('/gestion-residentes/push?proyecto='+p);B.innerHTML=resKpis()+resPush()}
    else{RES.avisos=(await ATLAS_API.get('/gestion-residentes/avisos?proyecto='+p)).avisos;B.innerHTML=resKpis()+resAvisos()}
  }catch(e){B.innerHTML=`<div class="alert bad"><div><b>No se pudo cargar.</b> ${esc(e.message)}</div></div>`;return}
  const n=$('#rNuevoAviso');if(n)n.onclick=resNuevoAviso;
  B.onclick=e=>{const b=e.target.closest('[data-ract]');if(!b)return;const id=+b.dataset.id;const a=b.dataset.ract;
    if(a==='comp')resVerComprobante(id);else if(a==='validar')resValidar(id);else if(a==='rechazar')resRechazar(id);
    else if(a==='estado')resEstadoSolicitud(id,b.dataset.estado);else if(a==='retirar')resRetirar(id);else if(a==='prueba')resPrueba(b.dataset.usuario||null)}};

function resKpis(){const r=RES.resumen||{};
  return kpis([['Pagos por revisar',String(r.pagosEnRevision??'—'),usd(r.montoEnRevision||0,2)+' declarados',r.pagosEnRevision?'var(--warn)':''],
    ['Solicitudes abiertas',String(r.solicitudesAbiertas??'—'),'solicitadas o programadas'],
    ['Avisos vigentes',String(r.avisosVigentes??'—'),'visibles en la app'],
    ['Propietarios con la app',String(r.propietariosConApp??'—'),'reciben notificaciones']])}

// ---------- Pagos ----------
function resPagos(){const L=RES.pagos||[];const val=RES.resumen&&RES.resumen.puedeValidarPagos;
  if(!L.length)return '<div class="panel"><p class="muted">Todavía no hay pagos declarados desde la app.</p></div>';
  return `<div class="panel">${val?'':'<div class="alert info" style="margin-bottom:10px"><div>Validar o rechazar pagos requiere el módulo Contabilidad (Administrador general).</div></div>'}
  <div class="tblwrap"><table class="rtable"><thead><tr><th>Unidad</th><th>Concepto</th><th class="r">Monto</th><th>Medio y referencia</th><th>Fechas</th><th>Estado</th><th></th></tr></thead><tbody>
  ${L.map(x=>`<tr><td data-label="Unidad"><b>${esc(x.unidad)}</b><div class="small muted">${esc(x.propietario||x.usuario.nombre)}</div></td>
    <td data-label="Concepto" class="wrap" style="min-width:150px">${x.tipo==='cuotas'?(x.cuotaHasta>x.cuotaDesde?`Cuotas ${x.cuotaDesde}–${x.cuotaHasta}`:`Cuota ${x.cuotaDesde}`):esc(x.detalle.map(c=>c.concepto).join(', ')||x.cargos.join(', '))}</td>
    <td data-label="Monto" class="r num">${usd(x.monto,2)}</td><td data-label="Medio">${esc(x.medio)}<div class="small muted num">${esc(x.referencia)}</div></td>
    <td data-label="Fechas" class="num">Pagó ${resFecha(x.fechaPago)}<div class="small muted">Declaró ${resFecha(x.creadoEn)}</div></td>
    <td data-label="Estado">${pill(x.estado,RES_EST[x.estado])}${x.recibo?`<div class="small muted num">${esc(x.recibo)}</div>`:''}${x.motivoRechazo?`<div class="small muted" style="white-space:normal;max-width:200px">${esc(x.motivoRechazo)}</div>`:''}</td>
    <td data-label="Acciones"><div class="acciones" style="flex-direction:column;align-items:stretch;gap:6px;min-width:118px">${x.tieneComprobante?`<button class="btn ghost" data-ract="comp" data-id="${x.id}" type="button">Ver comprobante</button>`:''}
      ${x.estado==='En revisión'&&val&&canW()?`<button class="btn primary" data-ract="validar" data-id="${x.id}" type="button">Validar</button><button class="btn" data-ract="rechazar" data-id="${x.id}" type="button">Rechazar</button>`:''}</div></td></tr>`).join('')}
  </tbody></table></div><p class="small muted" style="margin-top:8px">Al validar, las cuotas avanzan en el plan de la unidad (y sus cargos «Cuota…» pendientes quedan pagados) o los cargos declarados pasan a Pagado. El propietario recibe una notificación.</p></div>`}

async function resVerComprobante(id){
  try{const r=await fetch(ATLAS_API.url('/gestion-residentes/pagos/'+id+'/comprobante'),{headers:{authorization:'Bearer '+ATLAS_API.token}});
    if(!r.ok)throw new Error((await r.json().catch(()=>({}))).mensaje||'No se pudo abrir el comprobante.');
    const u=URL.createObjectURL(await r.blob());const w=window.open(u,'_blank','noopener');if(!w)location.assign(u);setTimeout(()=>URL.revokeObjectURL(u),60000)}
  catch(e){toast(e.message)}}

function resValidar(id){const x=(RES.pagos||[]).find(p=>p.id===id);if(!x)return;
  modal(`<h2>Validar pago</h2><dl class="kv"><dt>Unidad</dt><dd>${esc(x.unidad)} · ${esc(x.propietario||'')}</dd><dt>Concepto</dt><dd>${x.tipo==='cuotas'?(x.cuotaHasta>x.cuotaDesde?`Cuotas ${x.cuotaDesde} a ${x.cuotaHasta}`:`Cuota ${x.cuotaDesde}`):esc(x.detalle.map(c=>c.concepto).join(', '))}</dd>
    <dt>Monto</dt><dd class="num">${usd(x.monto,2)}</dd><dt>Medio</dt><dd>${esc(x.medio)} · ${esc(x.referencia)}</dd><dt>Fecha de pago</dt><dd class="num">${resFecha(x.fechaPago)}</dd></dl>
    <p class="small muted">Confirme que el dinero ingresó a la cuenta antes de validar. Esta acción actualiza el estado de cuenta del propietario.</p><p class="small" id="rErr" style="color:var(--bad)"></p>
    <div class="acciones"><button class="btn primary" id="rOk" type="button">Validar y emitir recibo</button><button class="btn" type="button" onclick="closeModal()">Cancelar</button></div>`);
  $('#rOk').onclick=async()=>{$('#rOk').disabled=true;try{const r=await ATLAS_API.post('/gestion-residentes/pagos/'+id+'/validar',{});closeModal();toast('Pago validado · recibo '+r.recibo);go('residentes')}
    catch(e){$('#rErr').textContent=e.message;$('#rOk').disabled=false}}}

function resRechazar(id){
  modal(`<h2>Rechazar pago</h2><form id="fRech" class="grid"><label class="field">Motivo (lo verá el propietario)<textarea id="rMot" rows="3" maxlength="300" required placeholder="Ej.: el comprobante no es legible; vuelva a enviarlo."></textarea></label>
    <p class="small" id="rErr" style="color:var(--bad)"></p><div class="acciones"><button class="btn primary" type="submit">Rechazar</button><button class="btn" type="button" onclick="closeModal()">Cancelar</button></div></form>`);
  $('#fRech').onsubmit=async e=>{e.preventDefault();try{await ATLAS_API.post('/gestion-residentes/pagos/'+id+'/rechazar',{motivo:$('#rMot').value});closeModal();toast('Pago rechazado');go('residentes')}
    catch(err){$('#rErr').textContent=err.message}}}

// ---------- Solicitudes ----------
const RES_SIG={Solicitada:[['Programada','Programar']],Programada:[['Completada','Completar']]};
function resSolicitudes(){const L=RES.solicitudes||[];
  if(!L.length)return '<div class="panel"><p class="muted">Todavía no hay solicitudes de servicio desde la app.</p></div>';
  return `<div class="panel"><div class="tblwrap"><table class="rtable"><thead><tr><th>Inicio</th><th>Unidad</th><th>Servicio</th><th class="r">Total</th><th>Nota</th><th>Estado</th><th></th></tr></thead><tbody>
  ${L.map(s=>`<tr><td data-label="Inicio" class="num">${resFecha(s.fechaInicio)}</td><td data-label="Unidad"><b>${esc(s.unidad)}</b><div class="small muted">${esc(s.propietario||'')}</div></td>
    <td data-label="Servicio" class="wrap">${esc(s.servicio)}<div class="small muted">${s.cantidad} ${s.periodo==='mes'?(s.cantidad===1?'mes':'meses'):(s.cantidad===1?'día':'días')}</div></td>
    <td data-label="Total" class="r num">${usd(s.total,2)}<div class="small muted">${s.cargoEstado?'Cargo '+esc(s.cargoEstado.toLowerCase()):''}</div></td>
    <td data-label="Nota" class="wrap" style="max-width:260px">${s.nota?esc(s.nota):'<span class="muted">—</span>'}</td><td data-label="Estado">${pill(s.estado,RES_EST[s.estado])}</td>
    <td data-label="Acciones"><div class="acciones">${canW()?[...(RES_SIG[s.estado]||[]).map(([e,l])=>`<button class="btn primary" data-ract="estado" data-estado="${e}" data-id="${s.id}" type="button">${l}</button>`),
      ...(['Solicitada','Programada'].includes(s.estado)&&s.cargoEstado!=='Pagado'?[`<button class="btn" data-ract="estado" data-estado="Cancelada" data-id="${s.id}" type="button">Cancelar</button>`]:[])].join(''):''}</div></td></tr>`).join('')}
  </tbody></table></div><p class="small muted" style="margin-top:8px">Cada solicitud agrega un cargo pendiente al estado de cuenta del propietario. Al cancelarla se quita ese cargo (si no está pagado).</p></div>`}

async function resEstadoSolicitud(id,estado){
  if(estado==='Cancelada'&&!confirm('¿Cancelar la solicitud? Se quitará su cargo pendiente del estado de cuenta.'))return;
  try{await ATLAS_API.patch('/gestion-residentes/solicitudes/'+id,{estado});toast('Solicitud '+estado.toLowerCase());go('residentes')}catch(e){toast(e.message)}}

// ---------- Avisos ----------
function resAvisos(){const L=RES.avisos||[];
  if(!L.length)return '<div class="panel"><p class="muted">No hay avisos publicados para este desarrollo.</p></div>';
  return `<div class="stack-list">${L.map(a=>`<div class="panel"><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:start">
    <div><div class="eyebrow">${esc(RES_TIPO[a.tipo]||a.tipo)} · ${resFecha(a.publicadoEn)}${a.retiradoEn?' · retirado':''}</div><h3 style="margin:4px 0">${esc(a.titulo)}</h3></div>
    <div class="acciones"><span class="small muted">${a.lecturas} lectura${a.lecturas===1?'':'s'}</span>${!a.retiradoEn&&canW()?`<button class="btn ghost" data-ract="retirar" data-id="${a.id}" type="button">Retirar</button>`:''}</div></div>
    <p style="margin:6px 0 0;white-space:pre-line">${esc(a.cuerpo)}</p></div>`).join('')}</div>`}

function resNuevoAviso(){
  modal(`<h2>Nuevo aviso</h2><p class="small muted">Se publica en la app de los propietarios de ${esc((D.p&&D.p.nombre)||resProy())} y les llega como notificación.</p>
    <form id="fAviso" class="grid"><label class="field">Tipo<select id="aT">${Object.entries(RES_TIPO).map(([k,l])=>`<option value="${k}">${l}</option>`).join('')}</select></label>
    <label class="field">Título<input id="aTi" maxlength="120" required></label><label class="field">Texto<textarea id="aCu" rows="5" maxlength="2000" required></textarea></label>
    <p class="small" id="rErr" style="color:var(--bad)"></p><div class="acciones"><button class="btn primary" type="submit">Publicar</button><button class="btn" type="button" onclick="closeModal()">Cancelar</button></div></form>`);
  $('#fAviso').onsubmit=async e=>{e.preventDefault();try{await ATLAS_API.post('/gestion-residentes/avisos',{proyecto_id:resProy(),tipo:$('#aT').value,titulo:$('#aTi').value,cuerpo:$('#aCu').value});
    closeModal();toast('Aviso publicado');go('residentes')}catch(err){$('#rErr').textContent=err.message}}}

async function resRetirar(id){if(!confirm('¿Retirar el aviso? Dejará de verse en la app.'))return;
  try{await ATLAS_API.post('/gestion-residentes/avisos/'+id+'/retirar',{});toast('Aviso retirado');go('residentes')}catch(e){toast(e.message)}}

// ---------- Notificaciones push ----------
// Estado del envío (Expo Push → Firebase FCM en Android, APNs en iPhone) y teléfonos registrados.
// «Enviar prueba» manda una notificación real; el recibo de entrega llega al minuto.
const PUSH_CRED={ok:['Credenciales verificadas','var(--ok)'],error:['Credenciales con error','var(--bad)']};
function resPush(){const x=RES.push||{};const D_=x.dispositivos||[];const cred=PUSH_CRED[x.credenciales]||['Sin envíos verificados todavía','var(--muted)'];
  const err=x.ultimoError;const w=canW();
  return `<div class="g2"><div class="panel"><h2>Estado del envío</h2>
    ${x.habilitado?'':'<div class="alert warn"><div><b>Envío desactivado.</b> El servidor tiene PUSH_HABILITADO=false: los avisos se guardan y se ven en la app, pero no llegan al teléfono.</div></div>'}
    <dl class="kv"><dt>Servicio</dt><dd>Expo Push → Firebase (Android) · APNs (iPhone)</dd>
    <dt>Credenciales</dt><dd>${pill(cred[0],cred[1])}</dd>
    <dt>Token de acceso Expo</dt><dd>${x.tokenExpo?'Configurado':'No (opcional)'}</dd>
    <dt>Enviados · entregados · fallidos</dt><dd class="num">${x.enviados||0} · ${x.entregados||0} · ${x.fallidos||0}</dd>
    <dt>Último envío</dt><dd>${x.ultimoEnvio?resFecha(x.ultimoEnvio)+' '+new Date(x.ultimoEnvio).toLocaleTimeString('es',{hour:'2-digit',minute:'2-digit'}):'—'}</dd></dl>
    ${err?`<div class="alert bad" style="margin-top:10px"><div><b>${esc(err.codigo||'Error')}</b> · ${esc(err.mensaje||'')}</div></div>`:''}
    <p class="small muted" style="margin-top:10px">Los contadores se reinician cuando se reinicia el servidor.</p>
    ${w&&x.habilitado&&D_.length?'<button class="btn primary" type="button" data-ract="prueba">Enviar prueba a todos</button>':''}</div>
    <div class="panel"><h2>Teléfonos registrados</h2>${D_.length?`<div class="tblwrap"><table><thead><tr><th>Propietario</th><th>Unidad</th><th>Equipo</th><th>Registrado</th>${w&&x.habilitado?'<th></th>':''}</tr></thead><tbody>${D_.map(d=>`<tr><td class="wrap">${esc(d.nombre)}<div class="small muted">${esc(d.email)}</div></td><td>${esc(d.unidad||'—')}</td><td>${esc(d.plataforma==='ios'?'iPhone':d.plataforma==='android'?'Android':d.plataforma||'—')}</td><td>${resFecha(d.registrado)}</td>${w&&x.habilitado?`<td><button class="btn ghost" type="button" data-ract="prueba" data-usuario="${esc(d.usuarioId)}">Probar</button></td>`:''}</tr>`).join('')}</tbody></table></div>`:'<p class="muted">Ningún propietario abrió todavía la app con las notificaciones permitidas.</p>'}</div></div>`}
async function resPrueba(usuario){try{const r=await ATLAS_API.post('/gestion-residentes/push/prueba',{proyecto_id:resProy(),...(usuario?{usuario_id:usuario}:{})});
  toast(r.dispositivos?`Prueba enviada a ${r.dispositivos} teléfono(s) · aceptada por el servicio: ${r.aceptados}`:'Ese propietario no tiene teléfonos registrados');go('residentes')}
  catch(e){toast(e.message||'No se pudo enviar la prueba')}}
