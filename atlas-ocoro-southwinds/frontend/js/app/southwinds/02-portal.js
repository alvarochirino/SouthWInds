// =========================== PORTAL ===========================
const MOD_INFO={
  resumen:{d:'Tablero de dirección del desarrollo comercial: ventas, cartera, ocupación, energía, agua y alertas.',k:()=>[`${vendidas().length}/${D.units.length}`,'unidades vendidas']},
  imagenes:{d:'Fotos del data room ubicadas automáticamente por nombre en todas las pantallas.',k:()=>[String(Object.values(IMG).reduce((s,x)=>s+(x.items||[]).length,0)),'imágenes cargadas']},
  comercial:{d:'Catálogo, plano de lotes, embudo, cotizador, agenda de visitas e importación de lotes.',k:()=>[String(D.units.filter(u=>u.estado==='disponible').length),'unidades disponibles']},
  alquiler:{d:'Calendario de renta corta, 6 canales y liquidación a propietarios.',k:()=>{const r=rentaStats();return[pct(r.noches/(D.units.filter(u=>u.pool).length*D.dias)),'ocupación del mes']}},
  geohabitat:{d:'Avance territorial, físico, financiero y comercial de los 8 distritos y la reserva según el ciclo GEOHABITAT.',k:()=>[pct(wavg(SW.distritos,d=>d.fisico,d=>d.presupuesto_musd)/100),'avance físico ponderado'],al:()=>SW.distritos.filter(d=>d.fisico-d.programado<-3).length},
  obras:{d:'Obras del desarrollo comercial con documentos por etapa y matriz de coordinación.',k:()=>[String(D.obras.length),'obras en cartera'],al:()=>D.obras.reduce((s,o)=>s+alertasObra(o).filter(a=>a[0]==='bad').length,0)},
  gestionobras:{d:'Registro, expedientes E01–E09, documentos con huella, avance validado, contratos, pólizas y curva S.',k:()=>[usd(sum(GO.obras.map(o=>o.monto)))+' M','cartera de obras P1–P7'],al:()=>goAlertas().filter(a=>a[0]==='bad').length},
  dataroom:{d:'Repositorio técnico del plan maestro: documentos A0–A7 por distrito, paquetes y alertas.',k:()=>[nf(SW.dataroom.totales.documentos),'documentos registrados'],al:()=>SW.dataroom.totales.alertas_abiertas},
  urbano:{d:'Parámetros constructivos por distrito, calculadora del predio y matriz normativa Belize/Southwinds.',k:()=>[nf(sum(SW.dataroom.distritos.map(d=>d.indicadores.construida_m2||0))),'m² construidos planificados']},
  finanzas:{d:'Flujo de caja, cartera, indicadores financieros y recuperación de la inversión.',k:()=>[usd(sum(D.units.map(saldoDe))),'cartera por cobrar']},
  conta:{d:'Libro de cargos, conciliación por medio de pago y registro de cobros.',k:()=>[String(D.cargos.filter(c=>c.est!=='Pagado').length),'cargos por cobrar']},
  energia:{d:'Generación solar, baterías, balance de red y medición por unidad.',k:()=>[nf(sum(D.gen)/1000,1)+' MWh','generación de hoy']},
  agua:{d:'Plantas de ósmosis inversa, presión de red, reservorios y distribución.',k:()=>[nf(sum(D.agua.map(a=>a.prod[13])))+' m³','producción de ayer']},
  mrv:{d:'Reducción y captura de CO₂ con metodología, factor y etapa de verificación.',k:()=>[nf(mrvTotal())+' t','tCO₂e por año']},
  respaldos:{d:'Indicadores de agua y clima, preparación para financiamiento, MRV y evidencias verificables.',k:()=>[nf(prepScore(),0)+'%','preparación para financiamiento'],al:()=>INDS.filter(i=>scoreOf(i)!=null&&scoreOf(i)<40).length},
  mi:{d:'Ficha de su unidad, plan de pagos e ingreso de alquiler.',k:()=>[myU().id,'su unidad']},cuenta:{d:'Cuotas, recibos y cargos del mes.',k:()=>[String(myCargos().filter(c=>c.est!=='Pagado').length),'cargos pendientes']},
  consumos:{d:'Energía y agua de su casa, origen solar y presión de su calle.',k:()=>[nf(myU().kwh)+' kWh','energía de septiembre']},renta:{d:'Calendario de su unidad y liquidación por reserva.',k:()=>[usd(rentaStats(b=>b.unit===D.ownerUnit).neto),'neto de octubre']},
  servicios:{d:'Servicios para su casa, con cargo a su estado de cuenta.',k:()=>[String(SERV_CONDO.length),'servicios disponibles']}};
function saludo(){const h=new Date().getHours();return h<12?'Buenos días':h<19?'Buenas tardes':'Buenas noches'}
function alertasTransversales(){const a=[];goAlertas().filter(x=>x[0]==='bad').slice(0,3).forEach(x=>a.push(['bad',x[1],'gestionobras']));
  SW.distritos.filter(d=>d.fisico-d.programado<-10).forEach(d=>a.push(['bad',`<b>${d.id} ${esc(d.corto)}</b> · atraso crítico: físico ${d.fisico}% frente a ${d.programado}% programado`,'geohabitat']));
  if(SW.dataroom.totales.alertas_abiertas)a.push(['warn',`<b>Data Room</b> · ${SW.dataroom.totales.alertas_abiertas} alertas técnicas abiertas`,'dataroom']);
  const crit=INDS.filter(i=>scoreOf(i)!=null&&scoreOf(i)<40);if(crit.length)a.push(['warn',`<b>Respaldos climáticos</b> · ${crit.length} indicadores bajo el umbral aceptable (${crit.map(i=>i.c).join(', ')})`,'respaldos']);
  D.obras.forEach(o=>alertasObra(o).filter(x=>x[0]==='bad').slice(0,1).forEach(([t,m])=>a.push([t,`<b>${esc(o.n)}</b> · ${esc(m)}`,'obras'])));return a}
VIEWS.portal=()=>{const u=S.user,rm=ROLE_META[u.rol];const allowed=NAV[u.rol].flatMap(g=>g[1].map(x=>x[0]));
  const al=u.rol==='prop'?[]:alertasTransversales().filter(x=>allowed.includes(x[2])).slice(0,6);
  const groups=NAV[u.rol].map(([g,items])=>[g,items.filter(([k])=>k!=='portal')]).filter(g=>g[1].length);
  const extKeys={geohabitat:['visor'],dataroom:['dataroom','manual'],gestionobras:['op5','op6','opm'],urbano:['cuo','hw'],respaldos:['obs','cons','clima']};
  const ext=[...new Set(allowed.flatMap(k=>extKeys[k]||[]))];
  return `<div class="phero"><div><div class="eyebrow">${saludo()} · ${esc(rm.badge)}</div><h1>${esc(u.rol==='prop'?u.nombre.split(' ')[0]:u.nombre)}</h1><p>${esc(u.rol==='prop'?'Su propiedad en '+D.p.nombre+', con pagos, consumos y alquiler en un solo lugar.':'Southwinds Integrated Development · '+rm.desc+'. Cada tarjeta abre su módulo; los indicadores se actualizan con los datos de la plataforma.')}</p></div>
   ${u.rol==='prop'?'':`<div class="facts"><div>${nf(SW.distritos.length)}<small>distritos y reserva</small></div><div>US$${nf(SW.finanzas.programa_total)} M<small>programa de inversión</small></div><div>${SW.meta.corte.split('-').reverse().join('-')}<small>corte de datos</small></div></div>`}</div>
  ${al.length?`<div class="panel"><h2 style="font-size:18px">Alertas que requieren seguimiento</h2><div class="stack-list">${al.map(([t,m,v])=>`<div class="alert ${t}"><div style="flex:1">${m}</div><button class="btn ghost" data-go="${v}" style="padding:3px 8px">Ver</button></div>`).join('')}</div></div>`:''}
  ${groups.map(([g,items])=>`<div class="mgroup"><div class="eyebrow">${esc(g)}</div><div class="mcards">${items.map(([k,l])=>{const inf=MOD_INFO[k]||{d:'',k:()=>['','']};let kv=['',''];try{kv=inf.k()}catch(_){}const n=inf.al?inf.al():0;
    return `<button class="mcard" data-go="${k}"><span class="mh"><span class="mi"><svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg></span><span style="min-width:0;display:block"><span class="h3">${esc(l)}</span>${isRO(k)?'<span class="tagro">Solo lectura</span>':''}</span></span><span class="p">${esc(inf.d)}</span><span class="mk"><span><b>${esc(kv[0])}</b><small>${esc(kv[1])}</small></span>${n?stTag(['s-bad',n+' alertas']):stTag(['s-ok','Al día'])}</span></button>`}).join('')}</div></div>`).join('')}
  ${ext.length?`<div class="mgroup"><div class="eyebrow">Plataformas originales enlazadas · abren en pestaña nueva</div><div class="extl">${ext.map(k=>`<a href="${EXT[k][0]}" target="_blank" rel="noopener"><div><b>${esc(EXT[k][1])}</b><small>${esc(EXT[k][2])}</small></div><span class="ar">↗</span></a>`).join('')}</div></div>`:''}`};
