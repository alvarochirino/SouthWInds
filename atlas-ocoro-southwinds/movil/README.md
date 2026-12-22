# Southwinds Residentes (app móvil)

App de iOS y Android para los **propietarios** de Southwinds, hecha con Expo SDK 54, expo-router y TanStack Query. Usa la API de la plataforma (`/api/residente`) y no tiene base de datos propia. El servidor calcula cada monto y aplica cada regla.

La documentación completa está en [docs/09-APP-MOVIL-RESIDENTES.md](../docs/09-APP-MOVIL-RESIDENTES.md): casos de uso, flujo de pagos, estructura de carpetas, notificaciones y publicación en las tiendas.

## Inicio rápido

```bash
# Desde la raíz del proyecto, con la API funcionando (npm run dev)
npm run movil:instalar
cp movil/.env.example movil/.env      # EXPO_PUBLIC_API_URL = http://<IP de su PC>:3000/api
npm run movil                         # escanee el QR con Expo Go
```

Usuario de demostración: `m.delgado@correo.com` / `Casa2026`.

| Comando (dentro de `movil/`) | Qué hace |
|---|---|
| `npm start` | Servidor de desarrollo de Expo |
| `npm run web` | La app en el navegador. Requiere `CORS_ORIGENES=http://localhost:8081` en la API |
| `npm run typecheck` | Revisión de tipos (TypeScript) |
| `npm run doctor` | Diagnóstico de dependencias de Expo |
| `npm run build:android` / `build:ios` | Compilación instalable de prueba con EAS |

Antes de la primera compilación:
1. Ejecute `eas init`.
2. Ponga la URL de Railway en `eas.json`.
3. Para Android, agregue `google-services.json`.

Ver la sección «Publicar en las tiendas» en docs/09.
