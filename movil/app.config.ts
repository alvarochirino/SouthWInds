import fs from 'node:fs';
import type { ExpoConfig } from 'expo/config';

/**
 * Configuración de la app de residentes Southwinds.
 *  EXPO_PUBLIC_API_URL  URL de la API con /api al final (ej. https://atlas.up.railway.app/api).
 *                       En los builds la fija el perfil de eas.json; en desarrollo, el archivo .env.
 *  EAS_PROJECT_ID       Identificador del proyecto en expo.dev (lo da `eas init`). Sin él no hay notificaciones push.
 *  GOOGLE_SERVICES_JSON Ruta de google-services.json de Firebase (Android). En EAS se carga como variable de tipo
 *                       archivo; en local basta dejar el archivo en movil/google-services.json (no se sube a git).
 * Guía: movil/README.md.
 */
const EAS_PROJECT_ID = process.env.EAS_PROJECT_ID ?? '';
const NAVY = '#002E6D';
// Firebase Cloud Messaging (Android): sin este archivo el build funciona pero Android no recibe notificaciones.
const GOOGLE_SERVICES = process.env.GOOGLE_SERVICES_JSON ?? (fs.existsSync('./google-services.json') ? './google-services.json' : undefined);

const config: ExpoConfig = {
  name: 'Southwinds Residentes',
  slug: 'southwinds-residentes',
  scheme: 'southwinds',
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'automatic',
  newArchEnabled: true,
  splash: { image: './assets/splash.png', resizeMode: 'contain', backgroundColor: NAVY },
  ios: {
    bundleIdentifier: 'bz.southwinds.residentes',
    supportsTablet: true,
    infoPlist: {
      NSCameraUsageDescription: 'La cámara se usa para fotografiar el comprobante de su pago.',
      NSPhotoLibraryUsageDescription: 'La galería se usa para adjuntar el comprobante de su pago.',
    },
  },
  android: {
    package: 'bz.southwinds.residentes',
    adaptiveIcon: { foregroundImage: './assets/adaptive-icon.png', backgroundColor: NAVY },
    permissions: ['CAMERA', 'POST_NOTIFICATIONS'],
    versionCode: 1,
    ...(GOOGLE_SERVICES ? { googleServicesFile: GOOGLE_SERVICES } : {}),
  },
  web: { bundler: 'metro', favicon: './assets/icon.png' },
  plugins: [
    'expo-router',
    'expo-secure-store',
    'expo-font',
    ['expo-image-picker', { photosPermission: 'La galería se usa para adjuntar el comprobante de su pago.', cameraPermission: 'La cámara se usa para fotografiar el comprobante de su pago.' }],
    ['expo-notifications', { icon: './assets/notification-icon.png', color: NAVY }],
  ],
  experiments: { typedRoutes: false },
  extra: {
    apiUrl: process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3000/api',
    eas: EAS_PROJECT_ID ? { projectId: EAS_PROJECT_ID } : undefined,
  },
};

export default config;
