# 03 · Usuarios y roles

## Modelo de permisos (resumen)

Los permisos se definen **en un solo lugar** y el servidor los aplica en cada petición:

| Nivel | Qué controla | Dónde se define | Tabla |
|---|---|---|---|
| Módulos | Qué pantallas ve cada rol y si son **Edición (E)** o **Lectura (L)** | `database/semillas/datos/roles-y-modulos.json` | `seguridad.rol_modulos` |
| Colecciones | Lectura / escritura de los datos compartidos (`/api/db`) | `database/semillas/datos/permisos.json` | `seguridad.permisos_coleccion` |
| Capacidades | Archivos, usuarios, conjuntos de datos, auditoría | `permisos.json` | `seguridad.capacidades_rol` |
| Alcance | El propietario solo ve su desarrollo y su unidad | `proyecto_id` / `unidad_id` del usuario | `seguridad.usuarios` |

Al ingresar, `/api/auth/ingresar` y `/api/auth/yo` devuelven el menú del rol; la interfaz lo dibuja tal cual (en modo estático usa la copia de `core/06-acceso-y-roles.js`). La pantalla **Usuarios y permisos** muestra la matriz vigente.

## Usuarios del sistema

| Perfil | Correo | Contraseña de demostración | Nombre en pantalla | Rol (código) | Alcance |
|---|---|---|---|---|---|
| Administrador general | `admin@atlasocoro.com` | `Atlas2026` | Álvaro Chirino | `admin` | Todo el sistema, usuarios y marca |
| Administrador operativo | `operaciones@atlasocoro.com` | `Obra2026` | Coordinación de Obra | `operativo` | Seguimiento de obra, análisis urbano, servicios y respaldos climáticos |
| Consultor técnico · análisis urbano | `tecnico@arqplan.com` | `Urbano2026` | Consultoría técnica ARQPLAN | `tecnico` | Análisis urbano–construcción y verificación de parámetros |
| Inversor · banco | `inversion@atlasocoro.com` | `Banca2026` | Comité de inversión | `inversor` | Lectura de avance, finanzas y preparación climática |
| Propietaria | `m.delgado@correo.com` | `Casa2026` | María Delgado | `prop` | Su unidad, pagos, consumos y alquiler · unidad **M3-13** de Paraíso Escondido |

- Las contraseñas se guardan con **bcrypt**; nunca en texto plano en la base.
- Con `DEMO_MODE=true`, la pantalla de acceso muestra las tarjetas de perfil (usuarios con `mostrar_en_acceso`) y, al elegir una, completa las credenciales de prueba (como el prototipo).
- Con `DEMO_MODE=false` (por defecto en producción) **no se muestran tarjetas ni se publica la lista de usuarios**: solo el formulario de correo y contraseña.
- Los cinco usuarios de demostración solo se crean con la semilla de demostración (`npm run db:sembrar` o `SEMILLA=demo`). La semilla de producción no los crea.
- El color y las iniciales del avatar vienen de la tabla `seguridad.usuarios`.

## Matriz de módulos por rol

«Completo» = ve y puede modificar. «Lectura» = ve el módulo con la franja «Solo lectura» y sin acciones de edición. «—» = el módulo no aparece en su menú.

| Módulo | Clave | Administrador general | Administrador operativo | Consultor técnico | Inversor · banco | Propietario |
|---|---|---|---|---|---|---|
| Portal de módulos | `portal` | Completo | Completo | Completo | Lectura | Completo |
| Resumen | `resumen` | Completo | Completo | — | Lectura | — |
| Imágenes del sistema | `imagenes` | Completo | — | — | — | — |
| Usuarios y permisos | `usuarios` | Completo | — | — | — | — |
| App de residentes | `residentes` | Completo | Completo | — | — | — |
| Comercialización | `comercial` | Completo | Lectura | — | — | — |
| Alquileres vacacionales | `alquiler` | Completo | Lectura | — | — | — |
| Visor de avance GEOHABITAT | `geohabitat` | Completo | Completo | Lectura | Lectura | — |
| Obras y unidades | `obras` | Completo | Completo | — | — | — |
| Gestión de obras GEOHABITAD | `gestionobras` | Completo | Completo | — | — | — |
| Data Room | `dataroom` | Completo | Completo | Lectura | — | — |
| Análisis urbano–construcción | `urbano` | Completo | Completo | Completo | — | — |
| POA 2027 · Presupuesto | `poa` | Completo | Completo | — | Lectura | — |
| Administración financiera | `finanzas` | Completo | — | — | Lectura | — |
| Contabilidad | `conta` | Completo | — | — | — | — |
| Energía solar | `energia` | Completo | Completo | — | — | — |
| Agua y desalinización | `agua` | Completo | Completo | — | — | — |
| MRV de carbono | `mrv` | Completo | Completo | — | — | — |
| Finanzas climáticas y agua | `respaldos` | Completo | Completo | — | Lectura | — |
| Mi unidad | `mi` | — | — | — | — | Completo |
| Estado de cuenta | `cuenta` | — | — | — | — | Completo |
| Mis consumos | `consumos` | — | — | — | — | Completo |
| Mi alquiler | `renta` | — | — | — | — | Completo |
| Servicios | `servicios` | — | — | — | — | Completo |

Fuente: `database/semillas/datos/roles-y-modulos.json` → `seguridad.rol_modulos` (y su copia para modo estático en `frontend/js/app/core/06-acceso-y-roles.js`).

Otros comportamientos por rol (del prototipo):
- **Administrador general** y **Administrador operativo** pueden cambiar el desarrollo comercial activo (selector «Comercial» de la barra superior).
- Todos excepto el propietario tienen el selector «Distrito» (D1–D8, Reserva Natural o todo el plan maestro).
- El **propietario** entra directo a su portal y solo ve su unidad (M3-13, Villa, Paraíso Escondido), su estado de cuenta, sus consumos, su alquiler y los servicios.
- El **propietario** es el único rol que puede usar la **app móvil de residentes** ([09](09-APP-MOVIL-RESIDENTES.md)). Allí sus módulos `mi`, `cuenta`, `consumos`, `renta` y `servicios` encienden o apagan las pestañas, y el servidor los exige en cada ruta de `/api/residente`.
- En «App de residentes», el administrador y el operativo atienden solicitudes y publican avisos. **Validar o rechazar pagos** exige además el módulo `conta` con edición, que hoy solo tiene el administrador general.

## Permisos sobre los datos (los aplica el servidor)

L = lectura · L+E = lectura y escritura · — = sin acceso.

| Colección | Tabla | admin | operativo | tecnico | inversor | prop |
|---|---|---|---|---|---|---|
| `imagenes` | `operacion.imagenes` | L+E | L | L | L | L |
| `modulos` | `operacion.modulos` | L+E | L+E | L | L | — |
| `evidencias` | `operacion.evidencias` | L+E | L+E | — | L | — |
| `poa_partidas` | `operacion.poa_partidas` | L+E | L+E | — | L | — |
| `poa_mov` | `operacion.poa_mov` | L+E | L+E | — | L | — |
| `poa_indicadores` | `operacion.poa_indicadores` | L+E | L+E | — | L | — |
| `poa_hitos` | `operacion.poa_hitos` | L+E | L+E | — | L | — |
| `poa_riesgos` | `operacion.poa_riesgos` | L+E | L+E | — | L | — |
| `poa_permisos` | `operacion.poa_permisos` | L+E | L+E | — | L | — |

`imagenes` además se puede leer **sin sesión**: la foto de acceso aparece en la pantalla de login.

### Capacidades

| Rol | Capacidades |
|---|---|
| `admin` | archivos, usuarios, conjuntos_datos, auditoria |
| `operativo` | archivos |
| `tecnico` | — |
| `inversor` | — |
| `prop` | — |

- `archivos`: subir y quitar fotos, documentos de obra y evidencias.
- `usuarios`: crear, editar, activar/desactivar, restablecer contraseñas y cerrar sesiones (`/api/usuarios`).
- `auditoria`: consultar el registro de eventos (`/api/usuarios/auditoria`).
- `conjuntos_datos`: publicar nuevas versiones de los conjuntos `sw`, `poa`, `geo`.

### Datos comerciales (`/api/comercial`)
Cada recurso se entrega solo a los roles que ven algún módulo que lo usa (el Consultor técnico, por ejemplo, no recibe datos comerciales). El propietario solo recibe su unidad, sus cargos y sus reservas, y solo de su desarrollo. Registrar el cobro de un cargo (`POST /api/comercial/:proyecto/cargos/pagos`) exige el módulo Contabilidad con edición, que hoy solo tiene el Administrador general. El propietario no registra cobros: declara sus pagos con comprobante y la administración los valida. Crear cargos (`POST /api/comercial/:proyecto/cargos`) también exige Contabilidad con edición. Cambiar el estado de una unidad (`POST /api/comercial/:proyecto/unidades/:id/accion`) exige Comercialización con edición (solo el Administrador general; el Operativo la ve en lectura, sin botones).

## Seguridad de la sesión

- Contraseñas con **bcrypt** (costo 12); mínimo 10 caracteres con letras y números.
- Token JWT de 8 horas (`JWT_EXPIRES`), guardado en `sessionStorage`: se cierra al cerrar la pestaña, como en el prototipo.
- En la app móvil, solo para propietarios: token de 30 días (`JWT_EXPIRES_MOVIL`), guardado en el llavero del teléfono. Se revoca igual que el de la web, al salir, al cambiar la contraseña o desde «Cerrar sesiones». Un usuario de otro rol que intente ingresar en la app recibe 403 `solo_propietarios`, después de validar su contraseña.
- «Salir» revoca el token en el servidor. Cambiar la contraseña, el correo o el rol, o desactivar al usuario, revoca todas sus sesiones. El administrador también puede **cerrar sus sesiones** a mano.
- 5 intentos fallidos bloquean la cuenta 15 minutos (el administrador puede desbloquearla). Además, más de 30 intentos fallidos por IP en 15 minutos devuelven 429 (`LOGIN_RATE_LIMIT`).
- Una cuenta desactivada solo se informa como tal después de validar su contraseña: el formulario no revela qué correos existen.
- Siempre queda al menos un Administrador general activo, y nadie puede desactivarse ni cambiarse el rol a sí mismo.
- Toda alta, cambio, ingreso, ingreso fallido y salida queda en `seguridad.auditoria` (pestaña **Auditoría**).

## Crear usuarios

**Desde la interfaz (recomendado):** Administrador general → **Usuarios y permisos** → **Nuevo usuario**. Para un propietario, elija el perfil «Propietario» y luego el desarrollo y la unidad. La unidad debe estar reservada o vendida: registre antes la venta en **Comercialización**. Cada usuario cambia su contraseña desde **Mi cuenta** (clic en su avatar, arriba a la derecha).

**Primer administrador en producción:** variables `ADMIN_EMAIL`, `ADMIN_PASSWORD` y `ADMIN_NOMBRE` antes del primer despliegue (ver [07](07-DESPLIEGUE.md)).

**Desde la terminal:**

```bash
npm --prefix backend run usuario:crear -- --email ana@empresa.com --nombre "Ana Pérez" --cargo "Analista de obra" --rol operativo --password "una-clave-larga"
# Propietario: agregue --proyecto sart --unidad M1-05
```

Desde la API (Administrador general):
```http
POST /api/usuarios
{ "email": "ana@empresa.com", "password": "una-clave-larga", "nombre": "Ana Pérez", "cargo": "Analista de obra", "rol": "operativo" }
```


