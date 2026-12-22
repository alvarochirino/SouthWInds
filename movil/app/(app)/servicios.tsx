import { useState } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { mensajeDe } from '../../src/api/cliente';
import { api } from '../../src/api/residente';
import type { Servicio } from '../../src/api/tipos';
import { fechaCorta, hoy, plural, sumarDias, usd } from '../../src/formato';
import { etiqueta, texto, useTema } from '../../src/tema';
import { Boton, Campo, Cargando, ErrorVista, Fila, Hoja, Opciones, Pantalla, Tarjeta, Texto, useMensaje } from '../../src/ui';

/** Servicios para su casa: cada solicitud agrega un cargo pendiente al estado de cuenta (misma regla que la web). */
export default function Servicios() {
  const c = useTema();
  const router = useRouter();
  const mostrar = useMensaje();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['servicios'], queryFn: api.servicios });
  const [elegido, setElegido] = useState<Servicio | null>(null);
  const [cantidad, setCantidad] = useState('1');
  const [inicio, setInicio] = useState(sumarDias(hoy(), 1));
  const [nota, setNota] = useState('');
  const [error, setError] = useState<string | null>(null);

  const solicitar = useMutation({
    mutationFn: () => api.solicitar({ servicio: elegido!.nombre, cantidad: Number(cantidad), fecha_inicio: inicio, nota: nota.trim() || undefined }),
    onSuccess: () => {
      setElegido(null);
      for (const k of ['solicitudes', 'cuenta', 'inicio']) void qc.invalidateQueries({ queryKey: [k] });
      mostrar('Solicitud registrada. El cargo aparece en su estado de cuenta.');
    },
    onError: (e) => setError(mensajeDe(e)),
  });

  const abrir = (s: Servicio) => {
    setElegido(s); setCantidad('1'); setInicio(sumarDias(hoy(), 1)); setNota(''); setError(null);
  };
  const confirmar = () => {
    const n = Number(cantidad);
    const max = elegido?.periodo === 'mes' ? 24 : 60;
    if (!Number.isInteger(n) || n < 1 || n > max) return setError(`Indique ${elegido?.periodo === 'mes' ? 'los meses (1 a 24)' : 'los días (1 a 60)'}.`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(inicio) || inicio < hoy()) return setError('La fecha de inicio debe ser hoy o posterior (AAAA-MM-DD).');
    setError(null);
    solicitar.mutate();
  };

  if (q.isPending) return <Cargando />;
  if (q.isError) return <Pantalla titulo="Servicios"><ErrorVista error={q.error} reintentar={() => q.refetch()} /></Pantalla>;
  const n = Number(cantidad) || 0;

  return (
    <Pantalla antetitulo="Mi propiedad" titulo="Servicios para su casa" subtitulo={q.data.nota} onRefrescar={() => q.refetch()} refrescando={q.isRefetching}>
      <Boton titulo="Mis solicitudes" variante="secundario" icono="reloj" onPress={() => router.push('/solicitudes')} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {q.data.servicios.map((s) => (
          <View key={s.nombre} style={{ flexBasis: '47%', flexGrow: 1 }}>
            <Tarjeta estilo={{ flex: 1, justifyContent: 'space-between' }}>
              <View style={{ gap: 4 }}>
                <Text style={[etiqueta(), { color: c.goldInk, fontSize: 10 }]}>{s.periodo === 'mes' ? 'Mensual' : 'Por día'}</Text>
                <Text style={[texto(15, 700), { color: c.ink }]}>{s.concepto}</Text>
                <Text style={[texto(14, 600), { color: c.navy }]}>{usd(s.precio, 0)} <Text style={[texto(12), { color: c.muted }]}>/{s.periodo}</Text></Text>
              </View>
              {q.data.puedeSolicitar && <Boton titulo="Solicitar" pequeno onPress={() => abrir(s)} />}
            </Tarjeta>
          </View>
        ))}
      </View>

      <Hoja visible={!!elegido} onCerrar={() => setElegido(null)} titulo={elegido?.concepto ?? ''}>
        {elegido && (
          <>
            <Campo etiqueta={elegido.periodo === 'mes' ? 'Meses' : 'Días'} value={cantidad} onChangeText={(v) => setCantidad(v.replace(/\D/g, ''))} keyboardType="number-pad" maxLength={2} />
            <Opciones etiqueta="Fecha de inicio" valor={inicio === hoy() ? 'hoy' : inicio === sumarDias(hoy(), 1) ? 'manana' : 'otra'}
              onCambio={(v) => setInicio(v === 'hoy' ? hoy() : v === 'manana' ? sumarDias(hoy(), 1) : sumarDias(hoy(), 7))}
              opciones={[{ valor: 'hoy', texto: 'Hoy' }, { valor: 'manana', texto: 'Mañana' }, { valor: 'otra', texto: 'Otra fecha' }]} />
            {inicio !== hoy() && inicio !== sumarDias(hoy(), 1) && (
              <Campo etiqueta="Fecha (AAAA-MM-DD)" value={inicio} onChangeText={setInicio} keyboardType="numbers-and-punctuation" maxLength={10} />
            )}
            <Campo etiqueta="Nota para el equipo (opcional)" value={nota} onChangeText={setNota} multiline maxLength={500} placeholder="Ej.: por la tarde, tocar el timbre" />
            <Tarjeta tono="marca" estilo={{ gap: 0 }}>
              <Fila etiqueta={`${plural(n, elegido.periodo === 'mes' ? 'mes' : 'día', elegido.periodo === 'mes' ? 'meses' : 'días')} × ${usd(elegido.precio, 0)}`} valor={usd(elegido.precio * n)} fuerte />
              <Texto tenue tam={12}>Desde el {/^\d{4}-\d{2}-\d{2}$/.test(inicio) ? fechaCorta(inicio) : '—'}. Se agrega a su estado de cuenta como cargo pendiente.</Texto>
            </Tarjeta>
            {error && <Text style={[texto(14, 600), { color: c.bad }]}>{error}</Text>}
            <Boton titulo="Confirmar solicitud" cargando={solicitar.isPending} onPress={confirmar} />
          </>
        )}
      </Hoja>
    </Pantalla>
  );
}
