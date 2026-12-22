# Atlas Ocoro · Southwinds Integrated Development

Plataforma de gestión del desarrollo integrado **Southwinds · Verobel · BENEHOR** (Sarteneja, Corozal, Belice) construida sobre la **Plataforma Atlas Ocoro** de OCORO Software S.R.L., con estructuración técnica de ARQPLAN Internacional.

Este repositorio es el **prototipo publicado convertido en código de producto**: misma interfaz, mismos colores, misma lógica de negocio y mismos datos ficticios, pero organizado en frontend, backend y base de datos para desplegarlo y seguir modificándolo.

> Verificado: las 47 pantallas de los 5 perfiles se compararon píxel a píxel con el prototipo. Coinciden, salvo el suavizado de algunos bordes (1 a 3 píxeles) y dos diferencias que el producto **debe** tener: el POA indica «Base compartida» porque ahora hay base de datos real, y el Administrador general ve los botones para subir fotos. En modo estático (sin servidor) las pantallas probadas son idénticas al píxel.

---

## Estructura

```
atlas-ocoro-southwinds/
├── frontend/                 Interfaz web (responsive: escritorio, tableta y teléfono; instalable como PWA)
│   ├── index.html            Marcado de la pantalla de acceso y del armazón de la aplicación
│   ├── styles/               Estilos en 16 archivos (15 = ajustes responsivos y formularios)
│   │   └── 00-tokens-tema.css  ← colores, tipografías y modo oscuro (línea gráfica Southwinds)
│   ├── js/
│   │   ├── platform/         Capa nueva: configuración, cliente API, autenticación y adaptador de ejecución
│   │   ├── boot.js           Arranque: detecta el modo, carga datos y módulos
│   │   └── app/              Lógica de la aplicación (código del prototipo, separado por módulo)
│   │       ├── core/         Utilidades, sistema francés, ilustraciones, gráficos, acceso y roles
│   │       ├── data/         Generador de datos de demostración comerciales
│   │       ├── views/        Dirección, comercial, obras, finanzas, servicios, propietario
│   │       ├── southwinds/   Portal y módulos M1–M5, búsqueda global, plano georreferenciado
│   │       ├── main.js       Inicio
│   │       └── orden-de-carga.json
│   ├── data/                 Conjuntos de datos: sw-data, poa-data, geo-data (fuente única)
│   └── assets/img/           Logo Southwinds e íconos
├── backend/                  API Node.js + Express
│   ├── src/
│   │   ├── server.js         Servidor: /api, /_blob/:id y el frontend
│   │   ├── rutas/            auth, colecciones (db), archivos, conjuntos de datos, comercial, usuarios, residente, gestión de residentes
│   │   ├── servicios/        permisos, reglas de negocio, cuenta del propietario, push, tiempo real, almacenamiento, auditoría
│   │   └── middleware/       autenticación JWT
│   ├── scripts/              migrar, sembrar, crear-usuario, empaquetar-frontend
│   └── test/                 Pruebas de la API
├── database/
│   ├── migraciones/          001 seguridad · 002 contenido · 003 operación · 004 comercial · 005 app de residentes
│   └── semillas/datos/       Usuarios, roles y módulos, permisos, POA y datos comerciales de demostración
├── movil/                    App de residentes para iOS y Android (Expo), solo propietarios. Ver docs/09
│   ├── app/                  Pantallas (expo-router): ingresar, inicio, cuenta, pagos, servicios, avisos…
│   └── src/                  Cliente de la API, sesión, notificaciones, tema y componentes
├── docs/                     Documentación técnica (empiece por 01-ARQUITECTURA.md)
│   └── referencia/           Prototipo original, para comparar
├── herramientas/             Comparación visual con el prototipo
├── railway.json · Dockerfile · docker-entrypoint.sh · docker-compose.yml · .env.example · api.http · .vscode/
```

## Puesta en marcha (VS Code)

**Requisitos:** Node.js 20 o superior y PostgreSQL 15 o superior (o Docker).

```bash
# 1. Variables de entorno
cp .env.example .env

# 2. Base de datos (si no tiene PostgreSQL instalado)
docker compose up -d db

# 3. Dependencias, tablas y datos de demostración
npm run instalar
npm run db:migrar
npm run db:sembrar

# 4. Levantar la plataforma
npm run dev
```

Abra **http://localhost:3000**. En VS Code también puede usar **Ejecutar y depurar → «Plataforma completa»**.

**Todo con Docker:** `docker compose up --build` y abra http://localhost:3000.

## Despliegue en Railway

Listo para producción: `railway.json` + `Dockerfile` + `docker-entrypoint.sh`. En resumen: conecte el repositorio, agregue PostgreSQL, cargue `DATABASE_URL=${{Postgres.DATABASE_URL}}`, `NODE_ENV=production`, `JWT_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, monte un volumen en `/app/backend/almacenamiento` y genere el dominio. Paso a paso y errores frecuentes: [docs/07-DESPLIEGUE.md](docs/07-DESPLIEGUE.md#opción-recomendada--railway).

**Solo la interfaz, sin servidor:** abra `frontend/index.html` con Live Server (o `npm run estatico`). La plataforma detecta que no hay API y funciona en **modo estático**: perfiles de demostración en el navegador y base en memoria. Sirve para ajustar diseño sin levantar el backend.

## Usuarios

En producción se ingresa con el administrador definido en `ADMIN_EMAIL` / `ADMIN_PASSWORD`, que crea el resto de usuarios en **Usuarios y permisos**. Cada usuario cambia su contraseña en **Mi cuenta** (clic en su avatar).

Perfiles de **demostración** (solo con `npm run db:sembrar` en local o `SEMILLA=demo`):

| Perfil | Correo | Contraseña de demostración |
|---|---|---|
| Administrador general | `admin@atlasocoro.com` | `Atlas2026` |
| Administrador operativo | `operaciones@atlasocoro.com` | `Obra2026` |
| Consultor técnico · análisis urbano | `tecnico@arqplan.com` | `Urbano2026` |
| Inversor · banco | `inversion@atlasocoro.com` | `Banca2026` |
| Propietaria (unidad M3-13) | `m.delgado@correo.com` | `Casa2026` |

Qué ve y qué puede editar cada uno: [docs/03-USUARIOS-Y-ROLES.md](docs/03-USUARIOS-Y-ROLES.md). En producción (`NODE_ENV=production`) el modo demostración queda apagado por defecto y la semilla de producción no crea estos usuarios.

## Documentación

| Documento | Contenido |
|---|---|
| [01 Arquitectura](docs/01-ARQUITECTURA.md) | Capas, flujo de datos, adaptador de ejecución, decisiones |
| [02 Base de datos](docs/02-BASE-DE-DATOS.md) | Esquemas, tablas, vistas, reglas, diagrama entidad–relación |
| [03 Usuarios y roles](docs/03-USUARIOS-Y-ROLES.md) | Perfiles, matriz de módulos, permisos por colección |
| [04 API](docs/04-API.md) | Todos los endpoints con ejemplos |
| [05 Interfaces web y móvil](docs/05-INTERFACES-WEB-Y-MOVIL.md) | Catálogo de pantallas, archivo de cada una, comportamiento en teléfono |
| [06 Lógica de negocio](docs/06-LOGICA-DE-NEGOCIO.md) | Fórmulas y reglas, dónde vive cada una |
| [07 Despliegue](docs/07-DESPLIEGUE.md) | Producción, Docker, respaldos, lista de verificación |
| [08 Guía de modificaciones](docs/08-GUIA-DE-MODIFICACIONES.md) | Cómo cambiar colores, agregar módulos, usuarios o colecciones sin romper nada |
| [09 App móvil de residentes](docs/09-APP-MOVIL-RESIDENTES.md) | App Expo para propietarios: casos de uso, pagos con comprobante, notificaciones, publicación en tiendas |

## Comandos

| Comando | Qué hace |
|---|---|
| `npm run dev` | API + frontend con recarga automática |
| `npm run db:migrar` | Aplica las migraciones pendientes |
| `npm run db:sembrar` | Carga roles, permisos, conjuntos de datos, POA, datos comerciales y usuarios de demostración |
| `npm run db:reiniciar` | Borra y recrea la base (solo desarrollo) |
| `npm run build` | Genera `frontend/dist/app.js` (un archivo, como el prototipo) |
| `npm test` | Pruebas de la API (requiere la base sembrada con la demostración) |
| `npm run usuario:crear -- …` | Crea un usuario desde la terminal (ver docs/03) |
| `npm run movil:instalar` | Instala las dependencias de la app móvil (`movil/`) |
| `npm run movil` | Abre la app móvil con Expo (código QR para Expo Go) |
| `npm run movil:revisar` | Revisión de tipos de la app móvil |
