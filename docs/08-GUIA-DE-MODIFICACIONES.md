# 08 · Guía de modificaciones

Cómo hacer los cambios más comunes sin romper la lógica de negocio.

## Antes y después de cada cambio

1. `npm test`: pruebas de la API (permisos, reglas, sesión).
2. Revise en el navegador los perfiles afectados. Los cinco se prueban en minutos desde las tarjetas de la pantalla de acceso.
3. Si cambió la interfaz, pruébela también en ancho de teléfono (DevTools → 390 px).
4. Para confirmar que nada más cambió, compare con el prototipo original (`docs/referencia/prototipo-original.html`) usando `herramientas/comparar_con_prototipo.py`: recorre las 47 pantallas de los 5 perfiles y lista las que difieren.

## Cambiar colores, tipografías o el modo oscuro

Edite **solo** `frontend/styles/00-tokens-tema.css`. Cada color está tres veces: modo claro (`:root`), modo oscuro automático (`@media (prefers-color-scheme: dark)`) y modo oscuro elegido con el botón (`:root[data-theme="dark"]`). Cambie los tres.

## Cambiar textos o una pantalla

Busque la clave de la pantalla en [05](05-INTERFACES-WEB-Y-MOVIL.md#catálogo-de-pantallas) y abra su archivo. `VIEWS.<clave>` arma el HTML; `AFTER.<clave>` conecta botones y dibuja gráficos.

## Agregar una pantalla nueva

1. Cree `frontend/js/app/views/<grupo>/<nombre>.js` con `VIEWS.miclave = () => \`${head('Grupo','Título')}…\`` y, si hace falta, `AFTER.miclave = () => {…}`.
2. Agréguelo a `frontend/js/app/orden-de-carga.json` (después de `core/` y antes de `main.js`).
3. Ícono: agréguelo en `ICON` (`core/06-acceso-y-roles.js`).
4. Menú: agregue `['miclave','Título']` en el grupo deseado de `NAV` para cada rol que deba verla; si es de solo lectura para un rol, agregue la clave a `ROLE_META[rol].ro`.
5. Refleje lo mismo en `database/semillas/datos/roles-y-modulos.json` y ejecute `npm run db:sembrar`.
6. Si guarda datos, siga «Agregar una colección».

## Agregar una colección de datos

1. Migración nueva, por ejemplo `database/migraciones/005_mi_coleccion.sql`:
   ```sql
   CREATE TABLE operacion.mi_coleccion (
     id text PRIMARY KEY, datos jsonb NOT NULL,
     estado text GENERATED ALWAYS AS (datos->>'estado') STORED,
     version int NOT NULL DEFAULT 1, actualizado_en timestamptz NOT NULL DEFAULT now(), actualizado_por text);
   ```
2. Agréguela a `COLECCIONES` en `backend/src/servicios/permisos.js`.
3. Permisos en `database/semillas/datos/permisos.json`.
4. Reglas de validación (opcional) en `backend/src/servicios/reglas-negocio.js`.
5. `npm run db:migrar && npm run db:sembrar`.
6. En la interfaz se usa igual que las demás: `IMGDB.collection('mi_coleccion').doc(id).set({...})` y `onSnapshot(...)`.

## Cambiar una regla de negocio

Consulte [06](06-LOGICA-DE-NEGOCIO.md): cada regla indica todos los lugares donde vive. Por ejemplo, cambiar la tolerancia del compromiso del POA implica la interfaz (`views/finanzas/poa-2027.js`), el backend (`reglas-negocio.js`) y el trigger (en una **migración nueva** que haga `CREATE OR REPLACE FUNCTION operacion.validar_movimiento`).

## Usuarios y permisos

- Usuario nuevo: `npm --prefix backend run usuario:crear -- …` o `POST /api/usuarios` ([03](03-USUARIOS-Y-ROLES.md#crear-usuarios)).
- Cambiar qué puede leer o escribir un rol: `permisos.json` + `npm run db:sembrar`.
- Cambiar qué módulos ve un rol (y si es lectura `L` o edición `E`): `database/semillas/datos/roles-y-modulos.json` + `npm run db:sembrar` (en Railway: el siguiente despliegue). En modo API la interfaz arma el menú con lo que entrega el servidor; `NAV`/`ROLE_META` de `core/06-acceso-y-roles.js` solo se usan en modo estático, así que conviene mantenerlos iguales.
- Altas, roles, contraseñas y desactivaciones del día a día: pantalla **Usuarios y permisos** (Administrador general).

## Actualizar los datos de Southwinds, el POA o el plano

Los conjuntos viven en `frontend/data/sw-data.json`, `poa-data.json` y `geo-data.json`, y en la base (`contenido.conjuntos_datos`).
- En desarrollo: edite el JSON y ejecute `npm run db:sembrar`.
- En producción: `PUT /api/datos/sw` con el JSON completo (Administrador general). La versión anterior queda en el historial.

## Pasar los datos comerciales de demostración a datos reales

Hoy `seed(p)` (`frontend/js/app/data/05-datos-demo-comercial.js`) genera unidades, reservas, cargos, obras, agua, energía y MRV en el navegador. La base ya tiene el modelo y la API (`/api/comercial/:proyecto/:recurso`). Para operar con datos reales:
1. Cargue los datos reales en las tablas de `comercial` (o desde una planilla con un script de importación).
2. Cambie `seed(p)` para que, en modo API, llene `D` desde `/api/comercial/...` con los mismos nombres de campo que usa hoy (`units`, `bookings`, `cargos`, `obras`…). La tabla de equivalencias está en `backend/scripts/sembrar.js`, sección «Desarrollos comerciales».
3. Agregue rutas de escritura en `backend/src/rutas/comercial.js` para reservas, visitas e importación de lotes.

## Pantalla de administración de usuarios

Ya existe: `views/direccion/usuarios-permisos.js` (módulo `usuarios`, solo Administrador general), con tres pestañas: Usuarios, Roles y permisos (matriz) y Auditoría. Cualquier usuario cambia su contraseña desde **Mi cuenta** (clic en su avatar).

## Modo estático vs. modo API

- `frontend/js/platform/config.js` → `MODO: 'auto'` usa el backend si responde.
- En modo estático no hay base real: lo que se guarda dura hasta recargar la página, como cuando el prototipo se abría fuera de claude.ai.

## Empaquetado

`npm run build` genera `frontend/dist/app.js`. Edite siempre los archivos de `frontend/js/app/`, nunca `dist/`.
