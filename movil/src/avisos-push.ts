import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';

/** Pantalla que abre cada notificación (campo data.pantalla que envía backend/src/servicios/push.js). */
const RUTAS: Record<string, string> = { avisos: '/avisos', pagos: '/pagos', cuenta: '/cuenta', solicitudes: '/servicios' };

/**
 * Con sesión iniciada:
 *  · al tocar una notificación (también con la app cerrada) abre su pantalla;
 *  · con la app abierta muestra el mensaje dentro de la app y actualiza los datos.
 */
export function useNotificacionesPush(activo: boolean, mostrar: (m: string) => void) {
  const router = useRouter();
  const qc = useQueryClient();
  const atendida = useRef<string | null>(null);

  useEffect(() => {
    if (!activo || Platform.OS === 'web') return;
    const abrir = (r: Notifications.NotificationResponse | null) => {
      if (!r || r.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
      const id = r.notification.request.identifier;
      if (atendida.current === id) return;
      atendida.current = id;
      const destino = RUTAS[String(r.notification.request.content.data?.pantalla ?? '')];
      void qc.invalidateQueries();
      if (destino) setTimeout(() => router.push(destino as never), 0);
      void Notifications.clearLastNotificationResponseAsync();
    };
    // Notificación que abrió la app estando cerrada, y las que se tocan con la app abierta o en segundo plano.
    void Notifications.getLastNotificationResponseAsync().then(abrir).catch(() => undefined);
    const sub = Notifications.addNotificationResponseReceivedListener(abrir);
    return () => sub.remove();
  }, [activo, router, qc]);

  useEffect(() => {
    if (!activo || Platform.OS === 'web') return;
    const sub = Notifications.addNotificationReceivedListener((n) => {
      qc.invalidateQueries();
      const { title, body } = n.request.content;
      if (title || body) mostrar([title, body].filter(Boolean).join(': '));
    });
    return () => sub.remove();
  }, [activo, qc, mostrar]);
}
