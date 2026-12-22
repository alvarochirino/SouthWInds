// ======================= Gráficos =======================
function niceMax(v){if(v<=0)return 1;const p=10**Math.floor(Math.log10(v));const m=v/p;return(m<=1?1:m<=2?2:m<=2.5?2.5:m<=5?5:10)*p}
function chart({labels,series,w=640,h=240,yfmt=v=>nf(v),stacked=false,ymin=0,yMaxFix=null,refLines=[]}){
  const L=54,R=12,T=12,B=28;const n=labels.length;
  const bars=series.filter(s=>s.type==='bar'),lines=series.filter(s=>s.type!=='bar');
  let mx=0;if(stacked&&bars.length){for(let i=0;i<n;i++)mx=Math.max(mx,sum(bars.map(b=>b.vals[i]||0)))}else bars.forEach(b=>mx=Math.max(mx,...b.vals));
  lines.forEach(l=>mx=Math.max(mx,...l.vals));refLines.forEach(r=>mx=Math.max(mx,r.v));
  const top=yMaxFix??niceMax(mx*1.05);const y=v=>T+(top-v)/(top-ymin)*(h-T-B);const bw=(w-L-R)/n;const x=i=>L+bw*(i+.5);
  let s=`<svg viewBox="0 0 ${w} ${h}" role="img">`;
  for(let k=0;k<=4;k++){const v=ymin+(top-ymin)*k/4;s+=`<line class="ax" x1="${L}" x2="${w-R}" y1="${y(v)}" y2="${y(v)}"/><text x="${L-6}" y="${y(v)+3}" text-anchor="end">${yfmt(v)}</text>`}
  const every=Math.ceil(n/12);labels.forEach((lb,i)=>{if(i%every===0)s+=`<text x="${x(i)}" y="${h-9}" text-anchor="middle">${esc(lb)}</text>`});
  const gw=bw*.7;bars.forEach((b,bi)=>{b.vals.forEach((v,i)=>{let x0,yy,hh;if(stacked){const base=sum(bars.slice(0,bi).map(z=>z.vals[i]||0));x0=x(i)-gw/2;yy=y(base+v);hh=y(base)-y(base+v)}else{const gw2=gw/bars.length;x0=x(i)-gw/2+gw2*bi;yy=y(Math.max(v,0));hh=Math.abs(y(0)-y(v))}
    s+=`<rect x="${x0}" y="${yy}" width="${stacked?gw:gw/bars.length-1}" height="${Math.max(0,hh)}" fill="${b.color}" opacity="${b.op??.9}"><title>${esc(b.name)} · ${esc(labels[i])}: ${yfmt(v)}</title></rect>`})});
  refLines.forEach(r=>{s+=`<line x1="${L}" x2="${w-R}" y1="${y(r.v)}" y2="${y(r.v)}" stroke="${r.color}" stroke-dasharray="5 4" stroke-width="1.5"/><text x="${w-R}" y="${y(r.v)-4}" text-anchor="end" style="fill:${r.color}">${esc(r.label)}</text>`});
  lines.forEach(l=>{const pts=l.vals.map((v,i)=>`${x(i)},${y(v)}`).join(' ');if(l.area)s+=`<polygon points="${x(0)},${y(ymin)} ${pts} ${x(n-1)},${y(ymin)}" fill="${l.color}" opacity=".12"/>`;
    s+=`<polyline points="${pts}" fill="none" stroke="${l.color}" stroke-width="2.5" ${l.dash?'stroke-dasharray="6 4"':''}/>`;const li=n-1;s+=`<circle cx="${x(li)}" cy="${y(l.vals[li])}" r="4" fill="${l.color}"><title>${esc(l.name)}: ${yfmt(l.vals[li])}</title></circle>`});
  return s+'</svg>'}
function legend(items){return `<div class="legend">${items.map(([c,t])=>`<span><i style="background:${c}"></i>${esc(t)}</span>`).join('')}</div>`}
function gauge(v,min,max,lo,hi,unit,label){const W=180,H=110,cx=90,cy=95,r=72;const a=t=>Math.PI*(1-t);const p=t=>[cx+r*Math.cos(a(t)),cy-r*Math.sin(a(t))];const tt=x=>Math.min(1,Math.max(0,(x-min)/(max-min)));
  const arc=(t0,t1,c,wd)=>{const[x0,y0]=p(t0),[x1,y1]=p(t1);return `<path d="M${x0},${y0} A${r},${r} 0 0 1 ${x1},${y1}" fill="none" stroke="${c}" stroke-width="${wd}"/>`};
  const ok=v>=lo&&v<=hi;const[nx,ny]=p(tt(v));
  return `<div class="gauge"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}: ${nf(v,1)} ${unit}">${arc(0,1,'var(--sunken)',14)}${arc(tt(lo),tt(hi),'color-mix(in srgb,var(--ok) 45%,transparent)',14)}<line x1="${cx}" y1="${cy}" x2="${nx}" y2="${ny}" stroke="var(--ink)" stroke-width="3"/><circle cx="${cx}" cy="${cy}" r="6" fill="var(--ink)"/><text x="18" y="${H-2}" style="fill:var(--muted);font:500 10px var(--f-mono)">${min}</text><text x="${W-18}" y="${H-2}" text-anchor="end" style="fill:var(--muted);font:500 10px var(--f-mono)">${max}</text></svg>
  <b style="color:${ok?'var(--ink)':'var(--bad)'}">${nf(v,1)} ${unit}</b><div class="small muted">${esc(label)}</div><div class="small" style="color:${ok?'var(--ok)':'var(--bad)'}">${ok?'En rango':'Fuera de rango'} (${lo}–${hi})</div></div>`}
