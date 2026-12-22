# 06 · Lógica de negocio

Las reglas están **en el frontend**, tal como en el prototipo aprobado. Las que protegen datos compartidos se **repiten en el backend** y en la base, para que no se puedan saltar desde fuera de la interfaz. Esta tabla dice dónde vive cada una; si cambia una regla, cámbiela en todos los lugares listados.

## Comercialización y financiamiento de unidades

| Regla | Detalle | Dónde |
|---|---|---|
| Sistema francés | Cuota = P·i / (1 − (1+i)^−n). Saldo tras k cuotas = P(1+i)^k − C·((1+i)^k − 1)/i | `core/02-finanzas-sistema-frances.js` (`cuotaFr`, `saldoTras`) |
| Plan de lote | Tasa 24 % anual, 60 cuotas, sin cuota inicial, impuestos 20 % prorrateados en las cuotas | `PLAN.lote` en el mismo archivo |
| Plan de vivienda | Tasa 10 % anual, 120 cuotas, 10 % de inicial, impuestos 3 % prorrateados | `PLAN.vivienda` |
| Cobrado y saldo por unidad | Contado: precio completo. Crédito: inicial + cuotas pagadas; saldo con `saldoTras` | `core/07-calculos-compartidos.js` (`cobradoDe`, `saldoDe`) |
| Estados de lote | disponible · reservado · vendido · en mora | `ST` en `data/05-datos-demo-comercial.js`; restricción `CHECK` en `comercial.unidades` |
| Cobro de cargos | Contabilidad marca los cargos como Pagado con el medio de pago. Si se cobra una cuota de una unidad en mora, la unidad vuelve a «vendido» y suma una cuota pagada. Un cargo declarado por el propietario desde la app no se cobra: se valida en «App de residentes» | `payModal` en `views/finanzas/contabilidad.js` (modo estático); `POST /comercial/:proyecto/cargos/pagos` en `backend/src/rutas/comercial.js` (modo API) |
| Cambios de estado de una unidad | disponible → reservado o vendido (con comprador y modalidad); reservado → vendido (confirmar) o disponible (liberar); mora → vendido (regularizar). No se libera una unidad con un usuario propietario activo. Si la unidad en mora tiene una cuota pendiente, el cobro se hace en Contabilidad | `drawDet` en `views/comercial/comercializacion.js`; `POST /comercial/:proyecto/unidades/:id/accion` (modo API) |
| Cargos nuevos | Contabilidad crea cargos (expensas, reparaciones, otros) solo a unidades reservadas o vendidas, de US$0,01 a US$100.000. Quedan Pendiente y el propietario los paga declarándolos o en caja | `nuevoCargoModal` en `views/finanzas/contabilidad.js`; `POST /comercial/:proyecto/cargos` |
| Acceso del propietario | Un usuario «Propietario» solo se asigna a una unidad reservada o vendida | `validar` en `backend/src/rutas/usuarios.js` |
| Pago de cuotas por el propietario | Siempre en orden, desde la siguiente impaga. En modo API se declara con comprobante y queda «En revisión» hasta que la administración lo valida | `views/propietario/mi-propiedad.js`; `backend/src/rutas/residente.js` y `gestion-residentes.js` |
| Precio de lote | superficie × precio por m² del desarrollo (US$30 Paraíso Escondido, US$45 Punta Rucia), +12 % si es esquina, redondeado a US$50 | `seed()` en `data/05-datos-demo-comercial.js` |

## Alquileres vacacionales

| Regla | Detalle | Dónde |
|---|---|---|
| Comisión por canal | Booking 15 %, Airbnb 15 %, Expedia/Vrbo 18 %, Trivago → web 10 %, Google Hotel Ads → web 8 %, web directa 3 % | `CANALES`; `comercial.canales_venta` |
| Liquidación al propietario | Neto = bruto − comisión del canal − gestión (20 % de bruto − comisión) − limpieza (US$55 por reserva) | `rentaStats()` en `core/07-calculos-compartidos.js` |
| Control de sobreventa | Una reserva nueva se rechaza si se superpone con otra de la misma unidad en cualquier canal | `views/comercial/nueva-reserva.js` |

## Obras (módulo de Obras Públicas reutilizado)

| Regla | Detalle | Dónde |
|---|---|---|
| Etapas | Preinversión → Diseño → Contratación → Orden de proceder → Ejecución → Recepción provisional → Recepción definitiva | `ETAPAS` |
| Alertas de obra | Informe de avance con más de 30 días en ejecución; avance financiero > físico en más de 10 puntos; garantía vencida o por vencer en 30 días; sin contrato firmado desde Contratación; observaciones de unidades operativas | `alertasObra()` en `data/05-datos-demo-comercial.js` |
| Semáforo de avance (GEOHABITAD) | Físico − programado ≥ −3: en plazo; ≥ −10: atraso leve; menor: atraso crítico | `stObra()` en `southwinds/00-base-southwinds.js` |
| Documentos de obra | Cada carga calcula su huella SHA-256 en el navegador y sube versión | `southwinds/m3-gestion-obras.js`; el servidor también calcula SHA-256 al recibir el archivo |

## POA 2027 · Ejecución presupuestaria

| Regla | Detalle | Dónde |
|---|---|---|
| Ejecución por partida | Comprometido, gastado y pagado = suma de movimientos por tipo | `poaExec()` en `views/finanzas/poa-2027.js` · vista `operacion.v_poa_ejecucion` |
| Tope de compromiso | El compromiso acumulado no puede superar el presupuesto de la partida (tolerancia 0,01 %): requiere reformulación | Interfaz (`poa-2027.js`) · `REGLAS.poa_mov` en `backend/src/servicios/reglas-negocio.js` · trigger `operacion.validar_movimiento` |
| Pago ≤ gasto | No se paga más de lo gastado registrado | Los mismos tres lugares |
| Monto positivo | Monto mayor que cero | Interfaz · backend · `CHECK` |
| Estado automático | Al registrar compromiso o gasto, una partida «No iniciada» pasa a «En ejecución» | Interfaz |
| Avance | Entre 0 y 100 | Interfaz · backend · `CHECK` |
| Línea base vs. base compartida | Si la base tiene datos del POA, la interfaz los superpone a la línea base y muestra «Base compartida» | `views/finanzas/poa-sincronizacion.js` |

## Servicios urbanos

| Regla | Detalle | Dónde |
|---|---|---|
| Estabilidad de desalinización | 1 − desviación estándar / media de la producción de 14 días; meta ≥ 93 % | `plantaStats()`, `ESTAB` |
| Presión de red | Alerta si la presión de una zona sale de su rango mínimo–máximo | `VIEWS.resumen`, `VIEWS.agua` |
| Balance de energía | Cobertura solar = 1 − importación / carga | `views/servicios/energia-solar.js` |
| MRV de carbono | Línea base = dato × factor de emisión; reducción neta = línea base − emisiones del proyecto | `lbDe`, `netoDe`, `mrvTotal()` |
| Tarifas al propietario | US$0,28 por kWh y US$4,50 por m³ | `TARIFA_KWH`, `TARIFA_M3`; `comercial.parametros` |

## Southwinds (M1–M5)

| Regla | Detalle | Dónde |
|---|---|---|
| Avance ponderado | Físico, programado y financiero ponderados por presupuesto del distrito | `southwinds/m1-visor-geohabitat.js` |
| Tope hotelero | 1.500 llaves comprometidas ante el NEAC; alerta si la suma de distritos lo supera | `SW.meta.tope_llaves` y alertas del data room |
| Puntaje de indicadores urbanos | Normalizado: crítico = 0, aceptable = 60, meta = 100 (método Observatorio de Yacuiba) | `southwinds/m5-respaldos-climaticos.js` |
| Evidencias MRV | Estados Cargada → Verificada u Observada; huella SHA-256 | Interfaz · `REGLAS.evidencias` · `CHECK` |
| Paquete del data room | Solo se aplica un JSON con `tipo: "southwinds-dataroom"` | `southwinds/m2-data-room.js` |

## Imágenes del sistema

| Regla | Detalle | Dónde |
|---|---|---|
| Convención de nombre | `PE_` o `PR_` + código de espacio (ACCESO, PORTADA, LOTE, MOD-VILLA, MOD-PILOTES, MOD-CRIOLLA, MOD-DEPTOS, MOD-HOTEL, OBRA-O1…O8) | `slotDeNombre()` en `views/direccion/imagenes-sistema.js` |
| Formatos y tamaño | JPG, PNG o WebP; hasta 20 MB; aviso si mide menos de 1.600 px de ancho | Interfaz · backend (20 MB, tipos permitidos) |
| Máximo por espacio | 8 imágenes; la primera es la principal | Interfaz · `REGLAS.imagenes` · `CHECK imagenes_max_8` |
| Sin foto | Se muestra la ilustración vectorial | `vis()` |

## Datos de demostración

`seed(p)` genera los datos comerciales con un generador pseudoaleatorio de semilla fija (7 para Paraíso Escondido, 23 para Punta Rucia), así que **siempre produce los mismos datos**. Son los mismos que trae `comercial-demo.json` en la base. La fecha de referencia del prototipo es el 4-10-2026 (`HOY` en `core/01-utilidades.js`); el corte de los datos Southwinds es el 29-09-2026, y la franja superior aclara que avance, ventas y operación son ilustrativos.
