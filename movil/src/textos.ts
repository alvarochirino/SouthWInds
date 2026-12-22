import type { Pago } from './api/tipos';

/** «Cuotas 32 a 33», «Cuota 32» o los conceptos de los cargos pagados. */
export const conceptoPago = (p: Pago) =>
  p.tipo === 'cuotas'
    ? p.cuotaHasta && p.cuotaHasta > (p.cuotaDesde ?? 0) ? `Cuotas ${p.cuotaDesde} a ${p.cuotaHasta}` : `Cuota ${p.cuotaDesde}`
    : p.detalle?.length ? p.detalle.map((c) => c.concepto).join(', ') : `${p.cargos.length} cargo(s)`;
