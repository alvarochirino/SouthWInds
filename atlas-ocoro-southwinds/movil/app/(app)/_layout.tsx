import { Tabs } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../src/api/residente';
import { Icono, type NombreIcono } from '../../src/iconos';
import { FUENTES, useTema } from '../../src/tema';

/** Pantallas sin pestaña propia (se abren desde otras). */
const OCULTAS = ['pagar', 'pagos', 'pago/[id]', 'recibo/[k]', 'consumos', 'alquiler', 'contrasena', 'solicitudes'];

/**
 * Pestañas del propietario. Cada una aparece solo si el perfil tiene su módulo en seguridad.rol_modulos
 * (el mismo menú que la web: mi · cuenta · servicios · portal).
 */
export default function PestanasResidente() {
  const c = useTema();
  const inicio = useQuery({ queryKey: ['inicio'], queryFn: api.inicio });
  const m = inicio.data?.modulos;
  const ve = (k: keyof NonNullable<typeof m>) => !m || !!m[k];
  const icono = (n: NombreIcono) => ({ color }: { color: string }) => <Icono nombre={n} color={color} tam={24} />;
  const noLeidos = inicio.data?.avisosNoLeidos ?? 0;

  return (
    <Tabs
      backBehavior="history"
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: c.esquema === 'dark' ? c.gold : c.navy,
        tabBarInactiveTintColor: c.muted,
        tabBarStyle: { backgroundColor: c.surface, borderTopColor: c.line, minHeight: 60 },
        tabBarLabelStyle: { fontFamily: FUENTES.texto[600], fontSize: 11 },
        tabBarBadgeStyle: { backgroundColor: c.gold, color: '#1B1200', fontFamily: FUENTES.texto[700], fontSize: 11 },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Inicio', tabBarIcon: icono('inicio') }} />
      <Tabs.Screen name="cuenta" options={{ title: 'Mi cuenta', tabBarIcon: icono('cuenta'), href: ve('cuenta') ? undefined : null }} />
      <Tabs.Screen name="servicios" options={{ title: 'Servicios', tabBarIcon: icono('servicios'), href: ve('servicios') ? undefined : null }} />
      <Tabs.Screen name="avisos" options={{ title: 'Avisos', tabBarIcon: icono('avisos'), tabBarBadge: noLeidos ? noLeidos : undefined, href: ve('portal') ? undefined : null }} />
      <Tabs.Screen name="mas" options={{ title: 'Más', tabBarIcon: icono('mas') }} />
      {OCULTAS.map((n) => (
        <Tabs.Screen key={n} name={n} options={{ href: null }} />
      ))}
    </Tabs>
  );
}
