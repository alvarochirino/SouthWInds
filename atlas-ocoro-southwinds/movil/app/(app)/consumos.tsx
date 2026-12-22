import { Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../src/api/residente';
import { numero, pct, usd } from '../../src/formato';
import { texto, useTema } from '../../src/tema';
import { Barra, Cargando, ErrorVista, Estado, Fila, Icono, Indicador, Pantalla, Seccion, Tarjeta, Texto } from '../../src/ui';

export default function Consumos() {
  const c = useTema();
  const q = useQuery({ queryKey: ['consumos'], queryFn: api.consumos });
  if (q.isPending) return <Cargando />;
  if (q.isError) return <Pantalla volver titulo="Mis consumos"><ErrorVista error={q.error} reintentar={() => q.refetch()} /></Pantalla>;
  const d = q.data;
  const p = d.presion;
  return (
    <Pantalla volver antetitulo="Mi propiedad" titulo="Mis consumos" subtitulo={`Período: ${d.periodo}`} onRefrescar={() => q.refetch()} refrescando={q.isRefetching}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        <Indicador titulo="Energía" valor={`${numero(d.energia.kwh)} kWh`} detalle={usd(d.energia.costo)} />
        <Indicador titulo="Agua" valor={`${numero(d.agua.m3, 1)} m³`} detalle={usd(d.agua.costo)} />
        <Indicador titulo="Origen solar" valor={pct(d.energia.fraccionSolar)} detalle="de su energía viene de la planta FV" color={c.ok} />
        <Indicador titulo="CO₂ evitado" valor={`${numero(d.energia.co2EvitadoKg)} kg`} detalle="este mes, por energía solar" />
      </View>

      <Tarjeta>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Icono nombre="energia" color={c.gold} />
          <Text style={[texto(15, 700), { color: c.ink }]}>Energía solar</Text>
        </View>
        <Barra fraccion={d.energia.fraccionSolar} color={c.ok} />
        <Fila etiqueta="Tarifa" valor={`${usd(d.energia.tarifa)} por kWh`} />
      </Tarjeta>

      {p && (
        <Tarjeta>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Icono nombre="agua" color={c.info} />
            <Text style={[texto(15, 700), { color: c.ink, flex: 1 }]}>Presión del agua en su calle</Text>
            <Estado texto={p.estado} color={p.estado === 'Normal' ? c.ok : c.warn} />
          </View>
          <Text style={[texto(28, 700), { color: c.ink }]}>{numero(p.bar, 1)} bar</Text>
          <Barra fraccion={p.bar / 6} color={p.estado === 'Normal' ? c.info : c.warn} />
          <Texto tenue tam={12}>{p.zona} · rango normal {numero(p.minimo, 1)}–{numero(p.maximo, 1)} bar</Texto>
          <Fila etiqueta="Tarifa del agua" valor={`${usd(d.agua.tarifa)} por m³`} />
        </Tarjeta>
      )}

      <Seccion>Consejos de ahorro</Seccion>
      {d.consejos.map((t) => <Tarjeta key={t} tono="marca"><Texto>{t}</Texto></Tarjeta>)}
    </Pantalla>
  );
}
