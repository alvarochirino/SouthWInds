// ---------- Enlaces comercial ↔ obra ----------
const PROY_DIST={sart:'D7'};
function linkDist(){const id=PROY_DIST[D.p.id];if(!id||!S.user||!NAV[S.user.rol].some(g=>g[1].some(x=>x[0]==='geohabitat')))return '';const d=distOf(id);
  return `<div class="alert info" style="margin-top:10px"><div style="flex:1"><b>${d.id} · ${esc(d.corto)}</b> · avance físico ${d.fisico}% (programado ${d.programado}%) · paquetes ${esc(d.paquetes||'—')}</div><button class="btn ghost" data-godist="${d.id}" style="padding:3px 8px">Ver avance</button></div>`}
document.addEventListener('click',e=>{const b=e.target.closest('[data-godist]');if(!b)return;S.sub.gh='terr';S.ctx.dist=b.dataset.godist;buildShell();go('geohabitat')});
