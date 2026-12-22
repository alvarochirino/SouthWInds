import { useState } from 'react';
import { Image, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { API_URL, cabeceraAuth, mensajeDe } from '../../../src/api/cliente';
import { api } from '../../../src/api/residente';
import { fechaCorta, fechaLarga, usd } from '../../../src/formato';
import { compartirRecibo } from '../../../src/recibo';
import { useTema } from '../../../src/tema';
import { Boton, Cargando, ErrorVista, Estado, Fila, Pantalla, Tarjeta, Texto, colorEstado, useMensaje } from '../../../src/ui';
import { conceptoPago } from '../../../src/textos';

export default function DetallePago() {
  const c = useTema();
  const mostrar = useMensaje();
  const { id } = useLocalSearchParams<{ id: string }>();
  const q = useQuery({ queryKey: ['pago', id], queryFn: () => api.pago(Number(id)) });
  const [verComprobante, setVerComprobante] = useState(false);
  if (q.isPending) return <Cargando />;
  if (q.isError) return <Pantalla volver titulo="Pago"><ErrorVista error={q.error} reintentar={() => q.refetch()} /></Pantalla>;
  const p = q.data;

  const recibo = async () => {
    try {
      await compartirRecibo({
        titulo: 'Recibo de pago', numero: p.recibo ?? '',
        filas: [['Concepto', conceptoPago(p)], ...(p.detalle ?? []).map((x): [string, string] => [x.concepto, usd(x.monto)]),
          ['Medio de pago', p.medio], ['Referencia', p.referencia], ['Fecha del pago', fechaLarga(p.fechaPago)], ['Validado', p.revisadoEn ? fechaLarga(p.revisadoEn) : '—']],
        total: usd(p.monto),
      });
    } catch (e) {
      mostrar(mensajeDe(e));
    }
  };

  return (
    <Pantalla volver antetitulo="Pagos declarados" titulo={conceptoPago(p)} onRefrescar={() => q.refetch()} refrescando={q.isRefetching}>
      <Tarjeta>
        <Estado texto={p.estado} color={colorEstado(c, p.estado)} />
        {p.estado === 'En revisión' && <Texto tenue>La administración está verificando el ingreso del dinero. Le avisaremos cuando lo valide.</Texto>}
        {p.estado === 'Rechazado' && <Texto>Motivo: {p.motivoRechazo}. Puede declarar el pago de nuevo desde «Mi cuenta».</Texto>}
        <Fila etiqueta="Monto" valor={usd(p.monto)} fuerte />
        {(p.detalle ?? []).map((x) => <Fila key={x.id} etiqueta={x.concepto} valor={usd(x.monto)} />)}
        <Fila etiqueta="Medio" valor={p.medio} />
        <Fila etiqueta="Referencia" valor={p.referencia} />
        <Fila etiqueta="Fecha del pago" valor={fechaCorta(p.fechaPago)} />
        <Fila etiqueta="Enviado" valor={fechaCorta(p.creadoEn)} />
        {p.recibo && <Fila etiqueta="Recibo" valor={p.recibo} />}
      </Tarjeta>
      {p.estado === 'Validado' && <Boton titulo="Descargar recibo (PDF)" icono="recibo" onPress={recibo} />}
      {p.tieneComprobante && (
        verComprobante ? (
          <Tarjeta>
            <Texto tenue tam={12}>Comprobante enviado</Texto>
            <View style={{ borderRadius: 10, overflow: 'hidden', backgroundColor: c.sunken }}>
              {/* Las fotos se cargan con la sesión: el comprobante es privado. */}
              {p.comprobanteTipo === 'application/pdf' ? <Texto tenue>El comprobante es un PDF; la administración lo revisa desde la plataforma web.</Texto> : <Image source={{ uri: API_URL + api.rutaComprobante(p.id), headers: cabeceraAuth() }} style={{ width: '100%', aspectRatio: 3 / 4 }} resizeMode="contain"
                accessibilityLabel="Comprobante del pago" />}
            </View>
          </Tarjeta>
        ) : (
          <Boton titulo="Ver comprobante enviado" variante="secundario" icono="galeria" onPress={() => setVerComprobante(true)} />
        )
      )}
    </Pantalla>
  );
}
