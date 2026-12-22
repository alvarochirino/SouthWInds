# 05 · Interfaces web y móvil

## Una sola interfaz, adaptable

El prototipo es una **aplicación web adaptable**: no tiene una aplicación nativa separada. La misma interfaz funciona en escritorio, tableta y teléfono, y se puede **instalar como aplicación** (PWA: `manifest.webmanifest` e íconos en `assets/img/`) desde Chrome o Safari con «Agregar a pantalla de inicio».

| Ancho de pantalla | Comportamiento (reglas `@media` en `styles/`, ajustes finales en `15-responsivo-y-formularios.css`) |
|---|---|
| ≥ 1400 px | Escritorio: riel lateral fijo; barra superior en una fila (contexto · búsqueda · usuario). El nombre del usuario aparece desde 1561 px |
| 881–1399 px | Barra superior en dos filas: contexto arriba, búsqueda y usuario abajo |
| ≤ 1150 px | Indicadores en 2 columnas; mapa y paneles de 3 columnas pasan a 1; portal y cadena de valor se compactan |
| ≤ 880 px (tableta y teléfono) | Login en una columna; el riel queda fijo arriba y el menú se abre con **Menú**; la barra superior deja de ser fija; paneles de 2 columnas pasan a 1; botones de 40 px y campos de 16 px (sin zoom en iOS); los modales se abren como hoja inferior |
| ≤ 600 px (teléfono) | Selectores de contexto a todo el ancho; indicadores en 2 columnas; las tablas marcadas `.rtable` (usuarios, auditoría) pasan a tarjetas etiqueta : valor |
| ≤ 520 px | Tarjetas de perfil del login en una columna |

También respeta `prefers-color-scheme` (modo oscuro automático, más el botón Claro/Oscuro) y `prefers-reduced-motion` (sin animaciones de entrada).

**App de tiendas para propietarios.** Los propietarios tienen además una app nativa propia, **Southwinds Residentes** (carpeta `movil/`, Expo). Allí ven su estado de cuenta, declaran pagos con comprobante, piden servicios y reciben avisos y notificaciones. La administración la atiende desde **Dirección → App de residentes** en esta misma interfaz web. Ver [09 App móvil de residentes](09-APP-MOVIL-RESIDENTES.md).

Para llevar a las tiendas la plataforma completa del equipo, el camino sin rehacer la interfaz sigue siendo envolver este frontend con **Capacitor**, apuntando `API_BASE` al servidor publicado.

## Pantalla de acceso

Con `DEMO_MODE=true` muestra las tarjetas de perfil; en producción solo el formulario de correo y contraseña.

`index.html` (marcado) + `styles/02-login.css` y `styles/11-login-southwinds.css` + `js/app/core/06-acceso-y-roles.js` (tarjetas de perfil y envío) + `js/app/southwinds/01-ilustracion-login.js` (ilustración aérea de la costa, que se reemplaza por la foto «PE_ACCESO» si se sube una).

## Armazón

- Riel lateral (menú por rol, entregado por el servidor), barra superior (desarrollo comercial, distrito, búsqueda global, avatar → **Mi cuenta**, tema, salir), franja de «Datos de demostración».
- Código: `buildShell()`, `go()`, `head()`, `kpis()`, `subtabs()` en `js/app/core/06-acceso-y-roles.js`; búsqueda en `southwinds/busqueda-global.js`.

## Catálogo de pantallas

| Grupo del menú | Pantalla | Clave | Archivo |
|---|---|---|---|
| Dirección | Portal de módulos | `portal` | `frontend/js/app/southwinds/02-portal.js` |
| Dirección | Resumen | `resumen` | `frontend/js/app/views/direccion/resumen.js` |
| Dirección | Imágenes del sistema | `imagenes` | `frontend/js/app/views/direccion/imagenes-sistema.js` |
| Comercial | Comercialización | `comercial` | `frontend/js/app/views/comercial/comercializacion.js` |
| Comercial | Alquileres vacacionales | `alquiler` | `frontend/js/app/views/comercial/alquileres-vacacionales.js` |
| Seguimiento de obra | Visor de avance GEOHABITAT | `geohabitat` | `frontend/js/app/southwinds/m1-visor-geohabitat.js` |
| Seguimiento de obra | Obras y unidades | `obras` | `frontend/js/app/views/obras/obras-y-unidades.js` |
| Seguimiento de obra | Gestión de obras GEOHABITAD | `gestionobras` | `frontend/js/app/southwinds/m3-gestion-obras.js` |
| Seguimiento de obra | Data Room | `dataroom` | `frontend/js/app/southwinds/m2-data-room.js` |
| Análisis urbano | Análisis urbano–construcción | `urbano` | `frontend/js/app/southwinds/m4-analisis-urbano.js` |
| Finanzas | POA 2027 · Presupuesto | `poa` | `frontend/js/app/views/finanzas/poa-2027.js` |
| Finanzas | Administración financiera | `finanzas` | `frontend/js/app/views/finanzas/administracion-financiera.js` |
| Finanzas | Contabilidad | `conta` | `frontend/js/app/views/finanzas/contabilidad.js` |
| Servicios urbanos | Energía solar | `energia` | `frontend/js/app/views/servicios/energia-solar.js` |
| Servicios urbanos | Agua y desalinización | `agua` | `frontend/js/app/views/servicios/agua-desalinizacion.js` |
| Servicios urbanos | MRV de carbono | `mrv` | `frontend/js/app/views/servicios/mrv-carbono.js` |
| Respaldos climáticos | Finanzas climáticas y agua | `respaldos` | `frontend/js/app/southwinds/m5-respaldos-climaticos.js` |
| Mi propiedad | Mi unidad | `mi` | `frontend/js/app/views/propietario/mi-propiedad.js` |
| Mi propiedad | Estado de cuenta | `cuenta` | `frontend/js/app/views/propietario/mi-propiedad.js` |
| Mi propiedad | Mis consumos | `consumos` | `frontend/js/app/views/propietario/mi-propiedad.js` |
| Mi propiedad | Mi alquiler | `renta` | `frontend/js/app/views/propietario/mi-propiedad.js` |
| Mi propiedad | Servicios | `servicios` | `frontend/js/app/views/propietario/mi-propiedad.js` |

Cada pantalla es un par `VIEWS.<clave>` (devuelve el HTML) y `AFTER.<clave>` (conecta eventos y dibuja gráficos). Las subpestañas guardan su estado en `S.sub`.

Componentes de apoyo:
| Componente | Archivo |
|---|---|
| Ilustraciones vectoriales de arquitectura caribeña (`scene()`) | `core/03-ilustraciones-caribe.js` |
| Gráficos SVG (`chart()`, `gauge()`) | `core/04-graficos.js` |
| Plano de lotes interactivo | `views/comercial/comercializacion.js` |
| Plano georreferenciado del plan maestro (UTM 16N) | `southwinds/plano-georreferenciado.js` |
| Agenda de visitas | `views/comercial/agenda-visitas.js` |
| Importación masiva de lotes (CSV) | `views/comercial/importacion-lotes.js` |
| Nueva reserva con control de sobreventa | `views/comercial/nueva-reserva.js` |
| Modal, aviso emergente (toast) | `core/01-utilidades.js` · estilos en `styles/09-modal-toast.css` |

## Línea gráfica

Todos los colores están en `styles/00-tokens-tema.css` como variables CSS, con su versión para modo oscuro:

| Variable | Claro | Uso |
|---|---|---|
| `--navy` / `--rail` | `#002E6D` / `#001F4D` | Azul Southwinds 294 C, riel lateral |
| `--gold` | `#D69929` | Dorado: acentos, insignias, ítem activo |
| `--bg` / `--surface` | `#F5F3EE` / `#FFFFFF` | Fondo arena y tarjetas |
| `--ink` / `--muted` | `#14213A` / `#566178` | Texto |
| `--ok` `--warn` `--bad` `--info` | `#2E7D4F` `#B7791F` `#B3362B` `#2C5D8A` | Estados |
| `--st-disp` `--st-res` `--st-vend` `--st-mora` | | Estados de lote: disponible, reservado, vendido, en mora |
| `--d1` … `--d8`, `--drn` | | Color de cada distrito y de la Reserva Natural |

Tipografías: **DM Serif Display** (títulos), **Montserrat** (texto), **IBM Plex Mono** (cifras y códigos), desde Google Fonts.
