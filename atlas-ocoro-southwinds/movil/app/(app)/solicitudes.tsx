import { Alert, Platform, Text, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { mensajeDe } from '../../src/api/cliente';
import { api } from '../../src/api/residente';
import type { Solicitud } from '../../src/api/tipos';
import { fechaCorta, haceCuanto, plural, usd } from '../../src/formato';
import { texto, useTema } from '../../src/tema';
import { Boton, Cargando, ErrorVista, Estado, Pantalla, Tarjeta, Texto, Vacio, colorEstado, useMensaje } from '../../src/ui';

const confirmar = (mensaje: string) =>
  Platform.OS === 'web'
    ? Promise.resolve(globalThis.confirm?.(mensaje) ?? true)
    : new Promise<boolean>((r) => Alert.alert('Cancelar solicitud', mensaje, [{ text: 'No', style: 'cancel', onPress: () => r(false) }, { text: 'Sí, cancelar', style: 'destructive', onPress: () => r(true) }]));

/** Mis solicitudes. Se pueden cancelar mientras están «Solicitada»; después, con la administración. */
export default function Solicitudes() {
  const c = useTema();
  const mostrar = useMensaje();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['solicitudes'], queryFn: api.solicitudes });
  const cancelar = useMutation({
    mutationFn: (s: Solicitud) => api.cancelarSolicitud(s.id),
    onSuccess: () => {
      for (const k of ['solicitudes', 'cuenta', 'inicio']) void qc.invalidateQueries({ queryKey: [k] });
      mostrar('Solicitud cancelada. Se quitó su cargo del estado de cuenta.');
    },
    onError: (e) => mostrar(mensajeDe(e)),
  });
  if (q.isPending) return <Cargando />;
  return (
    <Pantalla volver antetitulo="Servicios" titulo="Mis solicitudes" onRefrescar={() => q.refetch()} refrescando={q.isRefetching}>
      {q.isError && <ErrorVista error={q.error} reintentar={() => q.refetch()} />}
      {q.data?.length === 0 && <Vacio icono="servicios" titulo="No tiene solicitudes" texto="Pida un servicio desde el catálogo de «Servicios»." />}
      {q.data?.map((s) => (
        <Tarjeta key={s.id}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
            <Text style={[texto(15, 700), { color: c.ink, flex: 1 }]}>{s.servicio}</Text>
            <Text style={[texto(15, 700), { color: c.ink }]}>{usd(s.total)}</Text>
          </View>
          <Texto tenue tam={13}>
            {plural(s.cantidad, s.periodo === 'mes' ? 'mes' : 'día', s.periodo === 'mes' ? 'meses' : 'días')} desde el {fechaCorta(s.fechaInicio)} · pedida {haceCuanto(s.creadoEn)}
          </Texto>
          {s.nota && <Texto tenue tam={13}>Nota: {s.nota}</Texto>}
          <Estado texto={s.estado} color={colorEstado(c, s.estado)} />
          {s.estado === 'Solicitada' && (
            <Boton titulo="Cancelar solicitud" variante="peligro" pequeno cargando={cancelar.isPending && cancelar.variables?.id === s.id}
              onPress={async () => { if (await confirmar(`¿Cancelar ${s.servicio}? Se quitará el cargo de ${usd(s.total)} de su estado de cuenta.`)) cancelar.mutate(s); }} />
          )}
        </Tarjeta>
      ))}
    </Pantalla>
  );
}
