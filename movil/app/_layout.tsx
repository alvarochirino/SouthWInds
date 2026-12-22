import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';
import { focusManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import { DMSerifDisplay_400Regular } from '@expo-google-fonts/dm-serif-display';
import { Montserrat_400Regular, Montserrat_500Medium, Montserrat_600SemiBold, Montserrat_700Bold } from '@expo-google-fonts/montserrat';
import { ProveedorSesion, useSesion } from '../src/sesion';
import { useNotificacionesPush } from '../src/avisos-push';
import { useTema } from '../src/tema';
import { Cargando, ProveedorMensajes, useMensaje } from '../src/ui';

void SplashScreen.preventAutoHideAsync().catch(() => undefined);

const clienteConsultas = new QueryClient({ defaultOptions: { queries: { staleTime: 20_000, retry: 1 } } });

// Al volver a la app se refrescan los datos vencidos (lo que la administración validó o publicó mientras tanto).
if (Platform.OS !== 'web') {
  focusManager.setEventListener((setFocused) => {
    const s = AppState.addEventListener('change', (e) => setFocused(e === 'active'));
    return () => s.remove();
  });
}

/** Redirige según la sesión: (auth) sin sesión, (app) con sesión de propietario. */
function Puerta() {
  const { listo, usuario } = useSesion();
  const segmentos = useSegments();
  const router = useRouter();
  const c = useTema();
  const mostrar = useMensaje();
  useNotificacionesPush(!!usuario, mostrar);

  useEffect(() => {
    if (!listo) return;
    void SplashScreen.hideAsync().catch(() => undefined);
    const enAuth = segmentos[0] === '(auth)';
    if (!usuario && !enAuth) router.replace('/ingresar');
    else if (usuario && enAuth) router.replace('/');
  }, [listo, usuario, segmentos, router]);

  if (!listo) return <Cargando texto="Abriendo su cuenta…" />;
  return (
    <>
      <StatusBar style={c.esquema === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg } }} />
    </>
  );
}

export default function Raiz() {
  const [fuentes, errorFuentes] = useFonts({ DMSerifDisplay_400Regular, Montserrat_400Regular, Montserrat_500Medium, Montserrat_600SemiBold, Montserrat_700Bold });
  if (!fuentes && !errorFuentes) return null;
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={clienteConsultas}>
        <ProveedorSesion>
          <ProveedorMensajes>
            <Puerta />
          </ProveedorMensajes>
        </ProveedorSesion>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
