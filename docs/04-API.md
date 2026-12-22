# 04 · API

Base: `/api`. Respuestas JSON. Autenticación con `Authorization: Bearer <token>`. Errores con forma `{ "codigo": "...", "mensaje": "..." }`; la interfaz decide por `codigo`.

| Código | HTTP | Significado |
|---|---|---|
| `upstream_auth` | 401 | Sin sesión o sesión vencida |
| `credenciales` | 401 | Correo o contraseña incorrectos |
| `cuenta_bloqueada`, `cuenta_inactiva` | 423 | Demasiados intentos o usuario desactivado |
| `not_granted` | 403 | El rol no tiene permiso |
| `not_found` | 404 | No existe |
| `invalid_request` | 400 | Datos mal formados |
| `regla_negocio` | 422 | Viola una regla (presupuesto, pagos, avance…) |
| `solo_propietarios` | 403 | Ingreso desde la app móvil con un rol que no es propietario |
| `too_large`, `unsupported_type`, `quota_or_state` | 413, 415, 409 | Archivos |

En VS Code, `api.http` (extensión REST Client) tiene ejemplos listos.

## Salud
`GET /api/salud` → `{ ok, servicio, modoDemo }` · 503 si la base no responde (Railway lo usa como *healthcheck*).

## Autenticación
| Método | Ruta | Sesión | Descripción |
|---|---|---|---|
| GET | `/auth/perfiles` | no | Tarjetas de la pantalla de acceso, **solo con `DEMO_MODE=true`** (incluye `pass`). En producción devuelve `perfiles: []` para no publicar correos |
| POST | `/auth/ingresar` | no | `{ email, password, dispositivo? }` → `{ token, usuario, permisos }`. 401 credenciales · 423 cuenta bloqueada o inactiva · 429 demasiados intentos fallidos desde la IP. Con `dispositivo: "movil"` (app de residentes) solo ingresan propietarios (403 `solo_propietarios`) y la sesión dura `JWT_EXPIRES_MOVIL` (30 días) |
| GET | `/auth/yo` | sí | Perfil, unidad del propietario y permisos del rol |
| POST | `/auth/salir` | sí | Revoca el token |
| POST | `/auth/cambiar-contrasena` | sí | `{ actual, nueva }` (10+ caracteres, letras y números). 400 si la actual no coincide |

`usuario` tiene la forma del prototipo: `{ email, nombre, cargo, rol, ini, color }`.

`permisos` = `{ rol: {codigo, nombre, insignia, clase_css, descripcion, elige_proyecto, solo_lectura_total}, menu: [{modulo, grupo, etiqueta, orden, acceso}], modulos, colecciones, archivos, usuarios, conjuntos_datos, auditoria }`. La interfaz arma el menú lateral y las franjas «Solo lectura» con `menu`.

## Colecciones (base compartida)
Colecciones: `imagenes`, `modulos`, `evidencias`, `poa_partidas`, `poa_mov`, `poa_indicadores`, `poa_hitos`, `poa_riesgos`, `poa_permisos`.

| Método | Ruta | Equivale en la interfaz | Descripción |
|---|---|---|---|
| GET | `/db/:col` | `onSnapshot` (carga) | `{ docs: [{ id, data, version, updatedAt }] }` |
| GET | `/db/:col/:id` | `doc(id).get()` | Documento; con `?opcional=1` responde `{ exists:false }` en vez de 404 |
| PUT | `/db/:col/:id` | `doc(id).set(obj)` | Crea o reemplaza |
| PATCH | `/db/:col/:id` | `doc(id).update(obj)` | Combina campos (404 si no existe) |
| DELETE | `/db/:col/:id` | `doc(id).delete()` | Elimina |
| GET | `/db/_stream?cols=a,b&token=…` | `onSnapshot` (cambios) | Server-Sent Events: `event: cambio` con `{ coleccion }` |

## Archivos
| Método | Ruta | Descripción |
|---|---|---|
| POST | `/archivos` | multipart, campo `archivo` (y opcional `tipo`) → `{ id, url, sizeBytes, contentType, sha256 }`. Máx. 20 MB. Tipos: imágenes, PDF, video, CSV, JSON, Markdown, texto, XLSX, DOCX, ZIP |
| GET | `/archivos` | `{ assets, usage: { files, bytes, maxFiles, maxBytes } }` |
| DELETE | `/archivos/:id` | `{ deleted }` |
| GET | `/_blob/:id` | Entrega el archivo (fuera de `/api`, igual que el prototipo) |

Requieren la capacidad `archivos`, salvo `/_blob/:id`.

## Conjuntos de datos
| Método | Ruta | Descripción |
|---|---|---|
| GET | `/datos/:clave` | `sw`, `poa` o `geo` → `{ clave, version, actualizado, data }` |
| GET | `/datos/:clave/historial` | Versiones anteriores |
| PUT | `/datos/:clave` | Publica una nueva versión (capacidad `conjuntos_datos`) |

## Comercial
Cada recurso se entrega solo a los roles que ven algún módulo que lo usa (por ejemplo `cargos` → Resumen, Administración financiera, Contabilidad o Estado de cuenta). El Consultor técnico no recibe datos comerciales (403).
| Ruta | Descripción |
|---|---|
| `GET /comercial/proyectos` | Desarrollos (el propietario solo ve el suyo) |
| `GET /comercial/canales` · `/comercial/servicios` | Catálogos |
| `GET /comercial/:proyecto/resumen` | Unidades, vendidas, reservadas, en mora, monto comprometido |
| `GET /comercial/:proyecto/:recurso` | `unidades`, `reservas`, `cargos`, `visitas`, `obras`, `plantas-agua`, `zonas-presion`, `tanques`, `energia-horaria`, `mrv`, `mrv-bitacora` |
| `POST /comercial/:proyecto/cargos/pagos` | **Contabilidad registra un cobro.** `{ ids, medio }`: de 1 a 50 cargos; medio Wire, Zelle, Stripe, PayPal o Transferencia. Exige el módulo `conta` con E (el propietario recibe 403: declara con comprobante en `/residente/pagos`). Los cargos pasan a Pagado. Si se cobra una cuota de una unidad en mora, la unidad vuelve a «vendido» y suma una cuota pagada. 409 si algún cargo ya está pagado o el propietario lo declaró desde la app y está en revisión. Queda en la auditoría (`registrar_pago`) y avisa al propietario. Responde `{ cargos, unidades }` |
| `POST /comercial/:proyecto/cargos` | **Contabilidad crea un cargo.** `{ unidad_id, concepto (3–80), monto (0–100.000) }`. Exige `conta` con E. 404 si la unidad no existe; 422 si está disponible o sin propietario. Id `C<n>`, estado Pendiente. Auditoría `crear_cargo`; avisa al propietario (push y web). Responde 201 con el cargo |
| `POST /comercial/:proyecto/unidades/:id/accion` | **Comercialización.** `{ accion, comprador?, modalidad? }`. Exige `comercial` con E. `reservar` y `vender` (desde disponible; `comprador` 3–120, `modalidad` credito o contado), `confirmar` y `liberar` (desde reservado), `regularizar` (desde mora: vuelve a vendido y suma una cuota). 409 si el estado no lo permite o si se libera una unidad con usuario propietario activo. Auditoría `unidad_<accion>` |

La web en modo API lee `unidades`, `cargos` y `reservas` del desarrollo activo y reemplaza con ellos las cifras de demostración (`frontend/js/app/data/06-sincronizacion-api.js`). Así, Mi propiedad y Contabilidad muestran lo que hay en la base.

## Usuarios (capacidad `usuarios`; la auditoría pide `auditoria`)
| Método | Ruta | Descripción |
|---|---|---|
| GET | `/usuarios` | Lista (activos primero) |
| GET | `/usuarios/roles` | Roles |
| GET | `/usuarios/permisos` | Matriz completa: roles, menú y módulos por rol, colecciones, capacidades |
| GET | `/usuarios/unidades` | Desarrollos y unidades para asignar a un propietario |
| GET | `/usuarios/auditoria?limite=100` | Últimos eventos (máx. 500) |
| POST | `/usuarios` | Crear `{ email, password, nombre, cargo, rol, color?, ini?, proyecto_id?, unidad_id?, mostrar_en_acceso? }`. 409 si el correo existe |
| PATCH | `/usuarios/:id` | Editar esos campos, `activo`, `password` (restablecer) o `desbloquear: true` |
| POST | `/usuarios/:id/cerrar-sesiones` | Revoca todas las sesiones abiertas del usuario |

Reglas que aplica el servidor: rol existente; correo válido y único; propietario con desarrollo y unidad existentes; contraseña de 10+ caracteres con letras y números; **siempre queda al menos un Administrador general activo** (409); nadie puede desactivarse ni cambiarse el rol a sí mismo (409). Cambiar rol, correo o contraseña, o desactivar, cierra las sesiones del usuario.

## App de residentes (`/residente`, solo rol propietario)
Detalle funcional en [09 App móvil de residentes](09-APP-MOVIL-RESIDENTES.md). La unidad es siempre la del usuario de la sesión. Cada ruta exige el módulo indicado en el rol `prop`; las de escritura, con acceso E.

| Método | Ruta | Módulo | Descripción |
|---|---|---|---|
| GET | `/residente/inicio` | `mi` | Proyecto, unidad, resumen del plan, cargos por pagar, alquiler del mes (si tiene `renta`), avisos sin leer, pagos en revisión y `modulos` habilitados |
| GET | `/residente/cuenta` | `cuenta` | Plan con la ventana de cuotas (3 pagadas y 6 por pagar), monto para cancelar el saldo, cargos (`pagable`, `esCuota`), medios de pago y últimos pagos declarados |
| GET | `/residente/recibos/cuotas/:k` | `cuenta` | Recibo `AO-<unidad>-<k>` de una cuota ya pagada (404 si no lo está) |
| GET | `/residente/pagos` | `cuenta` | Pagos declarados |
| GET | `/residente/pagos/:id` | `cuenta` | Detalle, con los cargos incluidos y `comprobanteTipo` |
| GET | `/residente/pagos/:id/comprobante` | `cuenta` | El archivo enviado |
| POST | `/residente/pagos` | `cuenta` E | *multipart*: `tipo` (`cuotas`/`cargos`), `cantidad` (1–24, cuotas) o `cargos` (ids separados por coma), `medio` (Wire, Zelle, Transferencia, PayPal), `referencia`, `fecha_pago` (hasta 365 días atrás, no futura) y el archivo `comprobante` (JPEG, PNG, WebP o PDF, 10 MB). El servidor calcula el monto. 409 si ya hay cuotas en revisión. 422 si un cargo está pagado, en revisión o es una cuota |
| GET | `/residente/consumos` | `consumos` | Energía, agua, fracción solar, CO₂ evitado y presión de su zona |
| GET | `/residente/alquiler` | `renta` | Ocupación, reservas y liquidación del mes |
| GET | `/residente/servicios` | `servicios` | Catálogo con precio y período (día o mes) |
| GET | `/residente/solicitudes` | `servicios` | Sus solicitudes |
| POST | `/residente/solicitudes` | `servicios` E | `{ servicio, cantidad, fecha_inicio, nota? }`. Hasta 24 meses o 60 días; inicio entre hoy y un año. Crea el cargo `SV<id>` pendiente |
| POST | `/residente/solicitudes/:id/cancelar` | `servicios` E | Solo en estado Solicitada; quita su cargo |
| GET | `/residente/avisos` | `portal` | Avisos vigentes del proyecto, con `leido` |
| POST | `/residente/avisos/leidos` | `portal` | `{ ids? }`; sin `ids` marca todos |
| POST | `/residente/dispositivos` | — | `{ token, plataforma }`: registra el token Expo del teléfono para las notificaciones |
| POST | `/residente/dispositivos/baja` | — | `{ token }`: al cerrar sesión |

## Gestión de la app de residentes (`/gestion-residentes`, módulo `residentes`)
Para el administrador y el operativo. Las acciones piden el módulo con acceso E; validar o rechazar pagos pide además `conta` con E.

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/gestion-residentes/resumen?proyecto=` | Pagos por revisar, solicitudes abiertas, avisos vigentes, propietarios con la app |
| GET | `/gestion-residentes/pagos?proyecto=&estado=` | Pagos declarados |
| GET | `/gestion-residentes/pagos/:id/comprobante` | Comprobante (archivo privado) |
| POST | `/gestion-residentes/pagos/:id/validar` | Avanza el plan (cuotas; exige que la primera sea la siguiente impaga) o marca Pagado los cargos. Emite el recibo `AO-<unidad>-P<id>` y notifica |
| POST | `/gestion-residentes/pagos/:id/rechazar` | `{ motivo }` (5–300 caracteres). Notifica |
| GET | `/gestion-residentes/solicitudes?proyecto=&estado=` | Solicitudes de servicio |
| PATCH | `/gestion-residentes/solicitudes/:id` | `{ estado }`: Solicitada → Programada → Completada, o Cancelada (`motivo?`; quita el cargo). Notifica |
| GET | `/gestion-residentes/avisos?proyecto=` | Avisos |
| POST | `/gestion-residentes/avisos` | `{ proyecto_id, tipo, titulo, cuerpo }`; tipo: general, servicio, clima o pagos. Notifica a los propietarios del proyecto |
| POST | `/gestion-residentes/avisos/:id/retirar` | Deja de mostrarlo |
| GET | `/gestion-residentes/push?proyecto=` | Diagnóstico: `habilitado`, `tokenExpo`, `enviados`, `entregados`, `fallidos`, `ultimoEnvio`, `ultimoError {codigo, mensaje, en}`, `credenciales` (`ok`, `error` o null) y `dispositivos` (propietario, unidad, plataforma, registrado). Los contadores son del proceso |
| POST | `/gestion-residentes/push/prueba` | `{ proyecto_id, usuario_id? }`: envía una notificación de prueba a todos los propietarios del desarrollo o a uno. Responde `{ dispositivos, aceptados, … }`. Auditoría `prueba_push` |

## Eventos en tiempo real (`/eventos`)
| Método | Ruta | Descripción |
|---|---|---|
| GET | `/eventos/_stream?token=` | Server-Sent Events, `event: aviso`. Cada `data` es JSON `{ tipo, titulo, cuerpo, pantalla?, autor?, proyecto, en, … }`. El usuario recibe los de su cuenta; el propietario, además, los avisos de su desarrollo; quien tiene `residentes` o `conta`, los del equipo (canal `gestion`). 401 sin sesión |
