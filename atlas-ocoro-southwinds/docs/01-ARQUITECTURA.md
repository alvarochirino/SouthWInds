# 01 · Arquitectura

## Visión general

```mermaid
flowchart LR
  subgraph Navegador["Navegador (web, tableta, teléfono · PWA)"]
    UI["js/app/**<br/>vistas y lógica del prototipo"]
    RT["js/platform/runtime.js<br/>claude.use('db' | 'assets' | 'downloads')"]
    AU["js/platform/auth.js<br/>ATLAS_AUTH"]
    UI --> RT
    UI --> AU
  end
  subgraph Servidor["backend (Node.js + Express)"]
    API["/api/*"]
    BLOB["/_blob/:id"]
    SSE["/api/db/_stream<br/>tiempo real (SSE)"]
  end
  subgraph Datos
    PG[("PostgreSQL<br/>seguridad · contenido · operacion · comercial")]
    FS[("Almacenamiento de archivos<br/>STORAGE_DIR o S3")]
  end
  RT -- "REST + JWT" --> API
  RT -- EventSource --> SSE
  AU -- "login / sesión" --> API
  UI -- "<img src=/_blob/…>" --> BLOB
  API --> PG
  SSE -- "LISTEN/NOTIFY" --> PG
  BLOB --> FS
```

## Las tres capas

### Frontend (`frontend/`)
- **HTML + CSS + JavaScript sin framework**, igual que el prototipo. No se reescribió en React u otro framework a propósito: así la interfaz, los colores y la lógica quedan **exactamente** como fueron aprobados.
- El código de la aplicación está en `js/app/`, un archivo por módulo. Los archivos comparten el ámbito global, como en el prototipo, y se cargan en el orden de `js/app/orden-de-carga.json`. Para producción, `npm run build` los une en `frontend/dist/app.js` (un solo archivo, igual que el original).
- `js/platform/` es la **única capa nueva** de la interfaz:
  - `config.js`: modo de funcionamiento (`auto`, `api`, `estatico`) y forma de carga (`modulos` o `paquete`).
  - `api.js`: cliente HTTP con el token JWT.
  - `auth.js`: inicio y cierre de sesión, perfiles de la pantalla de acceso, restauración de sesión.
  - `runtime.js`: **adaptador de ejecución**. El prototipo corría dentro de claude.ai y usaba `claude.use('db')`, `claude.use('assets')` y `claude.use('downloads')`. Este archivo implementa esa misma interfaz contra el backend, de modo que la lógica de negocio no se tocó.
  - `perfiles-demo.js`: perfiles para el modo estático.

### Backend (`backend/`)
- Node.js 20+, Express 5, `pg`, `bcryptjs`, `jsonwebtoken`, `multer`, `helmet`.
- **Autenticación:** contraseñas con bcrypt (costo 12), JWT con identificador de sesión (`jti`) guardado en `seguridad.sesiones`, de modo que cerrar sesión o cambiar la contraseña revoca el token. Bloqueo de 15 minutos tras 5 intentos fallidos.
- **Autorización:** permisos por rol y colección (`seguridad.permisos_coleccion`) y capacidades globales (`seguridad.capacidades_rol`: archivos, usuarios, conjuntos de datos, auditoría). El propietario solo accede a su unidad.
- **Reglas de negocio en el servidor** (`servicios/reglas-negocio.js` y triggers SQL): repiten las validaciones que ya hace la interfaz, para que nadie pueda saltarlas llamando a la API directamente.
- **Tiempo real:** Server-Sent Events en una sola conexión por navegador; los cambios se difunden con `LISTEN/NOTIFY` de PostgreSQL, por lo que funciona con varias instancias.
- **Auditoría:** cada escritura guarda quién, cuándo, antes y después.

### Base de datos (`database/`)
PostgreSQL con cuatro esquemas. Detalle en [02-BASE-DE-DATOS.md](02-BASE-DE-DATOS.md).

| Esquema | Para qué |
|---|---|
| `seguridad` | Roles, usuarios, módulos por rol, permisos, sesiones, auditoría |
| `contenido` | Conjuntos de datos de referencia (Southwinds, POA 2027 línea base, plano georreferenciado) versionados |
| `operacion` | Lo que los usuarios editan: imágenes, data room, evidencias, POA (partidas, movimientos, hitos, indicadores, riesgos, permisos), archivos |
| `comercial` | Desarrollos Paraíso Escondido y Punta Rucia: unidades, reservas, cargos, visitas, obras, agua, energía, MRV |

## Flujo de arranque

1. `boot.js` consulta `/api/salud`. Si responde, trabaja en **modo API**; si no, en **modo estático**.
2. Carga los conjuntos `sw`, `poa` y `geo` (de `/api/datos/:clave` o de `frontend/data/`) y los publica como `<script type="application/json" id="sw-data">`, igual que estaban incrustados en el prototipo.
3. Carga los perfiles de la pantalla de acceso (`/api/auth/perfiles`).
4. Carga los módulos de `js/app/` en orden y la aplicación arranca como el prototipo.

## Flujo de una escritura (ejemplo: registrar un compromiso del POA)

1. La vista `views/finanzas/poa-2027.js` valida en la interfaz y llama a `IMGDB.collection('poa_mov').doc(id).set(m)`. Es el mismo código del prototipo.
2. `runtime.js` lo convierte en `PUT /api/db/poa_mov/:id` con el JWT.
3. El backend verifica la sesión y el permiso de escritura del rol, aplica `REGLAS.poa_mov` (el compromiso no supera el presupuesto; el pago no supera el gasto), guarda en `operacion.poa_mov` (el trigger SQL repite la regla), audita y emite `NOTIFY`.
4. Todos los navegadores suscritos reciben el evento y recargan la colección: el inversor ve el movimiento al instante.

## Decisiones y límites conocidos

- **Ámbito global compartido en `js/app/`.** Es como funcionaba el prototipo. Pasar a módulos ES o TypeScript es una mejora posible, pero cambia cada archivo; conviene hacerlo con las pruebas visuales de `docs/08`.
- **Menú por rol.** El menú que se ve lo define `NAV` en `js/app/core/06-acceso-y-roles.js`; la tabla `seguridad.rol_modulos` lo replica para el servidor y los reportes. La seguridad real está en el backend (permisos por colección y capacidades). Si cambia uno, cambie el otro ([guía](08-GUIA-DE-MODIFICACIONES.md)).
- **Datos comerciales de demostración.** La interfaz los genera con `seed(p)` (determinístico, semilla fija). El esquema `comercial` contiene **exactamente** esos datos y la API `/api/comercial` los sirve. Para operar con datos reales, el siguiente paso es que `seed(p)` lea de esa API (ver guía).
- **CSP.** Algunas plantillas usan `onclick="…"`, por lo que la política permite `script-src-attr 'unsafe-inline'`. Reemplazarlos por `addEventListener` permite endurecerla.
- **Enlaces externos.** El portal enlaza a otros visores publicados en claude.ai (Visor GEOHABITAT, Data Room, Obras Públicas, etc.), igual que el prototipo. Están en `EXT` (`southwinds/00-base-southwinds.js`).
