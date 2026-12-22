import { ScrollView, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../src/api/residente';
import { pct, plural, usd } from '../../src/formato';
import { texto, useTema } from '../../src/tema';
import { Cargando, ErrorVista, Fila, Indicador, Pantalla, Seccion, Tarjeta, Texto, Vacio } from '../../src/ui';

/** Alquiler vacacional de su unidad. Neto = bruto − comisión del canal − gestión Atlas − limpieza (misma fórmula que la web). */
export default function Alquiler() {
  const c = useTema();
  const q = useQuery({ queryKey: ['alquiler'], queryFn: api.alquiler });
  if (q.isPending) return <Cargando />;
  if (q.isError) return <Pantalla volver titulo="Mi alquiler"><ErrorVista error={q.error} reintentar={() => q.refetch()} /></Pantalla>;
  const d = q.data;
  const colores = [c.c1, c.c2, c.c3, c.c4, c.c5, c.c6];
  const canales = [...new Set(d.reservas.map((r) => r.canal))];
  const colorDe = (canal: string) => colores[canales.indexOf(canal) % colores.length];

  return (
    <Pantalla volver antetitulo="Mi propiedad" titulo="Mi alquiler vacacional" subtitulo={`Período: ${d.periodo}`} onRefrescar={() => q.refetch()} refrescando={q.isRefetching}>
      {!d.enPool && <Tarjeta tono="marca"><Texto>Su unidad no está incluida en el pool de alquiler. Consulte a la administración si desea sumarla.</Texto></Tarjeta>}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        <Indicador titulo="Ocupación" valor={pct(d.ocupacion)} detalle={`${d.noches} de ${d.dias} noches`} />
        <Indicador titulo="Tarifa por noche" valor={d.tarifaNoche ? usd(d.tarifaNoche, 0) : '—'} detalle="en todos los canales" />
        <Indicador titulo="Ingreso bruto" valor={usd(d.bruto, 0)} />
        <Indicador titulo="Neto para usted" valor={usd(d.neto, 0)} color={c.ok} />
      </View>

      <Seccion>Calendario</Seccion>
      <Tarjeta>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={{ flexDirection: 'row', gap: 2 }}>
            {Array.from({ length: d.dias }, (_, dia) => {
              const r = d.reservas.find((x) => dia >= x.diaInicio && dia < x.diaFin);
              return (
                <View key={dia} style={{ width: 22, alignItems: 'center', gap: 4 }}>
                  <Text style={[texto(10), { color: c.muted }]}>{dia + 1}</Text>
                  <View style={{ width: 22, height: 26, borderRadius: 4, backgroundColor: r ? colorDe(r.canal) : c.sunken }} />
                </View>
              );
            })}
          </View>
        </ScrollView>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
          {canales.map((k) => (
            <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <View style={{ width: 10, height: 10, borderRadius: 2, backgroundColor: colorDe(k) }} />
              <Text style={[texto(12), { color: c.muted }]}>{d.reservas.find((r) => r.canal === k)?.canalNombre}</Text>
            </View>
          ))}
        </View>
      </Tarjeta>

      <Seccion>Liquidación por reserva</Seccion>
      <Texto tenue tam={12}>Neto = bruto − comisión del canal − gestión Atlas {pct(d.comisionGestion)} − limpieza {usd(d.limpiezaPorReserva, 0)} por reserva.</Texto>
      {d.reservas.length === 0 && <Vacio icono="alquiler" titulo="Sin reservas en el período" />}
      {d.reservas.map((r) => (
        <Tarjeta key={r.id} estilo={{ gap: 0 }}>
          <Text style={[texto(15, 700), { color: c.ink, marginBottom: 4 }]}>{r.canalNombre} · {r.diaInicio + 1}–{r.diaFin}</Text>
          <Fila etiqueta={`${plural(r.noches, 'noche', 'noches')} × ${usd(r.tarifa, 0)}`} valor={usd(r.bruto)} />
          <Fila etiqueta="Comisión del canal" valor={`− ${usd(r.comision)}`} />
          <Fila etiqueta="Gestión Atlas" valor={`− ${usd(r.gestion)}`} />
          <Fila etiqueta="Limpieza" valor={`− ${usd(r.limpieza)}`} />
          <Fila etiqueta="Neto" valor={usd(r.neto)} fuerte />
        </Tarjeta>
      ))}
    </Pantalla>
  );
}
