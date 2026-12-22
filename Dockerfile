# =====================================================================
# Imagen única: API + frontend (el backend sirve la carpeta /frontend).
# La usan Railway (railway.json → builder DOCKERFILE) y docker compose.
# =====================================================================
FROM node:22-alpine

# su-exec: bajar de root a «node» tras ajustar el volumen · tini: señales (SIGTERM) bien entregadas
RUN apk add --no-cache su-exec tini

ENV NODE_ENV=production \
    PORT=3000 \
    STORAGE_DIR=backend/almacenamiento
WORKDIR /app

# Dependencias primero (capa en caché mientras package-lock.json no cambie)
COPY backend/package.json backend/package-lock.json backend/
RUN cd backend && npm ci --omit=dev && npm cache clean --force

COPY backend backend
COPY frontend frontend
COPY database database
COPY docker-entrypoint.sh /usr/local/bin/atlas-iniciar

# Paquete único del frontend (dist/app.js) y modo de carga «paquete»
RUN sed -i 's/\r$//' /usr/local/bin/atlas-iniciar && chmod +x /usr/local/bin/atlas-iniciar \
 && cd backend && node scripts/empaquetar-frontend.js \
 && sed -i "s/CARGA: 'modulos'/CARGA: 'paquete'/" ../frontend/js/platform/config.js \
 && grep -q "CARGA: 'paquete'" ../frontend/js/platform/config.js \
 && mkdir -p /app/backend/almacenamiento && chown -R node:node /app/backend/almacenamiento

EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s \
  CMD wget -qO- "http://127.0.0.1:${PORT:-3000}/api/salud" || exit 1

ENTRYPOINT ["/sbin/tini", "--", "atlas-iniciar"]
