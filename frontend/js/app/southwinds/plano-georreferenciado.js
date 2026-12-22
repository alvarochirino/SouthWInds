// ---------- Plano georreferenciado del plan maestro (GeoPackage · UTM 16N EPSG:32616) ----------
const GEO=(()=>{try{return JSON.parse(document.getElementById('geo-data').textContent)}catch(_){return null}})();
const GEOD=id=>GEO&&GEO.dist.find(x=>x.id===id);
const GEO_LY={land:{c:'var(--land)'},lim:{c:'none',s:'var(--muted)',dash:'10 6',w:1.2},urb:{c:'color-mix(in srgb,var(--muted) 30%,var(--land))',s:'var(--muted)',w:.6},cost:{c:'none',s:'var(--navy)',w:1.4},
  agua:{c:'color-mix(in srgb,var(--d2) 45%,var(--water))',s:'var(--d2)',w:.6},av:{c:'color-mix(in srgb,var(--d4) 28%,var(--land))',s:'color-mix(in srgb,var(--d4) 60%,transparent)',w:.4},
  golf:{c:'color-mix(in srgb,var(--d8) 45%,var(--land))',s:'var(--d8)',w:.4},lsw:{c:'color-mix(in srgb,var(--surface) 70%,transparent)',s:'var(--navy)',w:.45},
  arc:{c:'color-mix(in srgb,var(--d3) 22%,var(--surface))',s:'var(--d3)',w:.45},maya:{c:'color-mix(in srgb,var(--d5) 28%,var(--surface))',s:'var(--d5)',w:.45},
  vero:{c:'color-mix(in srgb,var(--d1) 22%,var(--surface))',s:'var(--d1)',w:.45},hot:{c:'none',s:'var(--gold)',w:1.1}};
S.geoL=S.geoL||{lim:true,urb:true,cost:true,agua:true,av:true,golf:true,lsw:true,arc:true,maya:true,vero:true,hot:true};S.geoV=S.geoV||{};
// Lon/lat WGS84 → UTM 16N (para puntos GNSS y obras)
function toUTM(lon,lat){const a=6378137,f=1/298.257223563,k0=.9996,e2=f*(2-f),ep2=e2/(1-e2),l0=-87*Math.PI/180,p=lat*Math.PI/180,l=lon*Math.PI/180;
  const N=a/Math.sqrt(1-e2*Math.sin(p)**2),T=Math.tan(p)**2,C=ep2*Math.cos(p)**2,A=Math.cos(p)*(l-l0);
  const M=a*((1-e2/4-3*e2*e2/64-5*e2**3/256)*p-(3*e2/8+3*e2*e2/32+45*e2**3/1024)*Math.sin(2*p)+(15*e2*e2/256+45*e2**3/1024)*Math.sin(4*p)-(35*e2**3/3072)*Math.sin(6*p));
  const x=k0*N*(A+(1-T+C)*A**3/6+(5-18*T+T*T+72*C-58*ep2)*A**5/120)+500000;
  const y=k0*(M+N*Math.tan(p)*(A*A/2+(5-T+9*C+4*C*C)*A**4/24+(61-58*T+T*T+600*C-330*ep2)*A**6/720));return[x,y]}
const gxy=(lon,lat)=>{const[x,y]=toUTM(lon,lat);return[x-GEO.o[0],GEO.o[1]-y]};
function geoFit(ids){const ds=GEO.dist.filter(d=>!ids||ids.includes(d.id));if(!ds.length)return[0,0,GEO.w,GEO.h];
  let x0=Math.min(...ds.map(d=>d.bb[0])),y0=Math.min(...ds.map(d=>d.bb[1])),x1=Math.max(...ds.map(d=>d.bb[0]+d.bb[2])),y1=Math.max(...ds.map(d=>d.bb[1]+d.bb[3]));
  const m=Math.max(x1-x0,y1-y0)*.12+150;x0-=m;y0-=m;x1+=m;y1+=m;const R=GEO.w/GEO.h;let w=x1-x0,h=y1-y0;if(w/h<R){const nw=h*R;x0-=(nw-w)/2;w=nw}else{const nh=w/R;y0-=(nh-h)/2;h=nh}return[x0,y0,w,h]}
function geoPtPos(p,i){if(p.d&&GEOD(p.d)){const d=GEOD(p.d);const k=i%7+1,a=k*2.4;const r=Math.min(d.bb[2],d.bb[3])*.14*(1+(k%3)*.35);return[d.lab[0]+Math.cos(a)*r,d.lab[1]+Math.sin(a)*r]}
  if(p.lon!=null)return gxy(p.lon,p.lat);const g=GEOD('D2');return[g.lab[0]+120,g.lab[1]+260]}
function mapSvg({fill,sel,points,key='gh'}){if(!GEO)return '<p class="muted small">Plano no disponible.</p>';
  const v=S.geoV[key]||(S.geoV[key]=sel&&GEOD(sel)?geoFit([sel]):geoFit());const L=S.geoL;
  let s=`<div class="geotools"><div class="dsel geoly" role="group" aria-label="Capas">${GEO.layers.filter(l=>l.id!=='land').map(l=>`<button type="button" data-gly="${l.id}" aria-pressed="${!!L[l.id]}" title="${esc(l.src)}"><i class="dchip" style="background:${GEO_LY[l.id].c==='none'?GEO_LY[l.id].s:GEO_LY[l.id].c};outline:1px solid ${GEO_LY[l.id].s||'transparent'}"></i>${esc(l.n.split(' (')[0])}</button>`).join('')}</div>
   <div class="geozoom"><button type="button" data-gz="in" aria-label="Acercar">+</button><button type="button" data-gz="out" aria-label="Alejar">−</button><button type="button" data-gz="fit" aria-label="Encuadrar el plan maestro">⤢</button></div></div>
  <div class="geowrap" data-geokey="${key}"><svg class="geosvg" viewBox="${v.map(n=>n.toFixed(1)).join(' ')}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Plano georreferenciado del plan maestro Southwinds" style="--u:${(v[2]/760).toFixed(3)}">
   <rect x="-20000" y="-20000" width="${GEO.w+40000}" height="${GEO.h+40000}" fill="var(--water)"/>`;
  GEO.layers.forEach(l=>{const st=GEO_LY[l.id];s+=`<path data-ly="${l.id}" d="${l.d}" fill="${st.c}" ${st.s?`stroke="${st.s}" stroke-width="${st.w}"`:''} ${st.dash?`stroke-dasharray="${st.dash}"`:''} fill-rule="evenodd" vector-effect="non-scaling-stroke" style="${l.id!=='land'&&!L[l.id]?'display:none':''}"><title>${esc(l.n)} · ${nf(l.count)} elementos${l.ha?' · '+nf(l.ha,1)+' ha':''}</title></path>`});
  GEO.dist.forEach(g=>{const d=distOf(g.id);if(!d)return;s+=`<path class="dz geodz${sel===g.id?' sel':''}" data-dz="${g.id}" tabindex="0" role="button" aria-label="${esc(g.id+' '+d.nombre)}" d="${g.d}" fill="${fill(d)}" vector-effect="non-scaling-stroke"><title>${esc(g.id+' · '+d.nombre)} · ${nf(g.ha,1)} ha en el plano</title></path>`});
  GEO.dist.forEach(g=>{s+=`<text class="geolab" x="${g.lab[0]}" y="${g.lab[1]}" text-anchor="middle">${esc(g.id)}</text>`});
  (SW.gcp||[]).forEach(p=>{const[x,y]=gxy(p[2],p[1]);s+=`<circle class="gcp geopt" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" style="r:calc(var(--u)*2.6px)"><title>${esc(p[0])} · punto GNSS · ${p[1].toFixed(5)}, ${p[2].toFixed(5)}</title></circle>`});
  (points||[]).forEach((p,i)=>{const[x,y]=geoPtPos(p,i);s+=`<g data-pt="${esc(p.id)}" style="cursor:pointer"><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" style="r:calc(var(--u)*6px)" fill="${p.c}" stroke="var(--surface)" stroke-width="2" vector-effect="non-scaling-stroke"><title>${esc(p.t)}</title></circle></g>`});
  s+=`</svg><div class="geonorth" aria-hidden="true"><svg viewBox="-10 -18 20 36"><path d="M0,-16 L6,4 L0,0 L-6,4Z" fill="currentColor"/><text y="16" text-anchor="middle">N</text></svg></div><div class="geoscale"><i></i><span></span></div><div class="geocrs">UTM 16N · EPSG:32616</div></div>`;
  return s}
function geoScale(wrap){const svg=wrap.querySelector('.geosvg');const vb=svg.viewBox.baseVal;const pxw=svg.clientWidth||1;const k=Math.min(pxw/vb.width,svg.clientHeight/vb.height)||pxw/vb.width;
  const target=110/k;const nice=[50,100,200,250,500,1000,2000,2500,5000].find(n=>n>=target*.6)||5000;const el=wrap.querySelector('.geoscale');el.querySelector('i').style.width=(nice*k).toFixed(0)+'px';el.querySelector('span').textContent=nice>=1000?nf(nice/1000,nice%1000?1:0)+' km':nice+' m';
  svg.style.setProperty('--u',(vb.width/760).toFixed(3))}
function bindMap(root,onPick){const wrap=root.querySelector('.geowrap');if(!wrap)return;const key=wrap.dataset.geokey;const svg=wrap.querySelector('.geosvg');
  const setV=v=>{const mw=200,MW=GEO.w*1.6;v[2]=Math.max(mw,Math.min(MW,v[2]));v[3]=v[2]*GEO.h/GEO.w;S.geoV[key]=v;svg.setAttribute('viewBox',v.map(n=>n.toFixed(1)).join(' '));geoScale(wrap)};
  const cur=()=>{const b=svg.viewBox.baseVal;return[b.x,b.y,b.width,b.height]};
  const zoom=(f,cx,cy)=>{const v=cur();if(cx==null){cx=v[0]+v[2]/2;cy=v[1]+v[3]/2}const nw=Math.max(200,Math.min(GEO.w*1.6,v[2]*f));const r=nw/v[2];setV([cx-(cx-v[0])*r,cy-(cy-v[1])*r,nw,v[3]*r])};
  const toSvg=(ex,ey)=>{const pt=svg.createSVGPoint();pt.x=ex;pt.y=ey;const m=svg.getScreenCTM();return m?pt.matrixTransform(m.inverse()):{x:0,y:0}};
  root.querySelectorAll('[data-gz]').forEach(b=>b.onclick=()=>{const z=b.dataset.gz;if(z==='in')zoom(.6);else if(z==='out')zoom(1/.6);else setV(geoFit())});
  root.querySelectorAll('[data-gly]').forEach(b=>b.onclick=()=>{const k=b.dataset.gly;S.geoL[k]=!S.geoL[k];b.setAttribute('aria-pressed',S.geoL[k]);root.querySelectorAll(`[data-ly="${k}"]`).forEach(p=>p.style.display=S.geoL[k]?'':'none')});
  svg.addEventListener('wheel',e=>{e.preventDefault();const p=toSvg(e.clientX,e.clientY);zoom(e.deltaY>0?1.18:1/1.18,p.x,p.y)},{passive:false});
  let drag=null,moved=false;svg.addEventListener('pointerdown',e=>{if(e.button!==0)return;drag={x:e.clientX,y:e.clientY,v:cur()};moved=false});
  svg.addEventListener('pointermove',e=>{if(!drag)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(!moved&&Math.hypot(dx,dy)<4)return;if(!moved){moved=true;try{svg.setPointerCapture(e.pointerId)}catch(_){}}svg.classList.add('grab');const k=drag.v[2]/svg.clientWidth*Math.max(1,(drag.v[3]/drag.v[2])/(svg.clientHeight/svg.clientWidth));setV([drag.v[0]-dx*k,drag.v[1]-dy*k,drag.v[2],drag.v[3]])});
  const up=()=>{drag=null;svg.classList.remove('grab')};svg.addEventListener('pointerup',up);svg.addEventListener('pointercancel',up);
  svg.addEventListener('dblclick',e=>{const p=toSvg(e.clientX,e.clientY);zoom(.5,p.x,p.y)});
  svg.querySelectorAll('[data-dz]').forEach(c=>{const pick=()=>{if(moved)return;const id=c.dataset.dz;if(S.ctx.dist!==id)S.geoV[key]=geoFit([id]);else S.geoV[key]=geoFit();onPick(id)};c.addEventListener('click',pick);c.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();pick()}}});
  requestAnimationFrame(()=>geoScale(wrap));window.addEventListener('resize',()=>wrap.isConnected&&geoScale(wrap))}
function geoCapas(){if(!GEO)return '';const L=GEO.layers.filter(l=>l.id!=='land');
  return `<div class="panel"><h2>Capas del plano georreferenciado</h2><p class="small muted" style="margin:-6px 0 10px">Archivos GeoPackage del plan maestro, sistema UTM zona 16N (EPSG:32616). Toque una capa en el mapa para mostrarla u ocultarla.</p>
  <div class="tblwrap"><table><thead><tr><th>Capa</th><th>Grupo</th><th class="r">Elementos</th><th class="r">Superficie</th><th class="wrap">Archivo de origen</th></tr></thead><tbody>${L.map(l=>`<tr><td><i class="dchip" style="background:${GEO_LY[l.id].c==='none'?GEO_LY[l.id].s:GEO_LY[l.id].c};outline:1px solid ${GEO_LY[l.id].s||'transparent'};margin-right:6px"></i>${esc(l.n)}</td><td class="small">${l.grp==='ctx'?'Contexto':'Plan maestro'}</td><td class="r num">${nf(l.count)}</td><td class="r num">${l.kind==='line'?'línea':l.id==='lim'?'recorte del visor':nf(l.ha,1)+' ha'}</td><td class="wrap small">${esc(l.src)}</td></tr>`).join('')}</tbody></table></div></div>
  <div class="panel"><h2>Distritos: plano frente a Data Room</h2><div class="tblwrap"><table><thead><tr><th>Distrito</th><th class="wrap">Nombre en el plano</th><th class="r">Plano (ha)</th><th class="r">Plano (ac)</th><th class="r">Data Room (ac)</th><th class="r">Diferencia</th><th>Centroide</th></tr></thead><tbody>${GEO.dist.map(g=>{const d=distOf(g.id);const df=d?(g.ac-d.area_ac)/d.area_ac:0;return `<tr><td>${dtag(g.id)} ${esc(d?d.corto:'')}</td><td class="wrap small">${esc(g.nombre_plano)}</td><td class="r num">${nf(g.ha,1)}</td><td class="r num">${nf(g.ac,1)}</td><td class="r num">${d?nf(d.area_ac,1):'—'}</td><td class="r num" style="color:${Math.abs(df)>.1?'var(--bad)':'var(--ok)'}">${df>=0?'+':''}${pct(df,0)}</td><td class="num small">${g.lonlat[1].toFixed(4)}, ${g.lonlat[0].toFixed(4)}</td></tr>`}).join('')}<tr><td>${dtag('RN')} Reserva</td><td class="wrap small muted" colspan="6">Sin polígono en el archivo de distritos: se mantiene la superficie del Data Room (${nf(distOf('RN')?distOf('RN').area_ac:0,1)} ac).</td></tr></tbody></table></div>
  <p class="note" style="margin-top:8px">Las superficies del plano se calculan sobre la geometría UTM y coinciden con el campo «Sup» del archivo. Diferencias mayores al 10% frente al Data Room deben conciliarse antes de usar las cifras en FOS, FOT y presupuesto por superficie.</p></div>`}
