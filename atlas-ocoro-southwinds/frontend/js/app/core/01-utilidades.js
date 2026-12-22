// ======================= Utilidades =======================
const $=s=>document.querySelector(s);
const $$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const usd=(n,d=0)=>(n<0?'-':'')+'$'+Math.abs(n).toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d});
const nf=(n,d=0)=>Number(n).toLocaleString('es-BO',{minimumFractionDigits:d,maximumFractionDigits:d});
const pct=(n,d=0)=>nf(n*100,d)+'%';
const sum=a=>a.reduce((s,x)=>s+x,0);
function rng(seed){return()=>{seed=(seed*16807)%2147483647;return(seed-1)/2147483646}}
let _tt;function toast(m){const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(_tt);_tt=setTimeout(()=>t.classList.remove('on'),2600)}
function pill(txt,color){return `<span class="pill"><i style="background:${color}"></i>${esc(txt)}</span>`}
function modal(html){$('#modalBody').innerHTML=html;$('#modal').hidden=false;const f=$('#modalBody').querySelector('input,select,button');f&&f.focus()}
function closeModal(){$('#modal').hidden=true}
$('#modal').addEventListener('click',e=>{if(e.target.id==='modal')closeModal()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#modal').hidden)closeModal()});
const HOY=new Date(2026,9,4);
const MESES=['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
const fechaCorta=d=>`${String(d.getDate()).padStart(2,'0')} ${MESES[d.getMonth()]} ${d.getFullYear()}`;
function addMonths(d,m){const x=new Date(d);x.setMonth(x.getMonth()+m);return x}
