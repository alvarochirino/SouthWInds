import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../src/api/residente';
import { conceptoPago } from '../../src/textos';
import { fechaCorta, haceCuanto, usd } from '../../src/formato';
import { texto, useTema } from '../../src/tema';
import { Cargando, ErrorVista, Estado, Icono, Pantalla, Tarjeta, Vacio, colorEstado } from '../../src/ui';

export default function Pagos() {
  const c = useTema();
  const router = useRouter();
  const q = useQuery({ queryKey: ['pagos'], queryFn: api.pagos });
  if (q.isPending) return <Cargando />;
  return (
    <Pantalla volver antetitulo="Mi cuenta" titulo="Pagos declarados" subtitulo="Cada pago queda en revisión hasta que la administración confirma el ingreso."
      onRefrescar={() => q.refetch()} refrescando={q.isRefetching}>
      {q.isError && <ErrorVista error={q.error} reintentar={() => q.refetch()} />}
      {q.data?.length === 0 && <Vacio icono="recibo" titulo="Todavía no declaró pagos" texto="Desde «Mi cuenta» marque cuotas o cargos y envíe su comprobante." />}
      {q.data?.map((p) => (
        <Tarjeta key={p.id} onPress={() => router.push(`/pago/${p.id}`)} estilo={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={[texto(15, 700), { color: c.ink }]}>{conceptoPago(p)}</Text>
            <Text style={[texto(13), { color: c.muted }]}>{usd(p.monto)} · {p.medio} · pagado el {fechaCorta(p.fechaPago)}</Text>
            <Text style={[texto(12), { color: c.muted }]}>Enviado {haceCuanto(p.creadoEn)}</Text>
            <Estado texto={p.estado} color={colorEstado(c, p.estado)} />
          </View>
          <Icono nombre="adelante" color={c.muted} tam={20} />
        </Tarjeta>
      ))}
    </Pantalla>
  );
}
