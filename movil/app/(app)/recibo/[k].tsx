import { useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { mensajeDe } from '../../../src/api/cliente';
import { api } from '../../../src/api/residente';
import { fechaLarga, usd } from '../../../src/formato';
import { compartirRecibo } from '../../../src/recibo';
import { Boton, Cargando, ErrorVista, Fila, Pantalla, Tarjeta, useMensaje } from '../../../src/ui';

/** Recibo de una cuota del plan ya pagada (mismo número que la web: AO-<unidad>-<cuota>). */
export default function ReciboCuota() {
  const mostrar = useMensaje();
  const { k } = useLocalSearchParams<{ k: string }>();
  const q = useQuery({ queryKey: ['recibo', k], queryFn: () => api.reciboCuota(Number(k)) });
  if (q.isPending) return <Cargando />;
  if (q.isError) return <Pantalla volver titulo="Recibo"><ErrorVista error={q.error} reintentar={() => q.refetch()} /></Pantalla>;
  const r = q.data;
  const filas: [string, string][] = [['Propietario', r.propietario], ['Unidad', r.unidad], ['Cuota', `${r.cuota} de ${r.de}`], ['Fecha', fechaLarga(r.fecha)],
    ['Amortización e interés', usd(r.amortizacionInteres)], ['Impuesto', usd(r.impuesto)]];
  return (
    <Pantalla volver antetitulo="Mi cuenta" titulo="Recibo de pago" subtitulo={`N.º ${r.recibo}`}>
      <Tarjeta>
        {filas.map(([e, v]) => <Fila key={e} etiqueta={e} valor={v} />)}
        <Fila etiqueta="Total pagado" valor={usd(r.total)} fuerte />
      </Tarjeta>
      <Boton titulo="Descargar recibo (PDF)" icono="recibo"
        onPress={() => compartirRecibo({ titulo: 'Recibo de pago', numero: r.recibo, filas, total: usd(r.total) }).catch((e) => mostrar(mensajeDe(e)))} />
    </Pantalla>
  );
}
