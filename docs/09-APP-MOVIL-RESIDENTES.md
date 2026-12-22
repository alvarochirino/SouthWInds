# 09 · App móvil de residentes

**Southwinds Residentes** es la app para iOS y Android de los **propietarios** del desarrollo. Está hecha con Expo (React Native) y vive en la carpeta `movil/`.

No tiene base de datos ni reglas de negocio propias. Habla con la misma API de la plataforma (`/api/residente`). El servidor calcula cada monto y valida cada acción con los mismos permisos de rol que la web.

> La plataforma web ya se adapta al teléfono (ver [05](05-INTERFACES-WEB-Y-MOVIL.md)). Esa vista adaptable es para el equipo de Atlas y Southwinds. La app es solo para los propietarios.

## Qué puede hacer el propietario

| Caso de uso | Pantalla | Módulo del rol `prop` | Regla que aplica el servidor |
|---|---|---|---|
| CU-01 Ingresar y mantener la sesión | Ingresar | — | Solo usuarios con rol `prop` y unidad asignada. Sesión de 30 días (`JWT_EXPIRES_MOVIL`), revocable como las de la web |
| CU-02 Ver el resumen de su casa | Inicio | `mi` | Plan, próxima cuota, cargos por pagar, alquiler del mes, avisos sin leer |
| CU-03 Consultar el estado de cuenta | Mi cuenta | `cuenta` | Sistema francés: lote 24 % a 60 meses con 20 % de impuesto; vivienda 10 % a 120 meses con 10 % de inicial y 3 % de impuesto. Cuota 1 el 20-03-2024 |
| CU-04 Descargar el recibo de una cuota pagada | Recibo | `cuenta` | Solo cuotas ya pagadas. Número `AO-<unidad>-<k>` |
| CU-05 Declarar un pago con comprobante | Declarar pago | `cuenta` (E) | Las cuotas se pagan **en orden**, desde la siguiente impaga, hasta 24 a la vez. Solo una declaración de cuotas en revisión por unidad. El monto lo calcula el servidor |
| CU-06 Seguir sus pagos declarados | Pagos declarados, Detalle | `cuenta` | En revisión → Validado (con recibo) o Rechazado (con motivo) |
| CU-07 Pedir un servicio para su casa | Servicios | `servicios` (E) | El precio sale del catálogo del servidor. Cada solicitud crea un **cargo pendiente** en el estado de cuenta |
| CU-08 Cancelar una solicitud | Mis solicitudes | `servicios` (E) | Solo mientras está «Solicitada»; se quita su cargo, salvo que ya esté pagado o en revisión |
| CU-09 Ver su alquiler vacacional | Mi alquiler | `renta` | Neto = bruto − comisión del canal − gestión 20 % − limpieza US$ 55 por reserva |
| CU-10 Ver sus consumos | Mis consumos | `consumos` | Energía a US$ 0,28/kWh, agua a US$ 4,50/m³, CO₂ con 0,55 kg/kWh, presión del agua según su manzano |
| CU-11 Leer los avisos | Avisos | `portal` | Al abrirlos quedan leídos. Llegan también como notificación |
| CU-12 Recibir notificaciones | — | — | Aviso nuevo, pago validado o rechazado, cambio de estado de una solicitud |
| CU-13 Cambiar su contraseña | Más → Cambiar contraseña | — | 10 o más caracteres, con letras y números; cierra las demás sesiones |

Si un módulo se le quita al rol `prop` desde «Usuarios y permisos», su pestaña desaparece de la app y el servidor rechaza sus rutas.

## Del lado de la administración

En la web, **Dirección → App de residentes** (módulo `residentes`; lo tienen el administrador y el operativo) tiene cuatro pestañas:

- **Pagos declarados.** Abrir el comprobante, validar o rechazar con motivo. Validar exige además el módulo `conta` con edición, que hoy solo tiene el administrador.
  - Al validar cuotas, el plan de la unidad avanza y sus cargos «Cuota…» pendientes pasan a Pagado.
  - Al validar cargos, esos cargos pasan a Pagado.
  - En ambos casos se emite el recibo `AO-<unidad>-P<id>` y el propietario recibe una notificación.
- **Solicitudes de servicio.** Solicitada → Programada → Completada, o Cancelada (también quita el cargo).
- **Avisos.** Publicar (notifica a todos los propietarios del proyecto) o retirar.
- **Notificaciones.** Estado del envío push (credenciales verificadas con los recibos de Expo, enviados, entregados, fallidos y el último error con su explicación), teléfonos registrados por propietario y el botón **Enviar prueba** (a todos o a uno).

El menú muestra al lado de «App de residentes» un contador con los pagos por revisar más las solicitudes abiertas, que se actualiza solo.

```
Propietario (app)                 Servidor                         Administración (web)
─────────────────                 ────────                         ────────────────────
Elige cuotas o cargos  ──►  calcula el monto
Paga por su banco
Envía referencia +     ──►  guarda el comprobante (privado)
comprobante                  estado «En revisión»        ──►   ve el pago y el comprobante
                                                                confirma el ingreso del dinero
                             avanza el plan / paga cargos ◄──   Validar  (o Rechazar + motivo)
Recibe notificación    ◄──   emite el recibo, envía push
Descarga el recibo
```

## La misma cuenta en la web

En modo API, las vistas web del propietario (**Mi propiedad**) y la **Contabilidad** del administrador leen las cifras de la base (`frontend/js/app/data/06-sincronizacion-api.js`). Así, lo que ocurre en la app se ve en la web y viceversa:

- En **Estado de cuenta** de la web, el propietario declara cuotas o cargos con el mismo formulario de comprobante que en la app (`/residente/pagos`). Ve sus pagos «En revisión», validados (con recibo) o rechazados (con motivo).
- En **Servicios** de la web, las solicitudes son reales (`/residente/solicitudes`) y se pueden cancelar mientras estén «Solicitada».
- En **Contabilidad**, el libro de cargos es el de la base. «Registrar pago» lo guarda el servidor (`POST /comercial/:proyecto/cargos/pagos`). Un cargo que el propietario ya declaró desde la app aparece «En revisión» y remite a **App de residentes**: no se puede cobrar dos veces.
- Las cifras se vuelven a consultar al abrir esas vistas, como máximo cada 10 segundos, y después de cada acción.

- En **Contabilidad**, **Nuevo cargo** (expensas, reparaciones, otros servicios) crea el cargo en la base (`POST /comercial/:proyecto/cargos`, numerado C1, C2…). Solo a unidades reservadas o vendidas. El propietario lo ve en su estado de cuenta y recibe la notificación.
- En **Comercialización**, reservar, vender, confirmar, liberar y regularizar se guardan en la base y quedan auditados (`POST /comercial/:proyecto/unidades/:id/accion`). No se libera una unidad con un usuario propietario activo. Si la unidad en mora tiene una cuota pendiente, «Registrar pago» lleva a Contabilidad para cobrarla allí (emite el recibo y avanza el plan).
- En **Mi unidad**, el propietario ve los avisos de la administración; al abrirlos quedan leídos también en la app.
- En **Usuarios y permisos**, un propietario solo se asigna a una unidad reservada o vendida: primero se registra la venta.

Sin servidor (modo estático), la web conserva el comportamiento del prototipo con datos en memoria.

### Tiempo real entre la app y la web

Cada acción de negocio emite un evento (`backend/src/servicios/tiempo-real.js`, PostgreSQL `LISTEN/NOTIFY`, canal `atlas_cambios`):

| Canal | Quién lo escucha | Qué lleva |
|---|---|---|
| `usuario:<id>` | El propietario (web) y, por push, su teléfono | Pago validado o rechazado, cobro registrado, cargo nuevo, solicitud programada o completada |
| `propietarios:<desarrollo>` | Los propietarios del desarrollo | Avisos de la administración |
| `gestion` | Usuarios con «App de residentes» o «Contabilidad» | Pago declarado, solicitud nueva o cancelada, validaciones, cobros, cargos y cambios de unidades |

La web los recibe por `GET /api/eventos/_stream?token=…` (Server-Sent Events): muestra el mensaje, actualiza el contador del menú y vuelve a leer la vista abierta. No muestra los mensajes de las acciones propias. La app los recibe como notificación push. Funciona con varias instancias del servidor, porque el reparto lo hace PostgreSQL.

## Cómo se protegen los datos

- Un propietario solo ve su unidad. La unidad sale de la sesión, nunca de un parámetro que envíe la app.
- Los comprobantes se guardan como archivos **privados** (`operacion.archivos.privado`). La ruta pública `/_blob` no los sirve. Solo se descargan con sesión: el dueño desde `/residente/pagos/:id/comprobante` y la administración desde `/gestion-residentes/pagos/:id/comprobante`.
- Se aceptan imágenes JPEG, PNG o WebP y PDF, de hasta 10 MB, y se respeta la cuota de almacenamiento.
- La app guarda el token en el llavero del teléfono (`expo-secure-store`).
- Cada declaración, validación, rechazo, solicitud y aviso queda en `seguridad.auditoria`.

## Estructura de la carpeta

```
movil/
├── app.config.ts          Nombre, ícono, permisos, URL de la API, proyecto EAS
├── eas.json               Perfiles de compilación (development, preview, production)
├── assets/                Ícono, splash y logo, generados del logo de la plataforma
├── app/                   Pantallas (expo-router: un archivo = una ruta)
│   ├── _layout.tsx        Fuentes, caché de datos, guardia de sesión
│   ├── (auth)/ingresar.tsx
│   └── (app)/             Con sesión
│       ├── _layout.tsx    Pestañas: Inicio, Mi cuenta, Servicios, Avisos, Más
│       ├── index.tsx      Inicio
│       ├── cuenta.tsx     Estado de cuenta
│       ├── pagar.tsx      Declarar pago
│       ├── pagos.tsx      Pagos declarados
│       ├── pago/[id].tsx  Detalle del pago
│       ├── recibo/[k].tsx Recibo de una cuota
│       ├── servicios.tsx  Catálogo y solicitud
│       ├── solicitudes.tsx
│       ├── avisos.tsx
│       ├── consumos.tsx
│       ├── alquiler.tsx
│       ├── mas.tsx        Perfil, accesos y cierre de sesión
│       └── contrasena.tsx
└── src/
    ├── api/               Cliente HTTP, tipos y llamadas a /api/residente
    ├── sesion.tsx         Sesión del propietario
    ├── push.ts            Registro del teléfono para notificaciones
    ├── avisos-push.ts     Qué hacer al tocar o recibir una notificación
    ├── comprobante.ts     Foto (cámara o galería, reducida a 1600 px) o PDF
    ├── recibo.ts          Recibo en PDF para compartir
    ├── tema.ts            Colores y tipografías de la plataforma web, claro y oscuro
    ├── formato.ts         Montos, fechas (hora de Belice) y plurales
    ├── ui.tsx             Componentes comunes
    └── iconos.tsx
```

Del lado del servidor:

| Archivo | Qué contiene |
|---|---|
| `database/migraciones/005_app_residentes.sql` | Esquema `residente`: dispositivos, avisos, avisos leídos, pagos y solicitudes |
| `backend/src/rutas/residente.js` | API de la app, solo para propietarios |
| `backend/src/rutas/gestion-residentes.js` | API de la administración |
| `backend/src/servicios/cuenta-propietario.js` | Plan de pagos, recibos y liquidación de alquiler. Es la misma fórmula del frontend (`core/03`, `core/05`), ahora en el servidor |
| `database/migraciones/006_cargos_manuales.sql` | Numeración de los cargos creados desde Contabilidad |
| `backend/src/servicios/push.js` | Envío por Expo Push (→ Firebase FCM y APNs), recibos de entrega, limpieza de tokens vencidos, diagnóstico |
| `backend/src/rutas/eventos.js` | Canal de eventos en tiempo real para la web |
| `frontend/js/app/views/direccion/residentes-app.js` | Pantalla web «App de residentes» |
| `backend/test/residente.test.js`, `contabilidad.test.js`, `comunicacion.test.js` | Reglas, permisos, eventos y diagnóstico push |

## Puesta en marcha (desarrollo)

Requiere Node 22 y la API funcionando (`npm run dev` en la raíz).

```bash
npm run movil:instalar
cp movil/.env.example movil/.env
# En movil/.env, EXPO_PUBLIC_API_URL debe apuntar a la API.
# En un teléfono real use la IP de su PC en la red local: http://192.168.1.50:3000/api
npm run movil
```

Escanee el código QR con **Expo Go** (Android) o con la cámara (iOS). Ingrese con un propietario; en la demostración, `m.delgado@correo.com` / `Casa2026` (unidad M3-13).

Para probarla en el navegador, defina `CORS_ORIGENES=http://localhost:8081` en el `.env` de la API y ejecute `npm --prefix movil run web`. La cámara y las notificaciones solo funcionan en el teléfono.

Revisión de tipos: `npm run movil:revisar`. Diagnóstico de Expo: `npm --prefix movil run doctor`.

## Publicar en las tiendas

1. Cree una cuenta en [expo.dev](https://expo.dev) e instale EAS: `npm i -g eas-cli`, luego `eas login`.
2. En `movil/`, ejecute `eas init`. Copie el *projectId* que devuelve en la variable `EAS_PROJECT_ID`, o en `extra.eas.projectId` de `app.config.ts`. Sin él no se generan tokens de notificación.
3. En `eas.json`, reemplace `https://REEMPLACE-CON-SU-DOMINIO.up.railway.app/api` por la URL pública de la API en Railway, en los tres perfiles.
4. **Android: notificaciones con Firebase** (ver la sección siguiente).
5. **iOS.** Necesita una cuenta de Apple Developer. EAS crea los certificados y la clave de notificaciones (APNs) la primera vez que compila (`eas build -p ios`, responda «sí» a «Generate a new Apple Push Notifications service key»).
6. Para compilar una versión de prueba instalable, use `npm --prefix movil run build:android` (o `build:ios`). Para las tiendas, use `eas build --profile production` y después `eas submit`.

El identificador de la app es `bz.southwinds.residentes` en las dos plataformas. Si lo cambia, hágalo antes de publicar por primera vez.

## Notificaciones push con Firebase

```
Servidor (Railway) ──► Expo Push Service ──► Firebase Cloud Messaging (FCM v1) ──► Android
                                         └─► Apple Push Notification service   ──► iPhone
```

El servidor no guarda claves de Firebase: envía al servicio de Expo, que entrega con las credenciales cargadas en EAS. A los 60 s lee el **recibo** de cada envío: si Firebase rechaza las credenciales, la pestaña **Notificaciones** lo muestra (`InvalidCredentials`, `MismatchSenderId`…) con la solución. Los tokens de teléfonos desinstalados (`DeviceNotRegistered`) se borran solos. Si Firebase renueva el token del teléfono, la app lo vuelve a registrar.

**Configuración (una sola vez):**

1. En [console.firebase.google.com](https://console.firebase.google.com): **Agregar proyecto** (Analytics no hace falta).
2. **Agregar app → Android**, paquete `bz.southwinds.residentes`. Descargue **google-services.json**.
3. Cargue el archivo en EAS como variable de tipo archivo (no se sube a git, `movil/.gitignore` lo excluye):
   ```bash
   cd movil
   eas env:create --name GOOGLE_SERVICES_JSON --type file --value ./google-services.json --visibility secret --environment production --environment preview --environment development
   ```
   `app.config.ts` lo toma de esa variable. En local basta dejar el archivo en `movil/google-services.json`.
4. Firebase → ⚙ **Configuración del proyecto → Cuentas de servicio → Generar nueva clave privada** (JSON de la cuenta de servicio, FCM HTTP v1).
5. Súbala a EAS: `eas credentials` → Android → production → **Google Service Account → Manage your Google Service Account Key for Push Notifications (FCM V1) → Upload a new service account key**.
6. Compile (`npm --prefix movil run build:android`), instale la APK, ingrese como propietario y permita las notificaciones.
7. En la web, **App de residentes → Notificaciones**: el teléfono aparece en la lista; pulse **Probar**. Al minuto «Credenciales» pasa a «verificadas».

## Variables del servidor

| Variable | Valor por defecto | Para qué |
|---|---|---|
| `JWT_EXPIRES_MOVIL` | `30d` | Duración de la sesión de la app |
| `PUSH_HABILITADO` | `true` | `false` desactiva el envío de notificaciones |
| `EXPO_ACCESS_TOKEN` | vacío | Solo si activa *Enhanced security for push notifications* en Expo |
| `PUSH_ESPERA_RECIBOS_MS` | `60000` | Espera antes de consultar los recibos de entrega |
| `CORS_ORIGENES` | vacío | Orígenes web que pueden llamar a la API. Solo para probar la app en el navegador |

## Límites conocidos

- **El alquiler y los consumos muestran un mes fijo** (octubre y septiembre de 2026), igual que la web. Cuando existan lecturas reales de medidores y reservas, cambie `PERIODO_ALQUILER` y `PERIODO_CONSUMOS` en `cuenta-propietario.js`, o el cálculo de la ruta.
- **No hay pago en línea.** Se eligió el pago declarado con comprobante: el propietario paga por su banco y la administración confirma.
- **Solo en español**, como se definió.
