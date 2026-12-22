// ======================= Imágenes del sistema (data room → plataforma) =======================
// Cada imagen vive en el almacén de archivos del artifact (assets) y su ficha en la base compartida (db, colección «imagenes»).
const DRIVE_ROOT='https://drive.google.com/drive/folders/1n9Jo4ZAqoq9UIKiCeRlwWRl-KDPtiOlY';
const DRIVE={
  sart:{_:'1HMjuDx1O212_eiG1cFjrjNxUAAI0DVPV',portada:'120P7uFM7wYcRDCrNXMEWo2u0fTVRh9kE',acceso:'120P7uFM7wYcRDCrNXMEWo2u0fTVRh9kE',lote:'1myulnoXr2KtjBlLrvBMj2yRDbWY5KHHx',
    'mod-villa':'1IpwPpY0QmLV4eMpSDoxkNbH0RIsyan43','mod-pilotes':'125GQboObtMc_eHr1w6raG1QT93E_C9n-','mod-criolla':'1FlHdtIZZvlw2Nw7UPbWnPhmMEOOH7_wy','mod-deptos':'1a7KRCST152peByaWliqukcBlOZhJnbpk','mod-hotel':'1MVB77GekZHGAgtvGTh6C6idM5hXUScq3',
    'obra-O1':'1CTXmKpj-vWYKbqe-1cPoPxt2sc-hS4iq','obra-O2':'1MqG2_iClJifHe3lgvd8H7hnN-Rbostdj','obra-O3':'1Wi05OQ6y-rM2mNi9VM6Gqn43nnw4tkZD','obra-O4':'1RFbnT3mJ8lImsWcudPz0Pt28PtQ6WpQY','obra-O5':'1t7ilcp3QIwNCB1tElTGYlaBifBQgsNqq','obra-O6':'1vIhRS5bQlIEBrvG-BlNVFgDlI1_u4pup','obra-O7':'1FdRYZXBqAQOumJon7Ip-e7skri-Hrj_f','obra-O8':'1bNA_PnzFWrKwFECj5B2V2x9CwG_LX1Mn'},
  prucia:{_:'1KXNmmyM5nyFAM-nMsCLCRQA8CPPeqIsW',portada:'1DEKCAbspQ-exQcG8-pRPtSy6fCXPNZfs',acceso:'1DEKCAbspQ-exQcG8-pRPtSy6fCXPNZfs',lote:'1MStIs375FzinSwEaw6VtDkbv0l8n_4xt',
    'mod-villa':'13iCHW0uGlChuIeX7H69tXmIvjQL-NM5N','mod-pilotes':'1mnKbbarRE_Ak9H90lCGtDTNUYHg6zk0A','mod-criolla':'1EHDKwsFjk7IiUlPDWwgiiADAoEiV3PQa','mod-deptos':'1LBHnfhtPDc0H5JZRy5PWWp8vLoYufdZ-','mod-hotel':'12vPeBeR_Q6-9ZzagGz6yNgMn2oNTGlYH',
    'obra-O1':'1P--T2nmRVO44DUGEOPEnq8mJ6XtLaYTw','obra-O2':'1j0_msJjl9rH3KMtUh5aHkqBrubMGxFKy','obra-O3':'1NPurAcBrIwpdcWJg-XNW7978Q-g_PbC5','obra-O4':'1cid2EfGjd3y-3I47rxOzS-l5mrx3OApX','obra-O5':'1B0rhRcZarRPJGznrBXL7mz-ns8H-pI00','obra-O6':'1Gre5MtmxDXgGNx1bj5GibuPtHzS6A6Y_','obra-O7':'1KF3FRAkvFAeNrqAobRBi1g8pdAZwiOJZ','obra-O8':'16MD7ySd7z_gpBjlcuRzdkacdpiXbYDFW'}};
const PREF={sart:'PE',prucia:'PR'};
const SLOTS=[
  {k:'acceso',cod:'ACCESO',n:'Pantalla de inicio de sesión',d:'01_Portada y acceso',donde:'Fondo del login (se usa la del proyecto Paraíso Escondido)'},
  {k:'portada',cod:'PORTADA',n:'Portada del desarrollo',d:'01_Portada y acceso',donde:'Banner del Resumen de dirección'},
  {k:'mod-villa',cod:'MOD-VILLA',n:'Villa Galería',d:'02_Modelos de vivienda / MOD-VILLA_Villa Galeria',donde:'Catálogo, plano de lotes y «Mi unidad» del propietario'},
  {k:'mod-pilotes',cod:'MOD-PILOTES',n:'Casa Pilotes Laguna',d:'02_Modelos de vivienda / MOD-PILOTES_Casa Pilotes Laguna',donde:'Catálogo, plano de lotes y «Mi unidad»'},
  {k:'mod-criolla',cod:'MOD-CRIOLLA',n:'Casa Criolla',d:'02_Modelos de vivienda / MOD-CRIOLLA_Casa Criolla',donde:'Catálogo, plano de lotes y «Mi unidad»'},
  {k:'mod-deptos',cod:'MOD-DEPTOS',n:'Residencias Bahía',d:'02_Modelos de vivienda / MOD-DEPTOS_Residencias Bahia',donde:'Catálogo, plano de lotes y «Mi unidad»'},
  {k:'mod-hotel',cod:'MOD-HOTEL',n:'Hotel Boutique Ocoro',d:'02_Modelos de vivienda / MOD-HOTEL_Hotel Boutique Ocoro',donde:'Catálogo y galería del propietario'},
  {k:'lote',cod:'LOTE',n:'Lotes y entorno',d:'03_Lotes y entorno',donde:'Tarjeta de lotes del catálogo'},
  ...['O1','O2','O3','O4','O5','O6','O7','O8'].map(o=>({k:'obra-'+o,cod:'OBRA-'+o,n:'Obra '+o,d:'04_Obras y avance / OBRA-'+o,donde:'Ficha de la obra en «Obras y unidades»'}))];
const MAX_POR_ESPACIO=8;
const IMG={};let IMGS_READY=false,ASSETS=null,IMGDB=null,IMG_ERR='';
const imgsDe=(slot,proj)=>(IMG[(proj||D.p?.id||'sart')+'__'+slot]||{}).items||[];
const hasPhoto=(slot,proj)=>imgsDe(slot,proj).length>0;
function photo(slot,alt,proj,idx=0){const it=imgsDe(slot,proj)[idx];return it?`<img class="ph" src="/_blob/${esc(it.id)}" alt="${esc(alt)}" loading="lazy">`:''}
function vis(slot,fallback,alt){return photo(slot,alt)||fallback}
async function initImagenes(){try{IMGDB=await claude.use('db')}catch(_){IMGDB=null}
  try{ASSETS=await claude.use('assets')}catch(_){ASSETS=null}
  if(!IMGDB){IMGS_READY=true;return}
  IMGDB.collection('imagenes').onSnapshot(snap=>{Object.keys(IMG).forEach(k=>delete IMG[k]);snap.docs.forEach(d=>{IMG[d.id]=d.data()});IMGS_READY=true;refreshImgs()},e=>{IMG_ERR=e.code;IMGS_READY=true;refreshImgs()})}
function refreshImgs(){const la=$('#loginPic');if(la)la.innerHTML=vis('acceso',aerialCoast(),'Costa de Sarteneja, Southwinds')
  ;if(S.user&&$('#modal').hidden&&['resumen','comercial','obras','mi','imagenes'].includes(S.view)&&!(S.view==='comercial'&&['imp','agenda','coti'].includes(S.sub.com||'')))go(S.view)}
function slotDeNombre(name){const m=String(name).toUpperCase().match(/^(PE|PR)[_\- ]+(ACCESO|PORTADA|LOTE|MOD-(?:VILLA|PILOTES|CRIOLLA|DEPTOS|HOTEL)|OBRA-O[1-8])(?=[_\-. ]|$)/);if(!m)return null;
  const proj=m[1]==='PE'?'sart':'prucia';const s=SLOTS.find(x=>x.cod===m[2]);return s?{proj,slot:s.k}:null}
const TIPOS_OK=['image/jpeg','image/png','image/webp'];
function dims(file){return new Promise(res=>{const u=URL.createObjectURL(file);const im=new Image();im.onload=()=>{res([im.naturalWidth,im.naturalHeight]);URL.revokeObjectURL(u)};im.onerror=()=>{res([0,0]);URL.revokeObjectURL(u)};im.src=u})}
async function subirArchivos(lista,fijo){// lista: File[], fijo: {proj,slot} o null (asignar por nombre)
  if(!ASSETS||!IMGDB){toast('Este acceso no puede cargar imágenes.');return}
  const log=[];const porDoc={};
  for(const f of lista){const dest=fijo||slotDeNombre(f.name);if(!dest){log.push(['bad',f.name,'El nombre no sigue la convención PE_ o PR_ + código del espacio']);continue}
    if(!TIPOS_OK.includes(f.type)){log.push(['bad',f.name,'Formato no admitido. Use JPG, PNG o WebP']);continue}
    if(f.size>20*1024*1024){log.push(['bad',f.name,'Pesa más de 20 MB. Comprima la imagen']);continue}
    const key=dest.proj+'__'+dest.slot;const actuales=(porDoc[key]||imgsDe(dest.slot,dest.proj)).slice();
    if(actuales.length>=MAX_POR_ESPACIO){log.push(['bad',f.name,`El espacio ya tiene ${MAX_POR_ESPACIO} imágenes. Quite alguna antes de subir otra`]);continue}
    const[w,h]=await dims(f);
    try{const r=await ASSETS.upload(f);actuales.push({id:r.id,nombre:f.name,bytes:r.sizeBytes,w,h,subido:new Date().toISOString()});porDoc[key]=actuales;
      log.push([w&&w<1600?'warn':'ok',f.name,(w&&w<1600?`Cargada, pero mide ${w}×${h} px; se verá poco nítida en pantallas grandes`:`Cargada · ${w}×${h} px`)+` → ${PREF[dest.proj]} ${SLOTS.find(s=>s.k===dest.slot).n}`])}
    catch(e){log.push(['bad',f.name,({too_large:'Supera el límite de 20 MB',unsupported_type:'Formato no admitido',quota_or_state:'El almacenamiento del sistema está lleno',rate_limited:'Demasiadas cargas seguidas; espere un momento'})[e&&e.code]||'No se pudo cargar. Intente de nuevo'])}}
  for(const[key,items] of Object.entries(porDoc)){const[proj,slot]=key.split('__');try{await IMGDB.collection('imagenes').doc(key).set({proj,slot,items})}catch(e){log.push(['bad',key,'La imagen se subió pero no se pudo registrar en el sistema'])}}
  S.imgLog=log;go('imagenes')}
VIEWS.imagenes=()=>{const proj=S.sub.imgProj||D.p.id;const tot=SLOTS.reduce((s,x)=>s+imgsDe(x.k,proj).length,0);const p=PROYECTOS.find(x=>x.id===proj);
  const puede=!!(ASSETS&&IMGDB);
  return `${head('Dirección · data room','Imágenes del sistema',`<a class="btn" href="${DRIVE_ROOT}" target="_blank" rel="noopener">Abrir data room en Drive</a>`)}
  ${!IMGDB?'<div class="alert bad">La base de imágenes no está disponible en este acceso. Verifique la conexión con el servidor de la plataforma para ver y cargar fotos.</div>':''}
  ${IMGDB&&!ASSETS?'<div class="alert info">Puede ver las imágenes cargadas. Solo el Administrador general puede subir o quitar imágenes.</div>':''}
  <div class="panel"><div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:center"><div><h2 style="margin:0">Carga por lote desde el data room</h2><p class="small muted">Descargue la carpeta del proyecto desde Drive y seleccione todas las fotos. Cada archivo se ubica solo según su nombre: <span class="num">PE_MOD-VILLA_01_fachada.jpg</span></p></div>
   <label class="btn primary ${puede?'':'disabled'}" style="${puede?'':'opacity:.45;pointer-events:none'}">Seleccionar fotos<input type="file" id="bulkIn" accept="image/jpeg,image/png,image/webp" multiple hidden></label></div>
   ${S.imgLog?`<div class="tblwrap" style="margin-top:12px"><table><thead><tr><th>Archivo</th><th>Resultado</th></tr></thead><tbody>${S.imgLog.map(([t,n,m])=>`<tr><td>${esc(n)}</td><td style="white-space:normal">${pill(t==='ok'?'Cargada':t==='warn'?'Revisar':'Error',t==='ok'?'var(--ok)':t==='warn'?'var(--warn)':'var(--bad)')} ${esc(m)}</td></tr>`).join('')}</tbody></table></div>`:''}
   <p class="small muted" style="margin-top:10px" id="usage"></p></div>
  <div class="toolbar"><label class="field" style="flex-direction:row;align-items:center;gap:8px">Proyecto<select id="imgProj" style="width:auto">${PROYECTOS.map(x=>`<option value="${x.id}"${x.id===proj?' selected':''}>${PREF[x.id]} · ${esc(x.nombre)}</option>`).join('')}</select></label><span class="muted small">${tot} imágenes cargadas en ${esc(p.nombre)}</span></div>
  <div class="cards">${SLOTS.map(s=>{const its=imgsDe(s.k,proj);return `<article class="card"><div style="aspect-ratio:16/9;background:var(--sunken)">${its.length?photo(s.k,s.n,proj):`<div style="display:grid;place-items:center;height:100%;color:var(--muted);font-size:13px;text-align:center;padding:10px">Sin foto · se muestra la ilustración</div>`}</div>
   <div class="b"><div class="eyebrow">${PREF[proj]}_${s.cod}</div><h3>${esc(s.n)}</h3><p class="small muted">${esc(s.donde)}</p>
   ${its.length?`<div style="display:flex;gap:6px;flex-wrap:wrap">${its.map((it,i)=>`<div style="position:relative;width:64px"><img src="/_blob/${esc(it.id)}" alt="${esc(it.nombre)}" style="width:64px;height:40px;object-fit:cover;border-radius:4px;border:2px solid ${i===0?'var(--sea)':'transparent'}" title="${esc(it.nombre)}">${puede?`<div style="display:flex;gap:2px;margin-top:2px">${i?`<button class="btn ghost" style="padding:0 4px;font-size:10px" data-prin="${s.k}|${i}" title="Usar como principal">★</button>`:''}<button class="btn ghost" style="padding:0 4px;font-size:10px" data-del="${s.k}|${i}" title="Quitar">✕</button></div>`:''}</div>`).join('')}</div>`:''}
   <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:auto"><a class="btn ghost" style="padding:4px 8px" href="https://drive.google.com/drive/folders/${DRIVE[proj][s.k]}" target="_blank" rel="noopener">Carpeta en Drive</a>${puede?`<label class="btn" style="padding:4px 8px">Subir<input type="file" data-up="${s.k}" accept="image/jpeg,image/png,image/webp" multiple hidden></label>`:`<span class="btn" style="padding:4px 8px;opacity:.45;pointer-events:none" aria-disabled="true">Subir</span>`}</div>
   <div class="small muted">${its.length}/${MAX_POR_ESPACIO} · la ★ marca la principal</div></div></article>`}).join('')}</div>`};
AFTER.imagenes=()=>{const proj=S.sub.imgProj||D.p.id;$('#imgProj').onchange=e=>{S.sub.imgProj=e.target.value;S.imgLog=null;go('imagenes')};
  const b=$('#bulkIn');if(b)b.onchange=()=>{const fs=[...b.files];if(fs.length){toast(`Cargando ${fs.length} archivos…`);subirArchivos(fs,null)}};
  $$('[data-up]').forEach(i=>i.onchange=()=>{const fs=[...i.files];if(fs.length){toast(`Cargando ${fs.length} archivos…`);subirArchivos(fs,{proj,slot:i.dataset.up})}});
  $$('[data-prin]').forEach(x=>x.onclick=async()=>{const[slot,i]=x.dataset.prin.split('|');const its=imgsDe(slot,proj).slice();const[it]=its.splice(+i,1);its.unshift(it);try{await IMGDB.collection('imagenes').doc(proj+'__'+slot).set({proj,slot,items:its});toast('Imagen principal actualizada')}catch(_){toast('No se pudo guardar el cambio')}});
  $$('[data-del]').forEach(x=>x.onclick=()=>{const[slot,i]=x.dataset.del.split('|');const it=imgsDe(slot,proj)[+i];
    modal(`<h2>Quitar imagen</h2><p class="small">Se quitará <b>${esc(it.nombre)}</b> de la plataforma para todos los usuarios. El original sigue en el data room de Drive.</p><div style="display:flex;gap:8px"><button class="btn primary" id="okDel">Quitar</button><button class="btn" onclick="closeModal()">Cancelar</button></div>`);
    $('#okDel').onclick=async()=>{const its=imgsDe(slot,proj).filter((_,k)=>k!==+i);try{await IMGDB.collection('imagenes').doc(proj+'__'+slot).set({proj,slot,items:its});await ASSETS.delete(it.id).catch(()=>{});closeModal();toast('Imagen quitada')}catch(_){closeModal();toast('No se pudo quitar la imagen')}}});
  if(ASSETS)ASSETS.list().then(r=>{const u=r.usage;const e=$('#usage');if(e)e.textContent=`Almacenamiento usado: ${nf(u.bytes/1048576,1)} MB de ${nf(u.maxBytes/1048576,0)} MB · ${u.files} de ${u.maxFiles} archivos`}).catch(()=>{})};
