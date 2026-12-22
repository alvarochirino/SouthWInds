// ---------- Carga desde la base compartida ----------
async function initPOA(){const db=IMGDB;if(!db)return;const rerender=()=>{if(S.user&&['poa','portal'].includes(S.view)&&$('#modal').hidden)go(S.view)};
  const sync=(col,arr,key)=>{try{db.collection(col).onSnapshot(s=>{if(!s.docs.length)return;POA.db=true;s.docs.forEach(d=>{const x=d.data();const id=x[key]||d.id;const i=arr.findIndex(y=>y[key]===id);if(i>=0)Object.assign(arr[i],x);else arr.push(x)});if(col==='poa_partidas')arr.sort((a,b)=>a.codigo.localeCompare(b.codigo));rerender()},()=>{})}catch(_){}};
  sync('poa_partidas',POA.partidas,'codigo');sync('poa_hitos',POA.hitos,'id');sync('poa_indicadores',POA.indicadores,'id');sync('poa_riesgos',POA.riesgos,'id');sync('poa_permisos',POA.permisos,'id');
  try{db.collection('poa_mov').onSnapshot(s=>{const local=POA.mov.filter(m=>!m._db);POA.mov=[...s.docs.map(d=>({...d.data(),id:d.id,_db:true})),...local];rerender()},()=>{})}catch(_){}}
