// ======================= VISTAS: Administrador =======================
const VIEWS={},AFTER={};
VIEWS.resumen=()=>{const v=vendidas();const r=rentaStats();const pool=D.units.filter(u=>u.pool).length;const occ=r.noches/(pool*D.dias);
  const gen=sum(D.gen),load=sum(D.load),imp=sum(D.imp);const prod=sum(D.agua.map(a=>a.prod[13])),dem=D.demanda[13];
  const al=[];D.obras.forEach(o=>alertasObra(o).forEach(([t,m])=>al.push([t,`<b>${esc(o.n)}</b> · ${esc(m)}`,'obras'])));
  D.presion.filter(z=>z.p<z.lo||z.p>z.hi).forEach(z=>al.push(['bad',`<b>${esc(z.z)}</b> · presión ${nf(z.p,1)} bar fuera del rango ${z.lo}–${z.hi}`,'agua']));
  D.agua.forEach(a=>{const s=plantaStats(a);if(s.estab<ESTAB)al.push(['warn',`<b>${esc(a.n)}</b> · estabilidad de producción ${pct(s.estab,1)} (meta ≥ ${pct(ESTAB)})`,'agua'])});
  const mora=D.units.filter(u=>u.estado==='mora');if(mora.length)al.push(['warn',`<b>${mora.length} unidades en mora</b> · ${usd(sum(mora.map(u=>planDe(u).total)))} en cuotas vencidas`,'finanzas']);
  if(prod<dem)al.push(['bad',`<b>Producción de agua</b> ${nf(prod)} m³ por debajo de la demanda ${nf(dem)} m³`,'agua']);
  return `<div class="hero" style="aspect-ratio:16/5.2">${vis('portada',scene('hotel',{time:'tarde',label:'Vista del desarrollo al atardecer'}),'Portada del desarrollo')}<div class="cap"><div class="eyebrow" style="color:#fde9c8">${esc(D.p.lugar)}</div><h3>${esc(D.p.nombre)} · tablero de dirección</h3></div></div>
  ${head('Dirección general','Resumen del desarrollo')}
  ${kpis([['Unidades vendidas',`${v.length}<span class="muted" style="font-size:15px"> / ${D.units.length}</span>`,`${usd(sum(v.map(u=>u.precio)))} comprometidos`],['Cartera por cobrar',usd(sum(D.units.map(saldoDe))),'capital de planes de pago'],['Ocupación de alquiler',pct(occ),`${pool} unidades en el pool · octubre`],['Reducción de CO₂',nf(mrvTotal())+' t','tCO₂e por año, en monitoreo']])}
  ${kpis([['Generación solar hoy',nf(gen/1000,1)+' MWh',`${pct(1-imp/load)} del consumo cubierto`],['Agua producida ayer',nf(prod)+' m³',`demanda ${nf(dem)} m³`],['Obras en ejecución',D.obras.filter(o=>o.et===4).length,`${usd(sum(D.obras.map(o=>o.monto)))} en cartera de obras`],['Alertas activas',`<span style="color:var(--bad)">${al.length}</span>`,'requieren seguimiento']])}
  <div class="g2"><div class="panel"><h2>Alertas para dirección</h2><div class="stack-list">${al.map(([t,m,v])=>`<div class="alert ${t}"><div style="flex:1">${m}</div><button class="btn ghost" data-go="${v}" style="padding:3px 8px">Ver</button></div>`).join('')||'<p class="muted">Sin alertas.</p>'}</div></div>
  <div class="panel"><h2>Unidades operativas</h2><div class="tblwrap"><table><thead><tr><th>Unidad</th><th class="r">Obras a cargo</th><th class="r">Observaciones</th><th>Módulo</th></tr></thead><tbody>
  ${[['Comercial','comercial'],['Finanzas','finanzas'],['Energía','energia'],['Agua','agua'],['Ambiente','mrv'],['Mantenimiento','obras']].map(([un,vw])=>`<tr><td>${un}</td><td class="r num">${D.obras.filter(o=>o.u===un).length}</td><td class="r num">${D.obras.filter(o=>o.coord[un]==='Observado').length}</td><td><button class="btn ghost" data-go="${vw}" style="padding:3px 8px">Abrir</button></td></tr>`).join('')}</tbody></table></div></div></div>`};
document.addEventListener('click',e=>{const b=e.target.closest('[data-go]');if(b)go(b.dataset.go)});
