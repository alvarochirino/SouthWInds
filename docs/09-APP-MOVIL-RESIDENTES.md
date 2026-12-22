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
| CU-11 Leer los avisos | Avisos | `mi` | Al abrirlos quedan leídos. Llegan también como notificación |
| CU-12 Recibir notificaciones | — | — | Aviso nuevo, pago validado o rechazado, cambio de estado de una solicitud |
| CU-13 Cambiar su contraseña | Más → Cambiar contraseña | — | 10 o más caracteres, con letras y números; cierra las demás sesiones |

Si un módulo se le quita al rol `prop` desde «Usuarios y permisos», su pestaña desaparece de la app y el servidor rechaza sus rutas.

## Del lado de la administración

En la web, **Dirección → App de residentes** (módulo `residentes`; lo tienen el administrador y el operativo) tiene tres pestañas:

- **Pagos declarados.** Abrir el comprobante, validar o rechazar con motivo. Validar exige además el módulo `conta` con edición, que hoy solo tiene el administrador.
  - Al validar cuotas, el plan de la unidad avanza y sus cargos «Cuota…» pendientes pasan a Pagado.
  - Al validar cargos, esos cargos pasan a Pagado.
  - En ambos casos se emite el recibo `AO-<unidad>-P<id>` y el propietario recibe una notificación.
- **Solicitudes de servicio.** Solicitada → Programada → Completada, o Cancelada (también quita el cargo).
- **Avisos.** Publicar (notifica a todos los propietarios del proyecto) o retirar.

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
| `backend/src/servicios/push.js` | Envío por el servicio de Expo |
| `frontend/js/app/views/direccion/residentes-app.js` | Pantalla web «App de residentes» |
| `backend/test/residente.test.js` | 13 pruebas de reglas y permisos |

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
4. **Android: notificaciones.** Cree un proyecto en Firebase y agregue una app Android con el paquete `bz.southwinds.residentes`. Descargue `google-services.json` a `movil/` y descomente `googleServicesFile` en `app.config.ts`. Luego suba la clave de cuenta de servicio FCM v1 con `eas credentials`.
5. **iOS.** Necesita una cuenta de Apple Developer. EAS crea los certificados y la clave de notificaciones (APNs) la primera vez que compila.
6. Para compilar una versión de prueba instalable, use `npm --prefix movil run build:android` (o `build:ios`). Para las tiendas, use `eas build --profile production` y después `eas submit`.

El identificador de la app es `bz.southwinds.residentes` en las dos plataformas. Si lo cambia, hágalo antes de publicar por primera vez.

## Variables del servidor

| Variable | Valor por defecto | Para qué |
|---|---|---|
| `JWT_EXPIRES_MOVIL` | `30d` | Duración de la sesión de la app |
| `PUSH_HABILITADO` | `true` | `false` desactiva el envío de notificaciones |
| `EXPO_ACCESS_TOKEN` | vacío | Solo si activa *Enhanced security for push notifications* en Expo |
| `CORS_ORIGENES` | vacío | Orígenes web que pueden llamar a la API. Solo para probar la app en el navegador |

## Límites conocidos

- **Las vistas web «Mi propiedad» y «Contabilidad» no muestran los pagos validados desde la app.** El frontend web todavía genera sus datos comerciales en el navegador, como el prototipo, y no los lee de `/api/comercial`. Mientras eso no cambie, lo que valida la administración se refleja en la base de datos, en la app y en «App de residentes», pero no en esas dos vistas.
- **El alquiler y los consumos muestran un mes fijo** (octubre y septiembre de 2026), igual que la web. Cuando existan lecturas reales de medidores y reservas, cambie `PERIODO_ALQUILER` y `PERIODO_CONSUMOS` en `cuenta-propietario.js`, o el cálculo de la ruta.
- **No hay pago en línea.** Se eligió el pago declarado con comprobante: el propietario paga por su banco y la administración confirma.
- **Solo en español**, como se definió.
