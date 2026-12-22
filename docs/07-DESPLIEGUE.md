# 07 · Despliegue

## Opción recomendada · Railway

El repositorio ya trae todo lo que Railway necesita:

| Archivo | Para qué |
|---|---|
| `railway.json` | Compila con el `Dockerfile`, verifica `/api/salud` antes de dar de alta cada versión y reinicia ante fallos |
| `Dockerfile` | Imagen única (API + frontend empaquetado en `dist/app.js`), Node 22, proceso sin privilegios |
| `docker-entrypoint.sh` | En cada arranque: prepara el volumen, aplica migraciones pendientes, siembra roles/permisos (idempotente) e inicia |

### Paso a paso

1. **Suba el proyecto a GitHub** (la carpeta `atlas-ocoro-southwinds` como raíz del repositorio; `.env` y `node_modules` quedan fuera por `.gitignore`).
2. En Railway: **New Project → Deploy from GitHub repo** y elija el repositorio. Railway detecta `railway.json` y usa el `Dockerfile`.
   *(Si el repositorio contiene más carpetas, en el servicio → Settings → **Root Directory** = `atlas-ocoro-southwinds`.)*
3. En el mismo proyecto: **+ New → Database → PostgreSQL**.
4. En el servicio de la aplicación → **Variables**, cargue:

   | Variable | Valor |
   |---|---|
   | `DATABASE_URL` | `${{Postgres.DATABASE_URL}}` (referencia: red interna, sin SSL) |
   | `NODE_ENV` | `production` |
   | `JWT_SECRET` | 96 caracteres aleatorios: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
   | `ADMIN_EMAIL` | correo del Administrador general inicial |
   | `ADMIN_PASSWORD` | 12+ caracteres con letras y números (cámbiela luego desde **Mi cuenta**) |
   | `ADMIN_NOMBRE` | nombre que verá en la plataforma |

   Opcionales: `DEMO_MODE` (por defecto `false` en producción), `SEMILLA` (`produccion` por defecto; `demo` para una demostración con los 5 perfiles de prueba), `JWT_EXPIRES` (`8h`), `LOGIN_RATE_LIMIT` (`30`), `STORAGE_QUOTA_MB`, `STORAGE_MAX_FILES`. Para la app móvil de residentes: `JWT_EXPIRES_MOVIL` (`30d`), `PUSH_HABILITADO` (`true`), `EXPO_ACCESS_TOKEN` (opcional; obligatorio solo si activa «Enhanced security for push notifications» en expo.dev), `PUSH_ESPERA_RECIBOS_MS` (`60000`: espera antes de leer el recibo de entrega) y `CORS_ORIGENES` (vacío; solo para probar la app en el navegador). Ver [09](09-APP-MOVIL-RESIDENTES.md). **No** defina `PORT`: Railway la asigna. Firebase **no** necesita variables en el servidor: las credenciales FCM se cargan en EAS (expo.dev) y Expo entrega a Firebase y a APNs.
5. **Volumen para archivos** (fotos, documentos, evidencias): en el servicio → **Volumes → New Volume**, ruta de montaje **`/app/backend/almacenamiento`**. Sin volumen, los archivos subidos se pierden en cada despliegue.
6. **Settings → Networking → Generate Domain** (o conecte su dominio). HTTPS lo pone Railway.
7. Despliegue. En los registros debe ver:
   ```
   → Migraciones … Migraciones al día.
   → Semilla de producción … ✔ administrador de producción creado: …
   → Servidor  Atlas Ocoro escuchando en el puerto … · entorno: production · demo: no
   ```
8. Ingrese con `ADMIN_EMAIL` / `ADMIN_PASSWORD`, cambie la contraseña en **Mi cuenta** y cree los usuarios en **Usuarios y permisos**.

### Si ya desplegó sin variables
El primer despliegue falla el chequeo de salud (el servidor no arranca sin `JWT_SECRET` ni `DATABASE_URL`). Cree la base PostgreSQL, cargue las variables de la tabla y pulse **Deploy** (o **Redeploy**) en el servicio: al guardar variables Railway ofrece aplicar los cambios con un nuevo despliegue. Revise que `/api/salud` responda `{"ok":true,…}` en el dominio generado.

### Demostración en Railway (sin datos reales)

Mismos pasos con `SEMILLA=demo` y `DEMO_MODE=true`: se crean los 5 perfiles de prueba y la pantalla de acceso los muestra como tarjetas. No lo use con datos reales: las contraseñas de prueba están en el repositorio.

### Errores frecuentes

| Mensaje en los registros | Solución |
|---|---|
| `Defina JWT_SECRET en producción (32 caracteres o más)` | Cargue `JWT_SECRET` |
| `✖ Semilla: No hay ningún Administrador general` | Cargue `ADMIN_EMAIL` y `ADMIN_PASSWORD` y vuelva a desplegar |
| `✖ Semilla: ADMIN_PASSWORD debe tener 12 caracteres…` | Use una contraseña más larga, con letras y números |
| `ECONNREFUSED` / `getaddrinfo` | `DATABASE_URL` no apunta a la base: use la referencia `${{Postgres.DATABASE_URL}}` |
| `Healthcheck failed` sin otro error | Faltan variables: el servidor no arrancó. Revise los registros de **Deploy** |
| `self-signed certificate` / `SSL` | Con la URL pública de la base defina `DB_SSL=true`; con la red interna, `DB_SSL=false` |

### Actualizaciones
Cada `git push` a la rama conectada redepliega. Las migraciones nuevas (`database/migraciones/NNN_….sql`, hoy hasta `006`) se aplican solas; los cambios de `roles-y-modulos.json` y `permisos.json` también (la semilla de producción re-sincroniza roles y permisos, y **no** toca usuarios, datos operativos ni conjuntos ya publicados).

### Respaldos
Railway → servicio PostgreSQL → **Backups** (o `pg_dump -Fc "$DATABASE_URL"` programado). Respalde también el volumen de archivos.

## Opción B · Docker en un servidor propio

Una sola imagen sirve la API y el frontend. Al arrancar aplica las migraciones pendientes.

```bash
docker compose up --build        # demostración: siembra datos y usuarios de prueba (SEMILLA=demo)
```

Para producción, en el servidor: `cp .env.example .env`, edite los valores y ejecute `docker compose up -d --build` con `SEMILLA=produccion`, `DEMO_MODE=false`, `NODE_ENV=production`, un `JWT_SECRET` propio y `ADMIN_EMAIL` / `ADMIN_PASSWORD`. La semilla de producción carga roles, permisos, conjuntos de datos, POA y datos comerciales, **no** crea los usuarios de prueba y crea el administrador definido en `ADMIN_EMAIL` / `ADMIN_PASSWORD`.

## Opción C · Node.js sin Docker (Render, Fly.io, VPS)

1. Base PostgreSQL 15+ administrada (Neon, Supabase, RDS, Railway…). Copie su `DATABASE_URL`.
2. Variables de entorno: las de `.env.example`.
3. Comando de compilación: `cd backend && npm ci --omit=dev && node scripts/empaquetar-frontend.js`
4. Comando de inicio: `cd backend && node scripts/migrar.js && node scripts/sembrar.js --produccion && node src/server.js`
5. Para servir el paquete único, ponga `CARGA: 'paquete'` en `frontend/js/platform/config.js` (la imagen Docker ya lo hace).

## Frente HTTPS

Ponga un proxy con HTTPS delante (Nginx, Caddy, Traefik o el del proveedor). Para el tiempo real (SSE) desactive el búfer en los canales `/_stream` (`/api/db/_stream` y `/api/eventos/_stream`):

```nginx
location ~ /_stream$ {
  proxy_pass http://app:3000;
  proxy_http_version 1.1;
  proxy_set_header Connection "";
  proxy_buffering off;
  proxy_read_timeout 1h;
}
location / { proxy_pass http://app:3000; client_max_body_size 25m; }
```

## Lista de verificación antes de publicar

- [ ] `NODE_ENV=production` (el servidor se niega a arrancar sin `JWT_SECRET` propio)
- [ ] `JWT_SECRET` aleatorio de 48+ bytes
- [ ] `DEMO_MODE=false` (por defecto en producción): sin tarjetas de perfil ni lista pública de usuarios
- [ ] `SEMILLA=produccion` (por defecto), sin usuarios de prueba; si alguna vez sembró la demostración, desactive esos 5 usuarios en **Usuarios y permisos**
- [ ] Contraseña del administrador inicial cambiada desde **Mi cuenta**
- [ ] HTTPS activo (Railway lo incluye)
- [ ] Volumen persistente montado en `/app/backend/almacenamiento` (o en `STORAGE_DIR`) y respaldo diario
- [ ] Respaldo diario de PostgreSQL (`pg_dump -Fc`) con retención
- [ ] Ajustar `STORAGE_QUOTA_MB` y `STORAGE_MAX_FILES`
- [ ] Revisar `database/semillas/datos/permisos.json` con el equipo
- [ ] Quitar la franja «Datos de demostración» cuando los datos sean reales (`#demoband` en `index.html`) y reemplazar los datos ilustrativos
- [ ] Volver a subir las fotos del data room de Drive en «Imágenes del sistema»
- [ ] App de residentes: URL pública de la API en `movil/eas.json`, `eas init` hecho y, para Android, `google-services.json` con la clave FCM cargada en EAS ([09](09-APP-MOVIL-RESIDENTES.md#publicar-en-las-tiendas)). Los comprobantes de pago se guardan en el mismo volumen: inclúyalos en el respaldo

## Varias instancias

El backend no guarda estado en memoria más allá de un caché de permisos de 60 segundos. El tiempo real usa `LISTEN/NOTIFY` de PostgreSQL, así que puede correr varias instancias detrás del balanceador. Los archivos deben estar en un almacenamiento compartido (volumen de red o S3: reemplace `backend/src/servicios/almacenamiento.js`).

## Actualizaciones

1. Nuevas migraciones: agregue `database/migraciones/007_<descripcion>.sql` (el número siguiente). Nunca edite una migración ya aplicada en producción.
2. Al desplegar, `migrar.js` aplica solo las pendientes, cada una en su propia transacción.
