import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../src/api/residente';
import { useSesion } from '../../src/sesion';
import { fechaCorta, pct, plural, usd } from '../../src/formato';
import { etiqueta, texto, titulo, useTema } from '../../src/tema';
import { Barra, Boton, Cargando, ErrorVista, Fila, Icono, Indicador, Pantalla, Seccion, Tarjeta, Texto, type NombreIcono } from '../../src/ui';

function Acceso({ icono, titulo: t, detalle, onPress }: { icono: NombreIcono; titulo: string; detalle: string; onPress: () => void }) {
  const c = useTema();
  return (
    <Tarjeta onPress={onPress} estilo={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14 }}>
      <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: c.navy100, alignItems: 'center', justifyContent: 'center' }}>
        <Icono nombre={icono} color={c.navy} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[texto(15, 700), { color: c.ink }]}>{t}</Text>
        <Text style={[texto(13), { color: c.muted }]}>{detalle}</Text>
      </View>
      <Icono nombre="adelante" color={c.muted} tam={20} />
    </Tarjeta>
  );
}

export default function Inicio() {
  const c = useTema();
  const router = useRouter();
  const { usuario } = useSesion();
  const q = useQuery({ queryKey: ['inicio'], queryFn: api.inicio });

  if (q.isPending) return <Cargando />;
  if (q.isError) return <Pantalla titulo="Inicio"><ErrorVista error={q.error} reintentar={() => q.refetch()} /></Pantalla>;
  const d = q.data;
  const u = d.unidad;
  const plan = d.plan;
  const nombre = (usuario?.nombre ?? '').split(' ')[0];

  return (
    <Pantalla antetitulo={`${d.proyecto.nombre} · Mz ${u.manzano} · Unidad ${u.numero}`} titulo={`Hola, ${nombre}`} subtitulo={d.proyecto.lugar}
      onRefrescar={() => q.refetch()} refrescando={q.isRefetching}>
      {/* Ficha de la unidad */}
      <View style={{ backgroundColor: c.rail, borderRadius: 18, padding: 18, gap: 6 }}>
        <Text style={[etiqueta(), { color: '#E5B04A' }]}>Su casa · {u.id}</Text>
        <Text style={[titulo(26), { color: '#FFFFFF' }]}>{u.modeloInfo?.nombre ?? (u.tipo === 'lote' ? 'Lote' : 'Unidad')}</Text>
        <Text style={[texto(14), { color: '#C9D6EA' }]}>
          {u.modeloInfo ? `${u.modeloInfo.m2} m² · ${plural(u.modeloInfo.dorm, 'dormitorio', 'dormitorios')} · ${plural(u.modeloInfo.banos, 'baño', 'baños')} · ` : ''}lote de {u.superficie_m2} m²
        </Text>
        {u.en_pool_alquiler && <Text style={[texto(13, 600), { color: '#E5B04A' }]}>Incluida en el pool de alquiler vacacional</Text>}
      </View>

      {/* Plan de pagos */}
      {plan.tienePlan ? (
        <Tarjeta>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' }}>
            <View>
              <Text style={[etiqueta(), { color: c.muted }]}>Plan de pagos</Text>
              <Text style={[texto(26, 700), { color: c.ink }]}>{pct(plan.avance)}</Text>
            </View>
            <Text style={[texto(13), { color: c.muted }]}>{plan.cuotasPagadas} de {plan.cuotasTotales} cuotas</Text>
          </View>
          <Barra fraccion={plan.avance} />
          {plan.proxima && (
            <Fila etiqueta={`Próxima cuota (n.º ${plan.proxima.numero}) · vence ${fechaCorta(plan.proxima.vence)}`} valor={usd(plan.proxima.monto)} fuerte />
          )}
          <Fila etiqueta="Saldo de capital" valor={usd(plan.saldoCapital)} />
          {d.modulos.cuenta && <Boton titulo="Ver estado de cuenta" variante="secundario" onPress={() => router.push('/cuenta')} />}
        </Tarjeta>
      ) : (
        <Tarjeta><Texto tenue>{plan.modo_pago === 'contado' ? 'Su unidad está pagada al contado: no tiene plan de cuotas.' : 'Su unidad no tiene un plan de pagos a crédito.'}</Texto></Tarjeta>
      )}

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        <Indicador titulo="Cargos por pagar" valor={usd(d.cargosPendientes.monto)} color={d.cargosPendientes.vencidos ? c.bad : d.cargosPendientes.cantidad ? c.warn : undefined}
          detalle={d.cargosPendientes.cantidad ? `${plural(d.cargosPendientes.cantidad, 'cargo', 'cargos')}${d.cargosPendientes.vencidos ? ` · ${d.cargosPendientes.vencidos} vencido(s)` : ''}` : 'Está al día'} />
        {d.alquiler && <Indicador titulo={`Alquiler · ${d.alquiler.periodo}`} valor={usd(d.alquiler.neto, 0)} detalle={`neto · ${plural(d.alquiler.noches, 'noche', 'noches')}`} />}
      </View>

      {d.pagosEnRevision > 0 && (
        <Tarjeta tono="marca" onPress={() => router.push('/pagos')}>
          <Texto negrita>{plural(d.pagosEnRevision, 'pago en revisión', 'pagos en revisión')}</Texto>
          <Texto tenue>La administración valida su comprobante y le avisa. Toque para ver el detalle.</Texto>
        </Tarjeta>
      )}

      <Seccion>Accesos</Seccion>
      {d.modulos.portal && <Acceso icono="avisos" titulo="Avisos" detalle={d.avisosNoLeidos ? `${plural(d.avisosNoLeidos, 'aviso nuevo', 'avisos nuevos')}` : 'Comunicados de la administración'} onPress={() => router.push('/avisos')} />}
      {d.modulos.cuenta && <Acceso icono="pago" titulo="Declarar un pago" detalle="Cuotas o cargos, con foto del comprobante" onPress={() => router.push('/cuenta')} />}
      {d.modulos.servicios && <Acceso icono="servicios" titulo="Servicios para su casa" detalle="Limpieza, mantenimiento, catering y más" onPress={() => router.push('/servicios')} />}
      {d.modulos.consumos && <Acceso icono="energia" titulo="Mis consumos" detalle="Energía, agua y presión de su calle" onPress={() => router.push('/consumos')} />}
      {d.modulos.renta && <Acceso icono="alquiler" titulo="Mi alquiler" detalle="Ocupación y liquidación por reserva" onPress={() => router.push('/alquiler')} />}
    </Pantalla>
  );
}
