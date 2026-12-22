// ---------- Datos compartidos de los módulos (db) ----------
async function initModulos(){const db=IMGDB;if(!db)return;
  try{db.collection('evidencias').onSnapshot(s=>{const local=EVID.filter(e=>!e.db);EVID=[...s.docs.map(d=>({...d.data(),id:d.id,db:true})),...local];if(S.user&&S.view==='respaldos'&&(S.sub.rs==='evid'))drawEvid()},()=>{})}catch(_){}
  try{const d=await db.collection('modulos').doc('dataroom').get();const x=d&&(d.data?d.data():d);if(x&&x.paquete){const o=JSON.parse(x.paquete);if(o&&o.tipo==='southwinds-dataroom'){SW.dataroom=o;if(S.user&&['dataroom','geohabitat','portal','urbano'].includes(S.view))go(S.view)}}}catch(_){}}
