// ---------- Búsqueda global ----------
function gIndex(){const allowed=NAV[S.user.rol].flatMap(g=>g[1].map(x=>x[0]));const it=[];const can=v=>allowed.includes(v);
  NAV[S.user.rol].forEach(([g,its])=>its.forEach(([k,l])=>it.push(['Módulo',l,g,()=>go(k)])));
  if(can('geohabitat'))SW.distritos.forEach(d=>it.push(['Distrito',d.id+' · '+d.nombre,d.entidad,()=>{S.sub.gh='terr';S.ctx.dist=d.id;buildShell();go('geohabitat')}]));
  if(can('gestionobras'))GO.obras.forEach(o=>it.push(['Obra',o.id+' · '+o.n,ETP9[o.et],()=>{S.sub.go='exp';S.sub.goObra=o.id;go('gestionobras')}]));
  if(can('obras'))D.obras.forEach(o=>it.push(['Obra',o.n,D.p.nombre,()=>{S.sub.obra=o.id;go('obras')}]));
  if(can('comercial'))D.units.forEach(u=>it.push(['Lote',u.id+' · '+(u.modelo?MODELOS[u.modelo].nombre:'Lote'),ST[u.estado].l,()=>{S.sub.com='plano';S.sel=u.id;go('comercial')}]));
  if(can('respaldos'))INDS.forEach(i=>it.push(['Indicador',i.c+' · '+i.n,i.f,()=>{S.sub.rs='bib';go('respaldos')}]));
  if(can('urbano'))REGLAS.forEach(r=>it.push(['Regla',r[0]+' · '+r[1],r[3],()=>{S.sub.ur='reglas';go('urbano')}]));return it}
let GIX=[];
$('#gq').addEventListener('input',e=>{const q=e.target.value.trim().toLowerCase();const R=$('#gres');if(q.length<2||!S.user){R.hidden=true;return}
  const norm=s=>s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'');const qq=norm(q);GIX=gIndex().filter(x=>norm(x[1]+' '+x[2]).includes(qq)).slice(0,12);
  R.innerHTML=GIX.length?GIX.map((x,i)=>`<button data-gi="${i}"><span class="k">${esc(x[0])}</span><span>${esc(x[1])}</span><small>${esc(x[2])}</small></button>`).join(''):'<p class="small muted" style="padding:8px 10px">Sin resultados para su perfil.</p>';R.hidden=false});
$('#gres').addEventListener('click',e=>{const b=e.target.closest('[data-gi]');if(!b)return;const x=GIX[+b.dataset.gi];$('#gres').hidden=true;$('#gq').value='';x[3]()});
$('#gq').addEventListener('keydown',e=>{if(e.key==='Escape'){$('#gres').hidden=true;e.target.blur()}if(e.key==='Enter'&&GIX[0]){e.preventDefault();$('#gres').hidden=true;$('#gq').value='';GIX[0][3]()}});
document.addEventListener('click',e=>{if(!e.target.closest('#gsearch'))$('#gres').hidden=true});
