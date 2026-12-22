import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../src/api/residente';
import type { Cargo, Cuota } from '../../src/api/tipos';
import { fechaCorta, numero, pct, plural, usd } from '../../src/formato';
import { etiqueta, texto, useTema } from '../../src/tema';
import { Barra, Boton, Cargando, ErrorVista, Estado, Fila, Hoja, Icono, Pantalla, Seccion, Tarjeta, Texto, colorEstado } from '../../src/ui';

function Casilla({ marcada, habilitada, onPress, etiqueta: e }: { marcada: boolean; habilitada: boolean; onPress: () => void; etiqueta: string }) {
  const c = useTema();
  return (
    <Pressable onPress={onPress} disabled={!habilitada} hitSlop={8} accessibilityRole="checkbox" accessibilityState={{ checked: marcada, disabled: !habilitada }} accessibilityLabel={e}
      style={{ width: 26, height: 26, borderRadius: 7, borderWidth: 2, borderColor: marcada ? c.navy : c.line, backgroundColor: marcada ? c.navy : c.surface,
        alignItems: 'center', justifyContent: 'center', opacity: habilitada ? 1 : 0.35 }}>
      {marcada && <Icono nombre="check" color={c.onPrimary} tam={16} grosor={2.6} />}
    </Pressable>
  );
}

export default function Cuenta() {
  const c = useTema();
  const router = useRouter();
  const q = useQuery({ queryKey: ['cuenta'], queryFn: api.cuenta });
  const [cuotas, setCuotas] = useState(0);              // cuántas cuotas marcadas, siempre desde la siguiente pendiente
  const [cargos, setCargos] = useState<string[]>([]);
  const [verSaldo, setVerSaldo] = useState(false);

  const pendientes = useMemo(() => (q.data?.plan.tienePlan ? (q.data.plan.cuotas ?? []).filter((k) => k.estado === 'Pendiente') : []), [q.data]);
  const hayCuotasEnRevision = !!(q.data?.plan.tienePlan && q.data.plan.cuotas?.some((k) => k.estado === 'En revisión'));

  if (q.isPending) return <Cargando />;
  if (q.isError) return <Pantalla titulo="Mi cuenta"><ErrorVista error={q.error} reintentar={() => q.refetch()} /></Pantalla>;
  const { plan, puedePagar } = q.data;

  // Las cuotas se pagan en orden: marcar una cuota marca también las anteriores pendientes.
  const tocarCuota = (k: Cuota) => {
    const i = pendientes.findIndex((p) => p.numero === k.numero);
    if (i < 0) return;
    setCuotas(cuotas === i + 1 ? i : i + 1);
  };
  const totalCuotas = plan.tienePlan ? cuotas * plan.totalMensual : 0;
  const tocarCargo = (x: Cargo) => setCargos((s) => (s.includes(x.id) ? s.filter((y) => y !== x.id) : [...s, x.id]));
  const totalCargos = q.data.cargos.filter((x) => cargos.includes(x.id)).reduce((s, x) => s + x.monto, 0);

  return (
    <Pantalla antetitulo="Mi propiedad" titulo="Estado de cuenta" onRefrescar={() => { setCuotas(0); setCargos([]); void q.refetch(); }} refrescando={q.isRefetching}>
      {plan.tienePlan ? (
        <>
          <Tarjeta>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' }}>
              <View>
                <Text style={[etiqueta(), { color: c.muted }]}>Plan de pagos</Text>
                <Text style={[texto(26, 700), { color: c.ink }]}>{pct(plan.avance)}</Text>
              </View>
              <Text style={[texto(13), { color: c.muted }]}>{plan.cuotasPagadas} de {plan.cuotasTotales} cuotas</Text>
            </View>
            <Barra fraccion={plan.avance} />
            <Fila etiqueta="Saldo de capital" valor={usd(plan.saldoCapital)} />
            <Texto tenue tam={12}>
              Cuota {usd(plan.cuota)} + impuesto {usd(plan.impuestoMensual)} = {usd(plan.totalMensual)} · {plan.cuotasTotales} meses al {numero(plan.tasaAnual * 100)} % anual
            </Texto>
            <Boton titulo="Ver monto para pagar todo el saldo" variante="fantasma" pequeno onPress={() => setVerSaldo(true)} />
          </Tarjeta>

          <Seccion>Cuotas</Seccion>
          {hayCuotasEnRevision && (
            <Tarjeta tono="marca"><Texto tenue>Tiene un pago de cuotas en revisión. Podrá declarar las siguientes cuando la administración lo valide.</Texto></Tarjeta>
          )}
          <Tarjeta estilo={{ gap: 0, paddingVertical: 6 }}>
            {(plan.cuotas ?? []).map((k) => {
              const i = pendientes.findIndex((p) => p.numero === k.numero);
              const marcada = i >= 0 && i < cuotas;
              return (
                <View key={k.numero} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: c.line }}>
                  {puedePagar && !hayCuotasEnRevision ? (
                    <Casilla marcada={marcada || k.estado === 'Pagado'} habilitada={k.estado === 'Pendiente'} onPress={() => tocarCuota(k)} etiqueta={`Cuota ${k.numero}`} />
                  ) : null}
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={[texto(14, 700), { color: c.ink }]}>Cuota {k.numero}</Text>
                    <Text style={[texto(12), { color: c.muted }]}>Vence {fechaCorta(k.vence)} · {usd(k.monto)}</Text>
                  </View>
                  {k.estado === 'Pagado' ? (
                    <Boton titulo="Recibo" variante="fantasma" pequeno onPress={() => router.push(`/recibo/${k.numero}`)} />
                  ) : (
                    <Estado texto={k.estado} color={colorEstado(c, k.estado)} />
                  )}
                </View>
              );
            })}
          </Tarjeta>
          {puedePagar && cuotas > 0 && (
            <Boton titulo={`Pagar ${plural(cuotas, 'cuota', 'cuotas')} · ${usd(totalCuotas)}`} icono="pago"
              onPress={() => router.push({ pathname: '/pagar', params: { tipo: 'cuotas', cantidad: String(cuotas) } })} />
          )}
          {puedePagar && !hayCuotasEnRevision && pendientes.length > 0 && cuotas === 0 && <Texto tenue tam={12}>Marque las cuotas a pagar: se pagan en orden, desde la siguiente pendiente.</Texto>}
        </>
      ) : (
        <Tarjeta><Texto tenue>Su unidad no tiene un plan de cuotas a crédito.</Texto></Tarjeta>
      )}

      <Seccion>Cargos del mes · servicios y expensas</Seccion>
      <Tarjeta estilo={{ gap: 0, paddingVertical: 6 }}>
        {q.data.cargos.length === 0 && <Texto tenue>No tiene cargos este mes.</Texto>}
        {q.data.cargos.map((x) => (
          <View key={x.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: c.line }}>
            {puedePagar && <Casilla marcada={cargos.includes(x.id) || x.estado === 'Pagado'} habilitada={x.pagable} onPress={() => tocarCargo(x)} etiqueta={x.concepto} />}
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[texto(14, 700), { color: c.ink }]}>{x.concepto}</Text>
              <Text style={[texto(12), { color: c.muted }]}>
                {usd(x.monto)}{x.medio ? ` · ${x.medio}` : ''}{x.esCuota && x.estado !== 'Pagado' ? ' · se paga desde «Cuotas»' : ''}
              </Text>
            </View>
            <Estado texto={x.estado} color={colorEstado(c, x.estado)} />
          </View>
        ))}
      </Tarjeta>
      {puedePagar && cargos.length > 0 && (
        <Boton titulo={`Pagar ${plural(cargos.length, 'cargo', 'cargos')} · ${usd(totalCargos)}`} icono="pago"
          onPress={() => router.push({ pathname: '/pagar', params: { tipo: 'cargos', cargos: cargos.join(',') } })} />
      )}

      <Boton titulo="Historial de pagos declarados" variante="secundario" icono="recibo" onPress={() => router.push('/pagos')} />
      {!puedePagar && <Texto tenue tam={12}>Su perfil solo puede consultar el estado de cuenta.</Texto>}

      {plan.tienePlan && (
        <Hoja visible={verSaldo} onCerrar={() => setVerSaldo(false)} titulo="Pago total del saldo">
          <Fila etiqueta="Saldo de capital" valor={usd(plan.cancelacion.saldoCapital)} />
          <Fila etiqueta="Impuesto pendiente" valor={usd(plan.cancelacion.impuestoPendiente)} />
          <Fila etiqueta="Total para cancelar" valor={usd(plan.cancelacion.total)} fuerte />
          <Texto tenue>{plan.cancelacion.nota} Para cancelar el saldo, coordine el monto exacto con la administración.</Texto>
          <Boton titulo="Entendido" variante="secundario" onPress={() => setVerSaldo(false)} />
        </Hoja>
      )}
    </Pantalla>
  );
}
