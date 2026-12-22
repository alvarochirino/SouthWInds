// =====================================================================
// MÓDULOS INTEGRADOS SOUTHWINDS (M1–M5) · Portal · Búsqueda global
// Fuente de datos: Visor Southwinds GEOHABITAT v3 (estado al 29-09-2026) y paquete southwinds-dataroom v1.
// =====================================================================
const SW=JSON.parse(document.getElementById('sw-data').textContent);
const EXT={
  visor:['https://claude.ai/artifact/4ZaJeqpP4rrZ9DWQGYE6rP','Visor Southwinds GEOHABITAT','11 pestañas, reportes PDF y publicación del visor'],
  dataroom:['https://claude.ai/artifact/7jCXoC6Cvkp2Qf4n9p8M6k','Southwinds Data Room','registro documental, BOQ, cronograma, contratos E01–E09'],
  manual:['https://claude.ai/artifact/8FRsEmDDH1qRraeNygq9Gv','Manual del Data Room','guía de uso del repositorio técnico'],
  op5:['https://claude.ai/artifact/K3JRG27EiunnHqUExSbzTc','Obras Públicas · v5 multiusuario','base compartida, gobernanza y roles reales'],
  op6:['https://claude.ai/artifact/AiP5Zs7g36zotiunDHqxCY','Obras Públicas · v6 PostgreSQL/PostGIS','reglas SQL, RLS, triggers y planillado'],
  opm:['https://claude.ai/artifact/BkMoy9aaght279ojZrLSdg','Obras Públicas · modelo de datos','7 esquemas, 48 tablas, diccionario'],
  cuo:['https://claude.ai/artifact/9PCRZdqzWCzoWY583xs7U9','CUO Digital','motor de parámetros, volumen 3D y matriz normativa'],
  hw:['https://claude.ai/artifact/EXFfjNzFidqP7ZoqswTaez','Southwinds H&W · programa e índices','45,4 ha, escenarios, tipologías y volumetría'],
  obs:['https://claude.ai/artifact/6FZieJRpY7G7zxBNKp7Dgq','Observatorio Urbano de Yacuiba','45 indicadores, puntaje 0–100, financiamiento climático'],
  cons:['https://claude.ai/artifact/WVumYAHirmRymCHoVN8pck','Consola GEOHABITAD Yacuiba','base conjunta, MRV unificado e interoperabilidad'],
  clima:['https://claude.ai/artifact/7psB648PUDh6xj2pQ3Tqa7','Especificación · módulo de cambio climático','esquema clima, taxonomías y roles MRV']};
const extA=(k,label)=>`<a class="btn" href="${EXT[k][0]}" target="_blank" rel="noopener">${esc(label||'Abrir '+EXT[k][1])} ↗</a>`;
const DVAR={D1:'--d1',D2:'--d2',D3:'--d3',D4:'--d4',D5:'--d5',D6:'--d6',D7:'--d7',D8:'--d8',RN:'--drn',GEN:'--muted'};
const dcol=id=>`var(${DVAR[id]||'--muted'})`;
const distOf=id=>SW.distritos.find(d=>d.id===id)||{id,corto:id==='GEN'?'General':id,nombre:id};
const DSEL=()=>S.ctx.dist?SW.distritos.filter(d=>d.id===S.ctx.dist):SW.distritos;
const dtag=id=>`<span class="dtag" style="background:${dcol(id)}">${esc(id)}</span>`;
const wavg=(arr,f,w)=>{const W=sum(arr.map(w));return W?sum(arr.map(x=>f(x)*w(x)))/W:0};
const stObra=(f,p)=>{const g=f-p;return g>=-3?['s-ok','En plazo']:g>=-10?['s-warn','Atraso leve']:['s-bad','Atraso crítico']};
const stTag=([c,l])=>`<span class="state ${c}">${esc(l)}</span>`;
const sTag=t=>`<span class="tagd" title="${({V:'verificado',D:'derivado de documentos',E:'estimado / demostración',P:'propuesta',TBV:'por validar'})[t]||''}">[${t}]</span>`;
async function saveFile(name,data,ok){let dl=null;try{dl=await claude.use('downloads')}catch(_){}
  if(!dl){toast('Este navegador no permite descargar archivos.');return}
  try{await dl.save({filename:name,data});toast(ok||'Archivo listo')}catch(e){toast(e&&e.code==='declined'?'Descarga cancelada':'No se pudo preparar el archivo')}}
async function sha256(file){const b=await file.arrayBuffer();const h=await crypto.subtle.digest('SHA-256',b);return [...new Uint8Array(h)].map(x=>x.toString(16).padStart(2,'0')).join('')}
function fakeHash(seed){const r=rng(seed*7919+13);let s='';for(let i=0;i<64;i++)s+='0123456789abcdef'[Math.floor(r()*16)];return s}
