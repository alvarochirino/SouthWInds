import { Platform } from 'react-native';
import { pedir } from './cliente';
import type { Alquiler, Aviso, Consumos, Cuenta, Ingreso, Inicio, MedioPago, Pago, ReciboCuota, Servicio, Solicitud, Yo } from './tipos';

/** Archivo local elegido como comprobante (foto o PDF). */
export interface ArchivoLocal {
  uri: string;
  nombre: string;
  tipo: 'image/jpeg' | 'image/png' | 'image/webp' | 'application/pdf';
}

export interface DeclaracionPago {
  tipo: 'cuotas' | 'cargos';
  cantidad?: number;
  cargos?: string[];
  medio: MedioPago;
  referencia: string;
  fechaPago: string;
  comprobante: ArchivoLocal;
}

async function formularioPago(d: DeclaracionPago) {
  const f = new FormData();
  f.append('tipo', d.tipo);
  if (d.tipo === 'cuotas') f.append('cantidad', String(d.cantidad ?? 1));
  else f.append('cargos', (d.cargos ?? []).join(','));
  f.append('medio', d.medio);
  f.append('referencia', d.referencia);
  f.append('fecha_pago', d.fechaPago);
  if (Platform.OS === 'web') f.append('comprobante', await (await fetch(d.comprobante.uri)).blob(), d.comprobante.nombre);
  else f.append('comprobante', { uri: d.comprobante.uri, name: d.comprobante.nombre, type: d.comprobante.tipo } as unknown as Blob);
  return f;
}

/** Endpoints de la app. Cada uno respeta los permisos del perfil Propietario en el servidor. */
export const api = {
  auth: {
    ingresar: (email: string, password: string) =>
      pedir<Ingreso>('/auth/ingresar', { metodo: 'POST', cuerpo: { email, password, dispositivo: 'movil' }, sinCerrarSesion: true }),
    yo: () => pedir<Yo>('/auth/yo'),
    salir: () => pedir<void>('/auth/salir', { metodo: 'POST', cuerpo: {}, sinCerrarSesion: true }),
    cambiarContrasena: (actual: string, nueva: string) => pedir<void>('/auth/cambiar-contrasena', { metodo: 'POST', cuerpo: { actual, nueva } }),
  },
  inicio: () => pedir<Inicio>('/residente/inicio'),
  cuenta: () => pedir<Cuenta>('/residente/cuenta'),
  reciboCuota: (k: number) => pedir<ReciboCuota>(`/residente/recibos/cuotas/${k}`),
  pagos: () => pedir<{ pagos: Pago[] }>('/residente/pagos').then((r) => r.pagos),
  pago: (id: number) => pedir<Pago>(`/residente/pagos/${id}`),
  declararPago: async (d: DeclaracionPago) => pedir<Pago>('/residente/pagos', { metodo: 'POST', formulario: await formularioPago(d) }),
  rutaComprobante: (id: number) => `/residente/pagos/${id}/comprobante`,
  consumos: () => pedir<Consumos>('/residente/consumos'),
  alquiler: () => pedir<Alquiler>('/residente/alquiler'),
  servicios: () => pedir<{ servicios: Servicio[]; nota: string; puedeSolicitar: boolean }>('/residente/servicios'),
  solicitudes: () => pedir<{ solicitudes: Solicitud[] }>('/residente/solicitudes').then((r) => r.solicitudes),
  solicitar: (s: { servicio: string; cantidad: number; fecha_inicio: string; nota?: string }) =>
    pedir<Solicitud>('/residente/solicitudes', { metodo: 'POST', cuerpo: s }),
  cancelarSolicitud: (id: number) => pedir<Solicitud>(`/residente/solicitudes/${id}/cancelar`, { metodo: 'POST', cuerpo: {} }),
  avisos: () => pedir<{ avisos: Aviso[] }>('/residente/avisos').then((r) => r.avisos),
  marcarAvisosLeidos: (ids?: number[]) => pedir<void>('/residente/avisos/leidos', { metodo: 'POST', cuerpo: ids ? { ids } : {} }),
  registrarDispositivo: (token: string, plataforma: 'ios' | 'android') =>
    pedir<void>('/residente/dispositivos', { metodo: 'POST', cuerpo: { token, plataforma } }),
  bajaDispositivo: (token: string) => pedir<void>('/residente/dispositivos/baja', { metodo: 'POST', cuerpo: { token }, sinCerrarSesion: true }),
};
