// Configuración leída de variables de entorno (ver .env.example en la raíz del proyecto).
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const bool = (v, porDefecto = false) => (v === undefined || v === '' ? porDefecto : ['1', 'true', 'si', 'sí', 'yes'].includes(String(v).toLowerCase()));
const entorno = process.env.NODE_ENV || 'development';
const produccion = entorno === 'production';
const baseDatos = process.env.DATABASE_URL || 'postgres://atlas:atlas@localhost:5432/atlas_ocoro';

// SSL de PostgreSQL:
//   DB_SSL=true            → fuerza SSL (bases administradas con certificado propio)
//   DB_SSL=false           → sin SSL (red privada de Railway: *.railway.internal, Docker, local)
//   sin definir            → SSL solo si la URL lo pide (sslmode=require) o es el proxy público de Railway
function sslBaseDatos() {
  const v = process.env.DB_SSL;
  if (v !== undefined && v !== '') return bool(v) ? { rejectUnauthorized: false } : false;
  if (/sslmode=(require|verify-ca|verify-full)/.test(baseDatos) || /\.proxy\.rlwy\.net|\.railway\.app/.test(baseDatos)) return { rejectUnauthorized: false };
  return false;
}

export const config = {
  raiz,
  puerto: Number(process.env.PORT || 3000),
  entorno,
  produccion,
  baseDatos,
  sslBaseDatos: sslBaseDatos(),
  jwt: {
    secreto: process.env.JWT_SECRET || 'cambie-este-secreto-en-produccion',
    duracion: process.env.JWT_EXPIRES || '8h',
    // Sesión de la app móvil (solo propietarios): larga para no pedir la contraseña cada día; se revoca igual que la web
    duracionMovil: process.env.JWT_EXPIRES_MOVIL || '30d'
  },
  // Modo demostración: la pantalla de acceso muestra los perfiles de prueba y completa sus credenciales.
  // Por defecto: activo en desarrollo, apagado en producción.
  modoDemo: bool(process.env.DEMO_MODE, !produccion),
  almacenamiento: path.resolve(raiz, process.env.STORAGE_DIR || 'backend/almacenamiento'),
  cuotaArchivosBytes: Number(process.env.STORAGE_QUOTA_MB || 1024) * 1048576,
  maxArchivos: Number(process.env.STORAGE_MAX_FILES || 2000),
  frontend: path.resolve(raiz, process.env.FRONTEND_DIR || 'frontend'),
  intentosMaximos: 5,
  minutosBloqueo: 15,
  // Límite de intentos de ingreso por IP (además del bloqueo por cuenta)
  ingresosPorIpCada15Min: Number(process.env.LOGIN_RATE_LIMIT || 30),
  longitudMinimaContrasena: 10,
  // Orígenes web autorizados a llamar a la API desde otro dominio (separados por coma). Vacío = ninguno.
  // La app móvil nativa no lo necesita; sirve para probar la app en el navegador (Expo web, http://localhost:8081).
  corsOrigenes: (process.env.CORS_ORIGENES || '').split(',').map(s => s.trim().replace(/\/+$/, '')).filter(Boolean)
};

if (produccion && (config.jwt.secreto.startsWith('cambie') || config.jwt.secreto.length < 32)) {
  throw new Error('Defina JWT_SECRET en producción (32 caracteres o más). Genere uno con: node -e "console.log(require(\'crypto\').randomBytes(48).toString(\'hex\'))"');
}
