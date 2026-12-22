// ======================= Cálculos compartidos =======================
const vendidas=()=>D.units.filter(u=>u.estado==='vendido'||u.estado==='mora');
function cobradoDe(u){if(!u.owner||u.estado==='reservado')return 0;if(u.modo==='contado')return u.precio;const pl=planDe(u);return u.precio*pl.ini+pl.total*u.pag}
function saldoDe(u){if(!u.owner||u.modo!=='credito'||u.estado==='reservado')return 0;const pl=planDe(u);return saldoTras(pl.P,pl.i,pl.n,u.pag)}
function rentaStats(filter){const bs=D.bookings.filter(filter||(()=>true));const pool=D.units.filter(u=>u.pool&&(!filter||bs.some(b=>b.unit===u.id)||filter({unit:u.id,canal:'',noches:0})));
  const noches=sum(bs.map(b=>b.noches)),bruto=sum(bs.map(b=>b.noches*b.tarifa)),com=sum(bs.map(b=>b.noches*b.tarifa*CANALES[b.canal].com));
  const gest=(bruto-com)*GESTION,limp=bs.length*LIMPIEZA;return{bs,noches,bruto,com,gest,limp,neto:bruto-com-gest-limp,pool}}
const lbDe=m=>m.dato*m.fe,netoDe=m=>m.dato*m.fe-m.pe;
function mrvTotal(){return sum(D.mrv.map(netoDe))}
const ESTAB=.93;
function plantaStats(pl){const m=sum(pl.prod)/pl.prod.length;const sd=Math.sqrt(sum(pl.prod.map(x=>(x-m)**2))/pl.prod.length);return{media:m,estab:1-sd/m,ult:pl.prod[pl.prod.length-1],cond:pl.cond[pl.cond.length-1],kwh:m*pl.sec}}
