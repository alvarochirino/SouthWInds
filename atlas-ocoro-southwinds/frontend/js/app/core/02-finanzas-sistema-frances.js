// ======================= Finanzas: sistema francés =======================
// Cuota = P·i / (1 − (1+i)^−n). Saldo tras k cuotas = P(1+i)^k − C·((1+i)^k − 1)/i
const cuotaFr=(P,i,n)=>i===0?P/n:P*i/(1-Math.pow(1+i,-n));
const saldoTras=(P,i,n,k)=>{const C=cuotaFr(P,i,n);if(i===0)return P-C*k;return Math.max(0,P*Math.pow(1+i,k)-C*(Math.pow(1+i,k)-1)/i)};
const PLAN={lote:{tasa:.24,n:60,ini:0,imp:.20},vivienda:{tasa:.10,n:120,ini:.10,imp:.03}};
function planDe(u){const b=u.tipo==='lote'?PLAN.lote:PLAN.vivienda;const P=u.precio*(1-b.ini),i=b.tasa/12;const c=cuotaFr(P,i,b.n);const im=u.precio*b.imp/b.n;return{...b,P,i,cuota:c,impMes:im,total:c+im}}
