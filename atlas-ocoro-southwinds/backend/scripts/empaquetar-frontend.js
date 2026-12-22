// Une los módulos de frontend/js/app en frontend/dist/app.js (en el orden de orden-de-carga.json).
// El resultado se comporta igual que el <script> único del prototipo. Para usarlo, ponga
// CARGA: 'paquete' en frontend/js/platform/config.js (la imagen Docker lo hace sola).
// No importa src/config.js a propósito: corre durante la compilación, cuando aún no hay JWT_SECRET.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const frontend = path.resolve(raiz, process.env.FRONTEND_DIR || 'frontend');
const base = path.join(frontend, 'js/app');
const orden = JSON.parse(fs.readFileSync(path.join(base, 'orden-de-carga.json'), 'utf8'));
const cuerpo = orden.map(f => `// ---- ${f} ----\n` + fs.readFileSync(path.join(base, f), 'utf8')).join('\n');
fs.mkdirSync(path.join(frontend, 'dist'), { recursive: true });
fs.writeFileSync(path.join(frontend, 'dist/app.js'), `/* Atlas Ocoro · paquete generado ${new Date().toISOString()} — no editar: edite frontend/js/app */\n` + cuerpo);
console.log(`✔ frontend/dist/app.js (${orden.length} módulos, ${(cuerpo.length / 1024).toFixed(0)} KB)`);
