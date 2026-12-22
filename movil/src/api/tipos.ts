/** Formas que devuelve la API /api/residente (backend/src/rutas/residente.js). */

export interface Usuario {
  email: string;
  nombre: string;
  cargo: string;
  rol: string;
  ini: string;
  color: string;
}

export type Acceso = 'E' | 'L';
export type Modulos = Partial<Record<'portal' | 'mi' | 'cuenta' | 'consumos' | 'renta' | 'servicios', Acceso>>;

export interface Ingreso {
  token: string;
  usuario: Usuario;
}
export interface Yo {
  usuario: Usuario;
  proyecto_id: string | null;
  unidad_id: string | null;
}

export interface Unidad {
  id: string;
  manzano: number;
  numero: number;
  tipo: 'lote' | 'casa' | 'depto';
  modelo: string | null;
  modeloInfo: { nombre: string; dorm: number; banos: number; m2: number; desc: string } | null;
  superficie_m2: number;
  precio: number;
  estado: 'disponible' | 'reservado' | 'vendido' | 'mora';
  propietario: string | null;
  modo_pago: 'credito' | 'contado' | null;
  en_pool_alquiler: boolean;
  tarifa_noche: number | null;
}

export type EstadoCuota = 'Pagado' | 'Pendiente' | 'En revisión';
export interface Cuota {
  numero: number;
  vence: string;
  monto: number;
  estado: EstadoCuota;
  recibo: string | null;
}

export type Plan =
  | { tienePlan: false; modo_pago: string | null; estado: string }
  | {
      tienePlan: true;
      tipo: 'lote' | 'vivienda';
      cuotasTotales: number;
      cuotasPagadas: number;
      avance: number;
      tasaAnual: number;
      cuotaInicial: number;
      cuota: number;
      impuestoMensual: number;
      totalMensual: number;
      saldoCapital: number;
      proxima: { numero: number; vence: string; monto: number } | null;
      cancelacion: { saldoCapital: number; impuestoPendiente: number; total: number; nota: string };
      cuotas?: Cuota[];
    };

export interface Inicio {
  proyecto: { id: string; nombre: string; lugar: string };
  unidad: Unidad;
  plan: Plan;
  cargosPendientes: { cantidad: number; monto: number; vencidos: number; enRevision: number };
  alquiler: { periodo: string; noches: number; ocupacion: number; neto: number } | null;
  avisosNoLeidos: number;
  pagosEnRevision: number;
  modulos: Modulos;
}

export type EstadoCargo = 'Pagado' | 'Pendiente' | 'Vencido' | 'En revisión';
export interface Cargo {
  id: string;
  concepto: string;
  monto: number;
  estado: EstadoCargo;
  medio: string | null;
  esCuota: boolean;
  pagable: boolean;
}

export type MedioPago = 'Wire' | 'Zelle' | 'Transferencia' | 'PayPal';
export type EstadoPago = 'En revisión' | 'Validado' | 'Rechazado';
export interface Pago {
  id: number;
  tipo: 'cuotas' | 'cargos';
  cuotaDesde: number | null;
  cuotaHasta: number | null;
  cargos: string[];
  monto: number;
  medio: MedioPago;
  referencia: string;
  fechaPago: string;
  tieneComprobante: boolean;
  comprobanteTipo?: string | null;
  estado: EstadoPago;
  motivoRechazo: string | null;
  revisadoEn: string | null;
  recibo: string | null;
  creadoEn: string;
  detalle?: { id: string; concepto: string; monto: number }[];
}

export interface Cuenta {
  plan: Plan;
  cargos: Cargo[];
  medios: MedioPago[];
  pagosRecientes: Pago[];
  puedePagar: boolean;
}

export interface ReciboCuota {
  recibo: string;
  propietario: string;
  unidad: string;
  cuota: number;
  de: number;
  fecha: string;
  amortizacionInteres: number;
  impuesto: number;
  total: number;
}

export interface Consumos {
  periodo: string;
  energia: { kwh: number; tarifa: number; costo: number; fraccionSolar: number; co2EvitadoKg: number };
  agua: { m3: number; tarifa: number; costo: number; umbralFuga: number };
  presion: { zona: string; bar: number; minimo: number; maximo: number; estado: 'Baja' | 'Normal' | 'Alta' } | null;
  consejos: string[];
}

export interface ReservaAlquiler {
  id: string;
  canal: string;
  canalNombre: string;
  diaInicio: number;
  diaFin: number;
  noches: number;
  tarifa: number;
  bruto: number;
  comision: number;
  gestion: number;
  limpieza: number;
  neto: number;
}
export interface Alquiler {
  enPool: boolean;
  tarifaNoche: number | null;
  periodo: string;
  dias: number;
  noches: number;
  ocupacion: number;
  bruto: number;
  comision: number;
  gestion: number;
  limpieza: number;
  neto: number;
  comisionGestion: number;
  limpiezaPorReserva: number;
  reservas: ReservaAlquiler[];
}

export interface Servicio {
  nombre: string;
  concepto: string;
  periodo: 'día' | 'mes';
  precio: number;
}
export type EstadoSolicitud = 'Solicitada' | 'Programada' | 'Completada' | 'Cancelada';
export interface Solicitud {
  id: number;
  servicio: string;
  periodo: 'día' | 'mes';
  cantidad: number;
  precioUnitario: number;
  total: number;
  fechaInicio: string;
  nota: string | null;
  estado: EstadoSolicitud;
  cargoId: string | null;
  creadoEn: string;
}

export type TipoAviso = 'general' | 'servicio' | 'clima' | 'pagos';
export interface Aviso {
  id: number;
  tipo: TipoAviso;
  titulo: string;
  cuerpo: string;
  publicadoEn: string;
  leido: boolean;
}
