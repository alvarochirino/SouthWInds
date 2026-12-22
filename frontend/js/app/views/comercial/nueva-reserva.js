// ---------- Nueva reserva con control de sobreventa ----------
function nuevaReserva(){const pool=D.units.filter(u=>u.pool);modal(`<h2>Nueva reserva</h2><form id="fRes" class="grid"><label class="field">Unidad<select id="rsU">${pool.map(u=>`<option value="${u.id}">${u.id} · ${u.modelo?MODELOS[u.modelo].nombre:''} · ${usd(u.adr)}/noche</option>`).join('')}</select></label>
  <label class="field">Canal<select id="rsC">${Object.entries(CANALES).map(([k,c])=>`<option value="${k}">${esc(c.n)}</option>`).join('')}</select></label>
  <div class="g2"><label class="field">Entrada (día de octubre)<input id="rsI" type="number" min="1" max="${D.dias}" value="10"></label><label class="field">Noches<input id="rsN" type="number" min="1" max="21" value="3"></label></div>
  <label class="field">Huésped<input id="rsH" value="Pérez"></label><div class="err" id="rsE"></div>
  <div style="display:flex;gap:8px"><button class="btn primary" type="submit">Confirmar reserva</button><button class="btn" type="button" onclick="closeModal()">Cancelar</button></div></form>`);
  $('#fRes').onsubmit=e=>{e.preventDefault();const unit=$('#rsU').value,ini=Math.max(1,+$('#rsI').value)-1,fin=Math.min(D.dias,ini+Math.max(1,+$('#rsN').value));
    const ch=D.bookings.find(b=>b.unit===unit&&b.ini<fin&&ini<b.fin);if(ch){$('#rsE').textContent=`Fechas ocupadas: ${unit} ya tiene la reserva ${ch.id} de ${CANALES[ch.canal].n} del ${ch.ini+1} al ${ch.fin} de octubre. El channel manager rechaza la sobreventa.`;return}
    const u=D.units.find(x=>x.id===unit);D.bookings.push({id:'R'+(D.bookings.length+1),unit,ini,fin,canal:$('#rsC').value,noches:fin-ini,tarifa:u.adr,huesped:$('#rsH').value.trim()||'Huésped'});closeModal();go('alquiler');toast('Reserva confirmada y fechas bloqueadas en los 6 canales')}}
