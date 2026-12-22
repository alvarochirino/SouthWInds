import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

/** URL de la API (termina en /api). Ver app.config.ts y .env.example. */
export const API_URL: string = (
  process.env.EXPO_PUBLIC_API_URL ?? (Constants.expoConfig?.extra?.apiUrl as string | undefined) ?? 'http://localhost:3000/api'
).replace(/\/+$/, '');

const CLAVE_TOKEN = 'sw_residente_token';

/** En la versión web (solo para pruebas) SecureStore no existe: se usa localStorage. */
const almacen = {
  leer: (k: string) => (Platform.OS === 'web' ? Promise.resolve(globalThis.localStorage?.getItem(k) ?? null) : SecureStore.getItemAsync(k)),
  guardar: (k: string, v: string) => (Platform.OS === 'web' ? Promise.resolve(globalThis.localStorage?.setItem(k, v)) : SecureStore.setItemAsync(k, v)),
  borrar: (k: string) => (Platform.OS === 'web' ? Promise.resolve(globalThis.localStorage?.removeItem(k)) : SecureStore.deleteItemAsync(k)),
};

let token: string | null = null;
let alExpirar: (() => void) | null = null;

export const sesionToken = {
  cargar: async () => (token = await almacen.leer(CLAVE_TOKEN)),
  guardar: async (t: string) => {
    token = t;
    await almacen.guardar(CLAVE_TOKEN, t);
  },
  borrar: async () => {
    token = null;
    await almacen.borrar(CLAVE_TOKEN);
  },
  actual: () => token,
  /** La API respondió 401: la sesión expiró o se revocó (cambio de contraseña, desactivación…). */
  alExpirar: (fn: () => void) => {
    alExpirar = fn;
  },
};

/** Error de la API con su código y mensaje en español (formato { codigo, mensaje } del backend). */
export class ErrorApi extends Error {
  constructor(public estado: number, public codigo: string, mensaje: string) {
    super(mensaje);
  }
}

type Opciones = { metodo?: 'GET' | 'POST' | 'PATCH' | 'DELETE'; cuerpo?: unknown; formulario?: FormData; sinCerrarSesion?: boolean };

export async function pedir<T>(ruta: string, { metodo = 'GET', cuerpo, formulario, sinCerrarSesion }: Opciones = {}): Promise<T> {
  const cabeceras: Record<string, string> = { accept: 'application/json' };
  if (token) cabeceras.authorization = 'Bearer ' + token;
  if (cuerpo !== undefined) cabeceras['content-type'] = 'application/json';
  let r: Response;
  try {
    r = await fetch(API_URL + ruta, { method: metodo, headers: cabeceras, body: formulario ?? (cuerpo !== undefined ? JSON.stringify(cuerpo) : undefined) });
  } catch {
    throw new ErrorApi(0, 'sin_conexion', 'No hay conexión con el servidor. Revise su internet e intente de nuevo.');
  }
  if (r.status === 204) return undefined as T;
  const texto = await r.text();
  let datos: any = null;
  try {
    datos = texto ? JSON.parse(texto) : null;
  } catch {
    datos = null;
  }
  if (!r.ok) {
    if (r.status === 401 && !sinCerrarSesion) alExpirar?.();
    throw new ErrorApi(r.status, datos?.codigo ?? 'error', datos?.mensaje ?? 'El servidor no pudo completar la operación.');
  }
  return datos as T;
}

/** Cabecera de autorización para recursos que se cargan fuera de pedir() (imágenes de comprobantes). */
export const cabeceraAuth = (): Record<string, string> => (token ? { authorization: 'Bearer ' + token } : {});

export const mensajeDe = (e: unknown) => (e instanceof Error ? e.message : 'Ocurrió un error inesperado.');
