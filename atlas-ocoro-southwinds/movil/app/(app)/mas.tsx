import { useState } from 'react';
import { Alert, Platform, Text, View } from 'react-native';
import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../src/api/residente';
import { useSesion } from '../../src/sesion';
import { texto, useTema } from '../../src/tema';
import { Boton, Icono, Pantalla, Tarjeta, Texto, type NombreIcono } from '../../src/ui';

function Opcion({ icono, titulo, onPress }: { icono: NombreIcono; titulo: string; onPress: () => void }) {
  const c = useTema();
  return (
    <Tarjeta onPress={onPress} estilo={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14 }}>
      <Icono nombre={icono} color={c.navy} />
      <Text style={[texto(15, 600), { color: c.ink, flex: 1 }]}>{titulo}</Text>
      <Icono nombre="adelante" color={c.muted} tam={20} />
    </Tarjeta>
  );
}

export default function Mas() {
  const c = useTema();
  const router = useRouter();
  const { usuario, salir } = useSesion();
  const inicio = useQuery({ queryKey: ['inicio'], queryFn: api.inicio });
  const m = inicio.data?.modulos ?? {};
  const [saliendo, setSaliendo] = useState(false);

  const cerrar = async () => {
    const ok = Platform.OS === 'web' ? (globalThis.confirm?.('¿Cerrar la sesión en este teléfono?') ?? true)
      : await new Promise<boolean>((r) => Alert.alert('Cerrar sesión', '¿Cerrar la sesión en este teléfono? Dejará de recibir notificaciones.',
        [{ text: 'Cancelar', style: 'cancel', onPress: () => r(false) }, { text: 'Cerrar sesión', style: 'destructive', onPress: () => r(true) }]));
    if (!ok) return;
    setSaliendo(true);
    await salir();
  };

  return (
    <Pantalla antetitulo="Su cuenta" titulo="Más">
      <Tarjeta estilo={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: usuario?.color ?? c.navy, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={[texto(18, 700), { color: '#FFFFFF' }]}>{usuario?.ini}</Text>
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[texto(16, 700), { color: c.ink }]}>{usuario?.nombre}</Text>
          <Text style={[texto(13), { color: c.muted }]}>{usuario?.email}</Text>
          {inicio.data && <Text style={[texto(13), { color: c.muted }]}>{inicio.data.proyecto.nombre} · unidad {inicio.data.unidad.id}</Text>}
        </View>
      </Tarjeta>

      {m.consumos && <Opcion icono="energia" titulo="Mis consumos" onPress={() => router.push('/consumos')} />}
      {m.renta && <Opcion icono="alquiler" titulo="Mi alquiler vacacional" onPress={() => router.push('/alquiler')} />}
      {m.cuenta && <Opcion icono="recibo" titulo="Pagos declarados" onPress={() => router.push('/pagos')} />}
      {m.servicios && <Opcion icono="servicios" titulo="Mis solicitudes de servicio" onPress={() => router.push('/solicitudes')} />}
      <Opcion icono="candado" titulo="Cambiar contraseña" onPress={() => router.push('/contrasena')} />

      <Boton titulo="Cerrar sesión" variante="peligro" icono="salir" cargando={saliendo} onPress={cerrar} />
      <Texto tenue tam={12} centro>Southwinds Residentes {Constants.expoConfig?.version ?? ''} · Plataforma Atlas Ocoro</Texto>
    </Pantalla>
  );
}
