// Recorre los flujos del manual y guarda capturas reales con el elemento usado resaltado.
// Uso: node herramientas/manual/capturar-flujos.mjs <carpeta-salida>  (requiere puppeteer-core; MANUAL_URL y CHROME_PATH opcionales)
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const OUT = process.argv[2]; fs.mkdirSync(OUT, { recursive: true });
const URL = process.env.MANUAL_URL || 'http://localhost:3100/';
const b = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new' });
const w = ms => new Promise(r => setTimeout(r, ms));
const errores = [];
let pg;

async function abrir(ancho = 1280, alto = 800) {
  if (pg) await pg.close();
  pg = await b.newPage();
  pg.on('pageerror', e => errores.push(e.message));
  await pg.setViewport({ width: ancho, height: alto, deviceScaleFactor: 1.25 });
  await pg.goto(URL, { waitUntil: 'load' }); await w(1800);
  await pg.evaluate(() => { try { localStorage.setItem('atlas-demo-x', '1'); localStorage.removeItem('atlas-tema'); } catch (_) {} document.querySelector('#demoband').hidden = true; });
}
async function ingresar(i) {
  await pg.evaluate(() => { const s = document.querySelector('#btnOut'); if (s && !document.querySelector('#app').hidden) s.click(); }); await w(400);
  await pg.click(`#demoUsers [data-u="${i}"]`); await pg.click('#lGo'); await w(1500);
}
const ir = (v, k, t) => pg.evaluate((v, k, t) => { if (k) S.sub[k] = t; go(v); }, v, k, t).then(() => w(800));
// Resalta uno o varios elementos con un recuadro naranja numerado
async function marcar(items) {
  await pg.evaluate(items => {
    document.querySelectorAll('.mk-man').forEach(x => x.remove());
    let primero = true;
    for (const [sel, n] of items) {
      const e = typeof sel === 'string' ? document.querySelector(sel) : null; if (!e) continue;
      if (primero) { const r0 = e.getBoundingClientRect(); if (r0.top < 70 || r0.bottom > innerHeight - 20) e.scrollIntoView({ block: 'center' }); primero = false; }
      const r = e.getBoundingClientRect();
      const d = document.createElement('div'); d.className = 'mk-man';
      Object.assign(d.style, { position: 'fixed', left: (r.left - 5) + 'px', top: (r.top - 5) + 'px', width: (r.width + 10) + 'px', height: (r.height + 10) + 'px',
        border: '3px solid #E8851A', borderRadius: '10px', zIndex: 9999, pointerEvents: 'none', boxShadow: '0 0 0 4px rgba(232,133,26,.22)' });
      if (n) { const s = document.createElement('span'); s.textContent = n;
        Object.assign(s.style, { position: 'absolute', left: '-14px', top: '-14px', width: '26px', height: '26px', borderRadius: '50%', background: '#E8851A', color: '#fff',
          font: '700 14px Montserrat,Arial', display: 'grid', placeItems: 'center', boxShadow: '0 1px 4px rgba(0,0,0,.3)' }); d.appendChild(s); }
      document.body.appendChild(d);
    }
  }, items);
  await w(150);
}
const limpiar = () => pg.evaluate(() => document.querySelectorAll('.mk-man').forEach(x => x.remove()));
async function foto(nombre, items) {
  if (items) await marcar(items);
  await pg.screenshot({ path: `${OUT}/${nombre}.jpg`, type: 'jpeg', quality: 84 });
  await limpiar(); console.log('✔', nombre);
}
const clic = sel => pg.evaluate(s => document.querySelector(s).click(), sel).then(() => w(700));
const enviarModal = () => pg.evaluate(() => document.querySelector('#modalBody form [type=submit]').click()).then(() => w(500));
async function escribir(sel, txt) { await pg.evaluate(s => { const e = document.querySelector(s); e.value = ''; }, sel); await pg.type(sel, txt); }
// Completa los campos obligatorios vacíos del modal con datos de ejemplo
const completarModal = () => pg.evaluate(() => {
  document.querySelectorAll('#modalBody input[required], #modalBody input:not([type])').forEach(e => {
    if (e.value) return;
    if (e.type === 'email') e.value = 'laura.mendez@correo.com';
    else if (e.type === 'number') e.value = '1500';
    else if (e.type === 'date') e.value = '2026-10-20';
    else if (e.type === 'text' || !e.type || e.type === 'search') e.value = 'Laura Méndez';
    e.dispatchEvent(new Event('input', { bubbles: true }));
  });
});

// ================= A · Acceso y uso común =================
await abrir();
await foto('a01-1', [['#demoUsers', 1]]);
await pg.click('#demoUsers [data-u="0"]'); await w(300);
await foto('a01-2', [['#loginForm label:nth-of-type(1)', 2], ['#loginForm label:nth-of-type(2)', 3], ['#lGo', 4]]);
await pg.click('#lGo'); await w(1500);
await foto('a01-3', [['#nav', 1], ['.topbar', 2], ['main .phero', 3]]);
await foto('a02-1', [['main .mgroup .mcards', 1]]);
await pg.evaluate(() => { const s = document.querySelector('#selDist'); s.value = 'D3'; s.dispatchEvent(new Event('change')); }); await w(700);
await pg.evaluate(() => go('geohabitat')); await w(800);
await foto('a02-2', [['#projBox', 1], ['#distBox', 2], ['main .crumbs', 3]]);
await pg.evaluate(() => setDist('')); await w(400);
await pg.focus('#gq'); await pg.type('#gq', 'hotel'); await w(700);
await foto('a02-3', [['#gsearch', 1]]);
await pg.evaluate(() => { const q = document.querySelector('#gq'); q.value = ''; q.dispatchEvent(new Event('input', { bubbles: true })); document.querySelector('#gres').hidden = true; });
await clic('#btnCuenta');
await foto('a03-1', [['#btnCuenta', 1], ['#fPw', 2]]);
await pg.evaluate(() => closeModal());
await clic('#btnTheme'); await ir('portal');
await foto('a04-1', [['#btnTheme', 1]]);
await clic('#btnTheme'); await ir('portal');
await foto('a04-2', [['#btnOut', 1]]);

// Teléfono
await abrir(390, 844);
await pg.click('#demoUsers [data-u="1"]'); await pg.click('#lGo'); await w(1500);
await foto('a05-1', [['#navToggle', 1]]);
await clic('#navToggle');
await foto('a05-2', [['#nav', 2]]);
await pg.evaluate(() => document.querySelector('#nav [data-v="poa"]').click()); await w(800);
await foto('a05-3');

// ================= B · Administrador general =================
await abrir();
await ingresar(0);
await ir('usuarios', 'usr', 'lista'); await w(600);
await foto('b01-1', [['#uNuevo', 1]]);
await clic('#uNuevo'); await w(400);
await escribir('#uN', 'Laura Méndez'); await escribir('#uE', 'laura.mendez@southwinds.bz'); await escribir('#uC', 'Coordinadora de ventas');
await pg.select('#uR', 'operativo'); await escribir('#uW', 'Southwinds2027');
await foto('b01-2', [['#uN', 2], ['#uR', 3], ['#uW', 4], ['#fUsr [type=submit]', 5]]);
await enviarModal(); await w(1200);
await foto('b01-3', [['main .rtable tbody tr:last-child', 6]]);
await pg.evaluate(() => [...document.querySelectorAll('main .rtable tbody tr')].pop().querySelector('[data-uact="editar"]').click()); await w(800);
await foto('b02-1', [['#fUsr', 1]]);
await pg.evaluate(() => closeModal());
await pg.evaluate(() => [...document.querySelectorAll('main .rtable tbody tr')].pop().querySelector('[data-uact="estado"]').click()); await w(500);
await foto('b02-2', [['#uOk', 2]]);
await clic('#uOk'); await w(1200);
await foto('b02-3', [['main .rtable tbody tr:last-child', 3]]);
await ir('usuarios', 'usr', 'matriz'); await w(700);
await foto('b03-1', [['main .rolcards', 1], ['main .matriz', 2]]);
await ir('usuarios', 'usr', 'audit'); await w(700);
await foto('b03-2', [['#audQ', 1], ['#audT', 2]]);

// Comercialización: reservar un lote
await ir('comercial', 'com', 'plano');
const lote = await pg.evaluate(() => D.units.find(u => u.estado === 'disponible').id);
await foto('b04-1', [['.chip[data-f]', 1], [`rect.lot[data-id="${lote}"]`, 2]]);
await pg.evaluate(id => document.querySelector(`rect.lot[data-id="${id}"]`).dispatchEvent(new MouseEvent('click', { bubbles: true })), lote); await w(700);
await foto('b04-2', [['[data-acc="res"]', 3]]);
await clic('[data-acc="res"]'); await completarModal();
await foto('b04-3', [['#modalBody form', 4]]);
await enviarModal(); await w(300);
await foto('b04-4', [[`rect.lot[data-id="${lote}"]`, 5], ['#toast', 6]]);
// Agenda de visitas
await ir('comercial', 'com', 'agenda');
await foto('b05-1', [['#btnVis', 1]]);
await clic('#btnVis'); await completarModal();
await foto('b05-2', [['#modalBody form', 2]]);
await enviarModal(); await w(300);
await foto('b05-3', [['#toast', 3]]);
// Alquileres: nueva reserva
await ir('alquiler');
await foto('b06-1', [['#btnRes', 1]]);
await clic('#btnRes'); await completarModal();
await foto('b06-2', [['#modalBody form', 2]]);
await enviarModal(); await w(300);
await foto('b06-3', [['#toast', 3]]);
// Contabilidad: registrar pago
await ir('conta');
await foto('b07-1', [['#fEst', 1], ['[data-pay]', 2]]);
await clic('[data-pay]'); await completarModal();
await foto('b07-2', [['#modalBody form', 3]]);
await enviarModal(); await w(300);
await foto('b07-3', [['#toast', 4]]);
await ir('imagenes');
await foto('b08-1', [['#imgProj', 1], ['[data-up="acceso"]', 2]]);

// ================= C · Administrador operativo =================
await ingresar(1);
await ir('gestionobras', 'go', 'reg');
await foto('c01-1', [['#goNew', 1]]);
await clic('#goNew'); await completarModal();
await foto('c01-2', [['#modalBody form', 2]]);
await enviarModal(); await w(500);
await foto('c01-3', [['#toast', 3]]);
await ir('obras');
await foto('c02-0', [['[data-obra]', 1]]);
await clic('[data-obra]');
await foto('c02-1', [['[data-av]', 2]]);
await clic('[data-av]'); await completarModal();
await foto('c02-2', [['#modalBody form', 3]]);
await enviarModal(); await w(300);
await foto('c02-3', [['#toast', 4]]);
await ir('poa', 'poa', 'part');
await foto('c03-1', [['#pfQ', 1], ['[data-poap="SW-01-001"]', 2]]);
await clic('[data-poap="SW-01-001"]');
await pg.evaluate(() => { const t = document.querySelector('#pmT'); t.value = 'comp'; t.dispatchEvent(new Event('change')); });
await escribir('#pmM', '2500'); await escribir('#pmD', 'Orden de compra OC-2027-014');
await foto('c03-2', [['#pmT', 3], ['#pmM', 4], ['#pmD', 5]]);
await pg.evaluate(() => { const f = document.querySelector('#pmM').closest('form'); f.querySelector('[type=submit]').click(); }); await w(1200);
await foto('c03-3', [['#toast', 6]]);
await pg.evaluate(() => closeModal());
await ir('poa', 'poa', 'mov');
await foto('c03-4', [['main table', 7]]);
await ir('mrv');
await foto('c04-1', [['#btnLog', 1]]);
await clic('#btnLog'); await completarModal();
await foto('c04-2', [['#modalBody form', 2]]);
await enviarModal(); await w(300);
await foto('c04-3', [['#toast', 3]]);
await ir('geohabitat', 'gh', 'terr');
await foto('c05-1', [['main .tabs', 1]]);
await ir('dataroom', 'dr', 'tab');
await foto('c05-2', [['main .tabs', 1]]);

// ================= D · Consultor técnico =================
await ingresar(2);
await ir('urbano', 'ur', 'calc');
await foto('d01-1', [['#uUso', 1], ['#uLote', 2], ['#uCaso', 3]]);
await clic('#uCaso'); await w(500);
await pg.evaluate(() => window.scrollTo(0, 420)); await w(300);
await foto('d01-2');
await ir('geohabitat', 'gh', 'terr');
await foto('d02-1', [['main .robar', 1]]);

// ================= E · Inversor · banco =================
await ingresar(3);
await foto('e01-1', [['#nav', 1]]);
await ir('resumen');
await foto('e01-2', [['main .robar', 1], ['main .kpis', 2]]);
await ir('poa', 'poa', 'res');
await foto('e01-3', [['main .robar', 1]]);
await ir('poa', 'poa', 'exp');
await foto('e01-4', [['#pxCsv', 1], ['#pxMov', 2], ['#pxJson', 3]]);
await ir('respaldos', 'rs', 'prep');
await foto('e01-5', [['main .tabs', 1]]);

// ================= F · Propietario =================
await ingresar(4);
await foto('f01-1', [['main .mcards', 1]]);
await ir('mi');
await foto('f01-2');
await ir('cuenta');
await pg.evaluate(() => { for (const i of [32, 33]) { const c = document.querySelector('#cq-' + i); if (c && !c.checked) c.click(); } }); await w(400);
await foto('f02-1', [['#cq-32', 1], ['#btnPayQ', 2]]);
await clic('#btnPayQ');
await foto('f02-2', [['#modalBody form', 3]]);
await enviarModal(); await w(400);
await foto('f02-3', [['#toast', 4]]);
await pg.evaluate(() => closeModal());
await ir('cuenta');
await clic('[data-rec]');
await foto('f02-4', [['#modalBody .kv', 5]]);
await pg.evaluate(() => closeModal());
await ir('consumos');
await foto('f03-1');
await ir('renta');
await foto('f03-2');
await ir('servicios');
await foto('f04-1', [['[data-sv="0"]', 1]]);
await clic('[data-sv="0"]');
await foto('f04-2', [['#modalBody form', 2]]);
await enviarModal(); await w(300);
await foto('f04-3', [['#toast', 3]]);

await b.close();
console.log(errores.length ? 'ERRORES:\n' + errores.join('\n') : 'sin errores');
