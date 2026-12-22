// ---------- Importación masiva de lotes (plantilla importarLotes) ----------
const IMP_COLS=['codigo_zona','numero_lote','manzano','superficie','latitud','longitud'];
const IMP_EJEMPLO=`codigo_zona,numero_lote,manzano,superficie,latitud,longitud
Z-7,1,7,344.98,18.35412,-88.14520
Z-7,2,7,343.45,18.35418,-88.14495
Z-7,3,7,234.45,18.35425,-88.14470
Z-7,4,7,344.98,18.35431,-88.14446
Z-7,5,7,-12,18.35437,-88.14421
Z-7,4,7,300.00,18.35443,-88.14397
Z-8,6,8,410.20,,
Z-8,7,8,395.00,18.35460,-88.14350`;
function comImp(){return `<div class="g2"><div class="panel"><h2>Pegar datos</h2><p class="small muted">Use la plantilla del repositorio (importarLotes.xlsx) con las columnas <span class="num">${IMP_COLS.join(', ')}</span>. Puede copiar las filas desde Excel separadas por coma o tabulación.</p>
  <textarea id="impTxt" rows="11" style="font:12px var(--f-mono);margin-top:10px" aria-label="Datos de lotes">${IMP_EJEMPLO}</textarea>
  <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap"><button class="btn" id="btnVal">Validar</button><button class="btn primary" id="btnImp" disabled>Importar lotes válidos</button></div></div>
  <div class="panel"><h2>Validación</h2><div id="impRes"><p class="muted small">Pulse «Validar» para revisar cada fila antes de importar.</p></div></div></div>
  <div class="panel"><h2>Lotes importados en esta sesión</h2>${D.importados.length?`<div class="tblwrap"><table><thead><tr>${IMP_COLS.map(c=>`<th>${c}</th>`).join('')}<th class="r">Precio de lista</th></tr></thead><tbody>${D.importados.map(l=>`<tr><td>${esc(l.codigo_zona)}</td><td class="num">${l.numero_lote}</td><td class="num">${l.manzano}</td><td class="num">${nf(l.superficie,2)} m²</td><td class="num">${l.latitud??'—'}</td><td class="num">${l.longitud??'—'}</td><td class="r num">${usd(l.superficie*D.p.m2)}</td></tr>`).join('')}</tbody></table></div><p class="small muted" style="margin-top:8px">Precio de lista = superficie × ${usd(D.p.m2)}/m² de la zona. Los lotes con coordenadas se ubican en el plano al cargar la planimetría DWG del proyecto.</p>`:'<p class="muted small">Aún no hay lotes importados.</p>'}</div>`}
function parseImp(txt){const lines=txt.trim().split(/\r?\n/).filter(Boolean);if(!lines.length)return{rows:[],err:'No hay datos.'};const sep=lines[0].includes('\t')?'\t':',';const head=lines[0].split(sep).map(s=>s.trim().toLowerCase());
  const hasHead=head[0]==='codigo_zona';if(hasHead&&IMP_COLS.some((c,i)=>head[i]!==c))return{rows:[],err:`El encabezado debe ser: ${IMP_COLS.join(', ')}`};
  const seen=new Set(D.importados.map(l=>l.codigo_zona+'|'+l.numero_lote));
  const rows=lines.slice(hasHead?1:0).map((ln,k)=>{const c=ln.split(sep).map(s=>s.trim());const o={fila:k+(hasHead?2:1),codigo_zona:c[0],numero_lote:+c[1],manzano:+c[2],superficie:+c[3],latitud:c[4]===''||c[4]==null?null:+c[4],longitud:c[5]===''||c[5]==null?null:+c[5]};const e=[],w=[];
    if(c.length<4)e.push('faltan columnas');if(!o.codigo_zona)e.push('sin código de zona');if(!(Number.isInteger(o.numero_lote)&&o.numero_lote>0))e.push('número de lote inválido');if(!(Number.isInteger(o.manzano)&&o.manzano>0))e.push('manzano inválido');if(!(o.superficie>0))e.push('superficie debe ser mayor que 0');
    if(o.latitud!=null&&!(Math.abs(o.latitud)<=90))e.push('latitud fuera de rango');if(o.longitud!=null&&!(Math.abs(o.longitud)<=180))e.push('longitud fuera de rango');if(o.latitud==null||o.longitud==null)w.push('sin coordenadas');
    const key=o.codigo_zona+'|'+o.numero_lote;if(seen.has(key))e.push('lote duplicado');else seen.add(key);o.e=e;o.w=w;return o});return{rows}}
function impAfter(){let ok=[];$('#btnVal').onclick=()=>{const{rows,err}=parseImp($('#impTxt').value);if(err){$('#impRes').innerHTML=`<div class="alert bad">${esc(err)}</div>`;ok=[];$('#btnImp').disabled=true;return}
    ok=rows.filter(r=>!r.e.length);$('#impRes').innerHTML=`<p class="small" style="margin-bottom:8px"><b>${ok.length}</b> filas válidas · <b style="color:var(--bad)">${rows.length-ok.length}</b> con error</p><div class="tblwrap"><table><thead><tr><th>Fila</th><th>Lote</th><th>Resultado</th></tr></thead><tbody>${rows.map(r=>`<tr><td class="num">${r.fila}</td><td>${esc(r.codigo_zona||'—')} · ${isNaN(r.numero_lote)?'—':r.numero_lote}</td><td style="white-space:normal">${r.e.length?pill('Error','var(--bad)')+' '+esc(r.e.join(', ')):pill('Válida','var(--ok)')+(r.w.length?' <span class="small muted">'+esc(r.w.join(', '))+'</span>':'')}</td></tr>`).join('')}</tbody></table></div>`;$('#btnImp').disabled=!ok.length};
  $('#btnImp').onclick=()=>{ok.forEach(r=>D.importados.push(r));toast(`${ok.length} lotes importados`);go('comercial')}}
