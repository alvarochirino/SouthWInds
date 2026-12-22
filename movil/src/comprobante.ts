import { Platform } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { SaveFormat, manipulateAsync } from 'expo-image-manipulator';
import type { ArchivoLocal } from './api/residente';

/** Lado mayor y calidad de la foto del comprobante: legible y liviana (~200–400 KB). */
const LADO_MAX = 1600;
const CALIDAD = 0.75;
/** El servidor acepta hasta 10 MB (backend/src/rutas/residente.js). */
export const LIMITE_BYTES = 10 * 1048576;

/** Saca una foto del comprobante o la elige de la galería. Devuelve null si se canceló. */
export async function fotoComprobante(origen: 'camara' | 'galeria'): Promise<ArchivoLocal | null> {
  if (origen === 'camara' && Platform.OS !== 'web') {
    const p = await ImagePicker.requestCameraPermissionsAsync();
    if (!p.granted) throw new Error('Necesitamos permiso de cámara para fotografiar el comprobante. Actívelo en los ajustes del teléfono.');
  }
  const opciones: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1, exif: false };
  const r = origen === 'camara' && Platform.OS !== 'web' ? await ImagePicker.launchCameraAsync(opciones) : await ImagePicker.launchImageLibraryAsync(opciones);
  const a = r.canceled ? null : r.assets[0];
  if (!a) return null;
  const mayor = Math.max(a.width, a.height);
  const redimensionar = mayor > LADO_MAX ? [{ resize: a.width >= a.height ? { width: LADO_MAX } : { height: LADO_MAX } }] : [];
  const out = await manipulateAsync(a.uri, redimensionar, { compress: CALIDAD, format: SaveFormat.JPEG });
  return { uri: out.uri, nombre: 'comprobante.jpg', tipo: 'image/jpeg' };
}

/** Elige un PDF (comprobante de transferencia bancaria descargado). */
export async function pdfComprobante(): Promise<ArchivoLocal | null> {
  const r = await DocumentPicker.getDocumentAsync({ type: 'application/pdf', copyToCacheDirectory: true, multiple: false });
  const a = r.canceled ? null : r.assets[0];
  if (!a) return null;
  if (a.size && a.size > LIMITE_BYTES) throw new Error('El PDF supera 10 MB. Elija un archivo más liviano.');
  return { uri: a.uri, nombre: a.name || 'comprobante.pdf', tipo: 'application/pdf' };
}
