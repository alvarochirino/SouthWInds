# 02 · Base de datos

Motor: **PostgreSQL 15+**. Migraciones en `database/migraciones/` (se aplican en orden con `npm run db:migrar`, que registra cada archivo en `public.migraciones_aplicadas`). Semillas en `database/semillas/datos/` (se cargan con `npm run db:sembrar`).

## Diagrama entidad–relación

```mermaid
erDiagram
  ROLES ||--o{ USUARIOS : "tiene"
  ROLES ||--o{ ROL_MODULOS : "ve"
  MODULOS ||--o{ ROL_MODULOS : ""
  ROLES ||--o{ PERMISOS_COLECCION : ""
  ROLES ||--o{ CAPACIDADES_ROL : ""
  USUARIOS ||--o{ SESIONES : "abre"
  USUARIOS }o--o| UNIDADES : "propietario de"
  CONJUNTOS_DATOS ||--o{ CONJUNTOS_DATOS_HISTORIAL : "versiones"
  POA_PARTIDAS ||--o{ POA_MOV : "compromiso, gasto, pago"
  PROYECTOS ||--o{ UNIDADES : ""
  PROYECTOS ||--o{ OBRAS : ""
  PROYECTOS ||--o{ PLANTAS_AGUA : ""
  PROYECTOS ||--o{ ENERGIA_HORARIA : ""
  PROYECTOS ||--o{ MRV_FUENTES : ""
  UNIDADES ||--o{ RESERVAS_ALQUILER : ""
  UNIDADES ||--o{ CARGOS : ""
  CANALES_VENTA ||--o{ RESERVAS_ALQUILER : ""
```

## Esquema `seguridad`

| Tabla | Contenido | Claves |
|---|---|---|
| `roles` | Los 5 perfiles: `admin`, `operativo`, `tecnico`, `inversor`, `prop`. Insignia, clase CSS, descripción, si elige desarrollo comercial, si es solo lectura total | PK `codigo` |
| `modulos` | Catálogo de pantallas (22) | PK `codigo` |
| `rol_modulos` | Qué módulos ve cada rol, grupo y orden del menú, acceso `L` (lectura) o `E` (escritura) | PK (`rol`,`modulo`) |
| `usuarios` | Correo, hash bcrypt, nombre, cargo, rol, iniciales, color del avatar, unidad del propietario, estado, bloqueo por intentos | PK `id` uuid · único `email` |
| `permisos_coleccion` | Lectura/escritura por rol y colección | PK (`coleccion`,`rol`) |
| `capacidades_rol` | `archivos`, `usuarios`, `conjuntos_datos`, `auditoria` | PK (`rol`,`capacidad`) |
| `sesiones` | Tokens emitidos (`jti`), expiración, revocación, IP | PK `jti` |
| `auditoria` | Quién, cuándo, acción, entidad, antes y después | PK `id` |

Restricciones: un usuario `prop` **debe** tener `proyecto_id` y `unidad_id`, y esa unidad debe existir en `comercial.unidades`.

## Esquema `contenido`

| Objeto | Contenido |
|---|---|
| `conjuntos_datos` | `sw` (visor Southwinds GEOHABITAT v3 + data room), `poa` (POA 2027, línea base), `geo` (plano georreferenciado UTM 16N). Columna `datos` tipo `json` (no `jsonb`) para **conservar el orden de las claves**, que la interfaz recorre al dibujar |
| `conjuntos_datos_historial` | Cada publicación guarda la versión anterior (trigger `versionar`) |
| `v_distritos` | Los 9 distritos (D1–D8 y Reserva) como tabla: área, etapa, avances físico/programado/financiero, presupuesto, ventas, hotel |
| `v_paquetes_financiamiento` | Paquetes P1–P8 |
| `v_poa_capitulos`, `v_poa_riesgos` | Capítulos y riesgos del POA |

## Esquema `operacion`

Cada **colección** de la plataforma es una tabla con la misma estructura base:

| Columna | Tipo | Uso |
|---|---|---|
| `id` | text | Identificador del documento (el que usa la interfaz) |
| `datos` | jsonb | Documento completo, tal como lo envía la interfaz |
| `version` | int | Sube en cada escritura |
| `actualizado_en`, `actualizado_por` | | Trazabilidad |
| columnas generadas | | Campos de negocio extraídos de `datos` para filtrar, indexar y validar |

| Tabla | Columnas generadas | Reglas en la base |
|---|---|---|
| `imagenes` | `proyecto`, `espacio` | máximo 8 imágenes por espacio |
| `modulos` | — | — |
| `evidencias` | `indicador`, `estado`, `sha256` | estado ∈ Cargada, Verificada, Observada |
| `poa_partidas` | `codigo`, `capitulo`, `categoria`, `tipo` (CAPEX/OPEX), `tramo`, `total`, `avance`, `estado`, `responsable` | avance 0–100; total ≥ 0 |
| `poa_mov` | `partida`, `tipo`, `monto`, `fecha` | tipo ∈ comp, gasto, pago; monto > 0; **trigger** `validar_movimiento`: compromiso acumulado ≤ presupuesto y pago acumulado ≤ gasto |
| `poa_indicadores` | `grupo`, `semaforo` | — |
| `poa_hitos` | `mes`, `estado` | — |
| `poa_riesgos` | `estado` | — |
| `poa_permisos` | `area`, `estado` | — |
| `archivos` | — | ≤ 20 MB; guarda nombre, tipo, bytes, SHA-256, ruta y quién lo subió |

Vista `v_poa_ejecucion`: comprometido, gastado, pagado y saldo por partida (misma fórmula que `poaExec()` en la interfaz).

## Esquema `comercial`

Modelo relacional de los desarrollos **Paraíso Escondido** (`sart`, Sarteneja) y **Punta Rucia** (`prucia`, Puerto Plata). La semilla contiene exactamente los datos ficticios que la interfaz genera con `seed(p)`.

| Tabla | Registros por proyecto | Contenido |
|---|---|---|
| `proyectos` | 1 | precio por m², potencia FV y baterías, habitaciones de hotel, rango de cuotas |
| `unidades` | 84 | 6 manzanos × 14 lotes: tipo, modelo, superficie, precio, estado, propietario, modo de pago, cuotas pagadas, pool de alquiler, vendedor, consumos |
| `canales_venta` | 6 (global) | Booking, Airbnb, Expedia/Vrbo, web directa, Trivago, Google Hotel Ads, con comisión |
| `reservas_alquiler` | ~60 | reservas del mes por unidad y canal |
| `cargos` | ~190 | cuotas, expensas y servicios con estado Pagado/Pendiente/Vencido |
| `visitas` | 12 | agenda comercial |
| `obras` | 8 | obras O1–O8: monto, contratista, avances, etapa, documentos por etapa, coordinación con unidades operativas |
| `plantas_agua`, `zonas_presion`, `tanques`, `demanda_agua` | | desalinización y red |
| `energia_horaria` | 24 | generación, carga, estado de baterías, importación y exportación por hora |
| `mrv_fuentes`, `mrv_bitacora` | 8 / 4 | fuentes de reducción de CO₂ y registro de lecturas |
| `servicios_condominio`, `parametros` | | catálogo de servicios y tarifas (kWh, m³, gestión 20 %, limpieza US$55) |

Vistas: `v_ventas_por_proyecto`, `v_alquiler_por_canal`.

## Esquema `residente` (app móvil, migración 005)

| Tabla | Contenido | Reglas en la base |
|---|---|---|
| `dispositivos` | Token Expo de cada teléfono con sesión (para notificaciones) | Formato `ExponentPushToken[…]`; plataforma ios o android |
| `avisos` | Comunicados de la administración por proyecto | Tipo general, servicio, clima o pagos; título de 3 a 120 caracteres, cuerpo de 3 a 2000; `retirado_en` los oculta |
| `avisos_leidos` | Qué aviso leyó cada usuario | Clave (aviso, usuario) |
| `pagos` | Pagos declarados con comprobante | Medio Wire, Zelle, Transferencia o PayPal; referencia de 3 a 80 caracteres. Tipo cuotas (con `cuota_desde`/`cuota_hasta`) o cargos (con `cargos[]`), nunca ambos. Monto mayor que 0. Estado En revisión, Validado o Rechazado (con motivo obligatorio). **Solo una declaración de cuotas en revisión por unidad** (índice único parcial). Recibo único |
| `solicitudes` | Servicios pedidos desde la app | Período día o mes; cantidad de 1 a 365; precio y total ≥ 0 (los calcula el servidor desde el catálogo). Nota de hasta 500 caracteres. Estado Solicitada, Programada, Completada o Cancelada. `cargo_id` enlaza el cargo creado en `comercial.cargos` |

La migración también agrega `operacion.archivos.privado`. Los archivos privados, como los comprobantes, no se sirven por `/_blob`.

## Semillas

| Archivo | Qué carga |
|---|---|
| `roles-y-modulos.json` | Roles y su menú (extraído de `NAV` y `ROLE_META` del prototipo) |
| `permisos.json` | Permisos por colección y capacidades. **Edite aquí** y vuelva a sembrar |
| `usuarios-demo.json` | Los 5 usuarios del prototipo (las contraseñas se guardan con bcrypt) |
| `colecciones/*.json` | Estado de la base compartida del prototipo al exportarlo: 143 partidas, 69 indicadores, 12 hitos y 12 permisos del POA |
| `comercial-demo.json` | Datos comerciales de ambos desarrollos |
| `frontend/data/*.json` | Conjuntos `sw`, `poa`, `geo` (fuente única que comparten frontend y base) |

Las fotos que se habían subido al prototipo en claude.ai no se incluyen: el paquete trae las referencias, no los archivos. Vuelva a subirlas desde el data room de Drive en **Dirección › Imágenes del sistema**.

## Respaldo y restauración

```bash
pg_dump -Fc "$DATABASE_URL" > atlas-$(date +%F).dump      # respaldo
pg_restore -c -d "$DATABASE_URL" atlas-2027-01-31.dump      # restauración
```
Respalde también la carpeta `STORAGE_DIR` (fotos y documentos).
