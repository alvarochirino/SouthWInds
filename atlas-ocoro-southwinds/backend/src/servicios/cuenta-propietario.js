// =====================================================================
// Reglas de la cuenta del propietario, calculadas en el servidor para la app móvil.
// Son las MISMAS fórmulas que usa la interfaz web; si se cambia una, cambiar también la otra:
//   · Plan de pagos (sistema francés) ........ frontend/js/app/core/02-finanzas-sistema-frances.js
//   · Saldo de capital y alquiler ............. frontend/js/app/core/07-calculos-compartidos.js
//   · Estado de cuenta, recibos y consumos .... frontend/js/app/views/propietario/mi-propiedad.js
//   · Modelos de vivienda ..................... frontend/js/app/core/03-ilustraciones-caribe.js (MODELOS)
// =====================================================================

// Condiciones del plan por tipo de unidad: tasa anual, n.º de cuotas, cuota inicial e impuesto (fracción del precio)
export const PLAN = { lote: { tasa: 0.24, n: 60, ini: 0, imp: 0.20 }, vivienda: { tasa: 0.10, n: 120, ini: 0.10, imp: 0.03 } };
// Vencimiento de la cuota 1 (las siguientes, el mismo día de cada mes)
export const INICIO_PLAN = { anio: 2024, mes: 3, dia: 20 };
// Período de los datos de alquiler y consumos de demostración (la web muestra el mismo)
export const PERIODO_ALQUILER = 'octubre 2026';
export const PERIODO_CONSUMOS = 'septiembre 2026';
export const FACTOR_CO2_KG_KWH = 0.55;

export const MODELOS = {
  villa: { nombre: 'Villa Galería', dorm: 3, banos: 2, m2: 168, desc: 'Una planta con galería perimetral, techo a cuatro aguas y persianas de lamas para ventilación cruzada.' },
  pilotes: { nombre: 'Casa Pilotes Laguna', dorm: 2, banos: 2, m2: 118, desc: 'Elevada sobre pilotes de madera tratada, protegida de marejadas, con terraza y escalera exterior.' },
  criolla: { nombre: 'Casa Criolla', dorm: 4, banos: 3, m2: 226, desc: 'Dos plantas con balcón corrido, calados de madera bajo el alero y puertas-ventana altas.' },
  deptos: { nombre: 'Residencias Bahía', dorm: 2, banos: 2, m2: 96, desc: 'Edificio de tres niveles con balcones al mar, cubierta solar y vestíbulo con pérgola.' }
};

export const r2 = n => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

// Cuota = P·i / (1 − (1+i)^−n)
export const cuotaFr = (P, i, n) => (i === 0 ? P / n : (P * i) / (1 - Math.pow(1 + i, -n)));
// Saldo tras k cuotas = P(1+i)^k − C·((1+i)^k − 1)/i
export function saldoTras(P, i, n, k) {
  const C = cuotaFr(P, i, n);
  if (i === 0) return P - C * k;
  return Math.max(0, P * Math.pow(1 + i, k) - (C * (Math.pow(1 + i, k) - 1)) / i);
}

// u: fila de comercial.unidades
export function planDe(u) {
  const b = u.tipo === 'lote' ? PLAN.lote : PLAN.vivienda;
  const precio = Number(u.precio);
  const P = precio * (1 - b.ini), i = b.tasa / 12;
  const cuota = cuotaFr(P, i, b.n);
  const impMes = (precio * b.imp) / b.n;
  return { ...b, P, i, cuota, impMes, total: cuota + impMes };
}

// Igual que la web: solo hay plan de pagos si la unidad tiene dueño, es a crédito y no está solo reservada
export const tienePlan = u => !!u.propietario && u.modo_pago === 'credito' && u.estado !== 'reservado';
export function saldoDe(u) {
  if (!tienePlan(u)) return 0;
  const pl = planDe(u);
  return saldoTras(pl.P, pl.i, pl.n, u.cuotas_pagadas);
}

// Fecha de vencimiento de la cuota k (AAAA-MM-DD)
export function fechaCuota(k) {
  const m0 = INICIO_PLAN.mes - 1 + (k - 1);
  const anio = INICIO_PLAN.anio + Math.floor(m0 / 12), mes = (m0 % 12) + 1;
  const ultimo = new Date(Date.UTC(anio, mes, 0)).getUTCDate();
  return `${anio}-${String(mes).padStart(2, '0')}-${String(Math.min(INICIO_PLAN.dia, ultimo)).padStart(2, '0')}`;
}

export const numeroRecibo = (unidad, k) => `AO-${unidad}-${String(k).padStart(3, '0')}`;

// Plan completo para la app: condiciones, saldo, ventana de cuotas y cancelación anticipada
export function resumenPlan(u, { cuotasEnRevision = null } = {}) {
  if (!tienePlan(u)) return { tienePlan: false, modo_pago: u.modo_pago, estado: u.estado };
  const pl = planDe(u), pag = u.cuotas_pagadas;
  const saldo = saldoDe(u);
  const impPendiente = pl.impMes * (pl.n - pag);
  const desde = Math.max(1, pag - 3), hasta = Math.min(pl.n, pag + 6);
  const cuotas = [];
  for (let k = desde; k <= hasta; k++) {
    const enRev = cuotasEnRevision && k >= cuotasEnRevision.desde && k <= cuotasEnRevision.hasta;
    cuotas.push({ numero: k, vence: fechaCuota(k), monto: r2(pl.total), estado: k <= pag ? 'Pagado' : enRev ? 'En revisión' : 'Pendiente',
      recibo: k <= pag ? numeroRecibo(u.id, k) : null });
  }
  return {
    tienePlan: true,
    tipo: u.tipo === 'lote' ? 'lote' : 'vivienda',
    cuotasTotales: pl.n, cuotasPagadas: pag, avance: pag / pl.n,
    tasaAnual: pl.tasa, cuotaInicial: pl.ini,
    cuota: r2(pl.cuota), impuestoMensual: r2(pl.impMes), totalMensual: r2(pl.total),
    saldoCapital: r2(saldo),
    proxima: pag < pl.n ? { numero: pag + 1, vence: fechaCuota(pag + 1), monto: r2(pl.total) } : null,
    cancelacion: { saldoCapital: r2(saldo), impuestoPendiente: r2(impPendiente), total: r2(saldo + impPendiente),
      nota: 'Al pagar el saldo por adelantado no se cobran los intereses futuros.' },
    cuotas
  };
}

// Recibo de una cuota ya pagada
export function reciboCuota(u, k) {
  const pl = planDe(u);
  return { recibo: numeroRecibo(u.id, k), propietario: u.propietario, unidad: u.id, cuota: k, de: pl.n, fecha: fechaCuota(k),
    amortizacionInteres: r2(pl.cuota), impuesto: r2(pl.impMes), total: r2(pl.total) };
}

// Liquidación del alquiler: Neto = bruto − comisión del canal − gestión (sobre bruto − comisión) − limpieza por reserva
export function liquidacionAlquiler(reservas, canales, { gestion, limpieza, dias }) {
  const com = Object.fromEntries(canales.map(c => [c.codigo, c]));
  const filas = reservas.map(b => {
    const bruto = b.noches * Number(b.tarifa), comision = bruto * Number(com[b.canal]?.comision || 0), gest = (bruto - comision) * gestion;
    return { id: b.id, canal: b.canal, canalNombre: com[b.canal]?.nombre || b.canal, diaInicio: b.dia_inicio, diaFin: b.dia_fin, noches: b.noches,
      tarifa: Number(b.tarifa), bruto: r2(bruto), comision: r2(comision), gestion: r2(gest), limpieza: r2(limpieza), neto: r2(bruto - comision - gest - limpieza) };
  }).sort((a, b) => a.diaInicio - b.diaInicio);
  const suma = k => r2(filas.reduce((s, f) => s + f[k], 0));
  const noches = filas.reduce((s, f) => s + f.noches, 0);
  return { periodo: PERIODO_ALQUILER, dias, noches, ocupacion: dias ? noches / dias : 0, bruto: suma('bruto'), comision: suma('comision'),
    gestion: suma('gestion'), limpieza: suma('limpieza'), neto: suma('neto'), comisionGestion: gestion, limpiezaPorReserva: limpieza, reservas: filas };
}
