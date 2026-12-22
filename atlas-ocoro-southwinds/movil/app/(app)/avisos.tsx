import { useEffect } from 'react';
import { Text, View } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../src/api/residente';
import type { TipoAviso } from '../../src/api/tipos';
import { haceCuanto } from '../../src/formato';
import { etiqueta, texto, useTema } from '../../src/tema';
import { Cargando, ErrorVista, Icono, Pantalla, Tarjeta, Vacio, type NombreIcono } from '../../src/ui';

const TIPO: Record<TipoAviso, { texto: string; icono: NombreIcono }> = {
  general: { texto: 'General', icono: 'avisos' },
  servicio: { texto: 'Servicio', icono: 'agua' },
  clima: { texto: 'Clima', icono: 'clima' },
  pagos: { texto: 'Pagos', icono: 'pago' },
};

/** Avisos de la administración a los propietarios del desarrollo. Al abrir la pantalla quedan leídos. */
export default function Avisos() {
  const c = useTema();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['avisos'], queryFn: api.avisos });
  const hayNuevos = !!q.data?.some((a) => !a.leido);

  useEffect(() => {
    if (!hayNuevos) return;
    const t = setTimeout(() => {
      void api.marcarAvisosLeidos(q.data?.filter((a) => !a.leido).map((a) => a.id)).then(() => qc.invalidateQueries({ queryKey: ['inicio'] })).catch(() => undefined);
    }, 1500);
    return () => clearTimeout(t);
  }, [hayNuevos, q.data, qc]);

  if (q.isPending) return <Cargando />;
  return (
    <Pantalla antetitulo="Administración" titulo="Avisos" subtitulo="Comunicados del desarrollo: mantenimiento, clima, pagos y novedades."
      onRefrescar={() => q.refetch()} refrescando={q.isRefetching}>
      {q.isError && <ErrorVista error={q.error} reintentar={() => q.refetch()} />}
      {q.data?.length === 0 && <Vacio icono="avisos" titulo="No hay avisos" texto="Cuando la administración publique un aviso le llegará una notificación." />}
      {q.data?.map((a) => {
        const t = TIPO[a.tipo] ?? TIPO.general;
        const color = a.tipo === 'clima' ? c.warn : a.tipo === 'servicio' ? c.info : c.navy;
        return (
          <Tarjeta key={a.id} estilo={!a.leido ? { borderColor: c.gold, borderWidth: 1.5 } : undefined}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: c.navy100, alignItems: 'center', justifyContent: 'center' }}>
                <Icono nombre={t.icono} color={color} tam={20} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[etiqueta(), { color: c.muted, fontSize: 10 }]}>{t.texto} · {haceCuanto(a.publicadoEn)}{!a.leido ? ' · nuevo' : ''}</Text>
                <Text style={[texto(16, 700), { color: c.ink }]}>{a.titulo}</Text>
              </View>
            </View>
            <Text style={[texto(14), { color: c.ink, lineHeight: 21 }]}>{a.cuerpo}</Text>
          </Tarjeta>
        );
      })}
    </Pantalla>
  );
}
