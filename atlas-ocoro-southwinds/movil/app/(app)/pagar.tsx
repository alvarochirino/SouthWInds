import { useState } from 'react';
import { Image, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { mensajeDe } from '../../src/api/cliente';
import { api, type ArchivoLocal } from '../../src/api/residente';
import type { MedioPago } from '../../src/api/tipos';
import { fotoComprobante, pdfComprobante } from '../../src/comprobante';
import { fechaCorta, hoy, plural, sumarDias, usd } from '../../src/formato';
import { etiqueta, texto, titulo, useTema } from '../../src/tema';
import { Boton, Campo, Cargando, ErrorVista, Fila, Icono, Opciones, Pantalla, Tarjeta, Texto, useMensaje } from '../../src/ui';

const AYUDA_MEDIO: Record<MedioPago, string> = {
  Wire: 'Escriba el número de referencia o el MT103 de la transferencia internacional.',
  Zelle: 'Escriba el número de confirmación que le dio Zelle.',
  Transferencia: 'Escriba el número de operación de su banco.',
  PayPal: 'Escriba el identificador de la transacción de PayPal.',
};

/**
 * Declarar un pago. El monto lo calcula el servidor (no se escribe): las cuotas se pagan en orden desde la siguiente
 * pendiente y los cargos deben estar pendientes. El estado de cuenta cambia cuando la administración valida el comprobante.
 */
export default function Pagar() {
  const c = useTema();
  const router = useRouter();
  const mostrar = useMensaje();
  const qc = useQueryClient();
  const p = useLocalSearchParams<{ tipo?: string; cantidad?: string; cargos?: string }>();
  const tipo = p.tipo === 'cargos' ? 'cargos' : 'cuotas';
  const cantidad = Math.max(1, Number(p.cantidad) || 1);
  const ids = (p.cargos ?? '').split(',').filter(Boolean);
  const cuenta = useQuery({ queryKey: ['cuenta'], queryFn: api.cuenta });

  const [medio, setMedio] = useState<MedioPago | null>(null);
  const [referencia, setReferencia] = useState('');
  const [fecha, setFecha] = useState(hoy());
  const [archivo, setArchivo] = useState<ArchivoLocal | null>(null);
  const [errores, setErrores] = useState<Record<string, string>>({});

  const enviar = useMutation({
    mutationFn: () => api.declararPago({ tipo, cantidad, cargos: ids, medio: medio as MedioPago, referencia: referencia.trim(), fechaPago: fecha, comprobante: archivo as ArchivoLocal }),
    onSuccess: (pago) => {
      void qc.invalidateQueries({ queryKey: ['cuenta'] });
      void qc.invalidateQueries({ queryKey: ['inicio'] });
      void qc.invalidateQueries({ queryKey: ['pagos'] });
      mostrar('Pago enviado. La administración validará su comprobante y le avisará.');
      router.replace(`/pago/${pago.id}`);
    },
  });

  if (cuenta.isPending) return <Cargando />;
  if (cuenta.isError) return <Pantalla titulo="Declarar pago" volver><ErrorVista error={cuenta.error} reintentar={() => cuenta.refetch()} /></Pantalla>;
  const plan = cuenta.data.plan;
  const cargos = cuenta.data.cargos.filter((x) => ids.includes(x.id));
  const desde = plan.tienePlan ? plan.cuotasPagadas + 1 : 0;
  const total = tipo === 'cuotas' ? (plan.tienePlan ? plan.totalMensual * cantidad : 0) : cargos.reduce((s, x) => s + x.monto, 0);

  const elegir = async (origen: 'camara' | 'galeria' | 'pdf') => {
    try {
      const a = origen === 'pdf' ? await pdfComprobante() : await fotoComprobante(origen);
      if (a) { setArchivo(a); setErrores((e) => ({ ...e, archivo: '' })); }
    } catch (e) {
      mostrar(mensajeDe(e));
    }
  };

  const validar = () => {
    const e: Record<string, string> = {};
    if (!medio) e.medio = 'Elija cómo pagó.';
    if (referencia.trim().length < 3) e.referencia = 'Escriba la referencia del pago (3 caracteres o más).';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || fecha > hoy()) e.fecha = 'Use el formato AAAA-MM-DD; no puede ser una fecha futura.';
    if (!archivo) e.archivo = 'Adjunte la foto o el PDF del comprobante.';
    setErrores(e);
    return Object.keys(e).length === 0;
  };

  return (
    <Pantalla volver antetitulo="Mi cuenta" titulo="Declarar pago" subtitulo="Pague con los datos bancarios que le entregó la administración y envíe aquí el comprobante.">
      <View style={{ backgroundColor: c.rail, borderRadius: 18, padding: 18, gap: 4 }}>
        <Text style={[etiqueta(), { color: '#E5B04A' }]}>{tipo === 'cuotas' ? cantidad > 1 ? `Cuotas ${desde} a ${desde + cantidad - 1}` : `Cuota ${desde}` : plural(cargos.length, 'cargo', 'cargos')}</Text>
        <Text style={[titulo(32), { color: '#FFFFFF' }]}>{usd(total)}</Text>
        <Text style={[texto(13), { color: '#C9D6EA' }]}>Monto calculado por la plataforma. Pague exactamente este importe.</Text>
      </View>
      {tipo === 'cargos' && (
        <Tarjeta estilo={{ gap: 0, paddingVertical: 6 }}>
          {cargos.map((x) => <Fila key={x.id} etiqueta={x.concepto} valor={usd(x.monto)} />)}
        </Tarjeta>
      )}

      <Opciones<MedioPago> etiqueta="¿Cómo pagó?" valor={medio} onCambio={(v) => { setMedio(v); setErrores((e) => ({ ...e, medio: '' })); }}
        opciones={cuenta.data.medios.map((m) => ({ valor: m, texto: m }))} />
      {errores.medio ? <Text style={[texto(13, 500), { color: c.bad }]}>{errores.medio}</Text> : null}

      <Campo etiqueta="Referencia o número de operación" value={referencia} onChangeText={setReferencia} autoCapitalize="characters" maxLength={80}
        error={errores.referencia} ayuda={medio ? AYUDA_MEDIO[medio] : 'El número que identifica su pago en el banco o la aplicación.'} />

      <View style={{ gap: 8 }}>
        <Opciones etiqueta="Fecha del pago" valor={fecha === hoy() ? 'hoy' : fecha === sumarDias(hoy(), -1) ? 'ayer' : 'otra'}
          onCambio={(v) => (v === 'hoy' ? setFecha(hoy()) : v === 'ayer' ? setFecha(sumarDias(hoy(), -1)) : setFecha(''))}
          opciones={[{ valor: 'hoy', texto: 'Hoy' }, { valor: 'ayer', texto: 'Ayer' }, { valor: 'otra', texto: 'Otra fecha' }]} />
        {fecha !== hoy() && fecha !== sumarDias(hoy(), -1) && (
          <Campo etiqueta="Fecha (AAAA-MM-DD)" value={fecha} onChangeText={setFecha} placeholder={sumarDias(hoy(), -3)} keyboardType="numbers-and-punctuation" maxLength={10} error={errores.fecha} />
        )}
        {fecha && /^\d{4}-\d{2}-\d{2}$/.test(fecha) && <Texto tenue tam={12}>Pagado el {fechaCorta(fecha)}</Texto>}
      </View>

      <View style={{ gap: 8 }}>
        <Text style={[texto(13, 600), { color: c.ink }]}>Comprobante</Text>
        {archivo ? (
          <Tarjeta estilo={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            {archivo.tipo === 'application/pdf'
              ? <View style={{ width: 56, height: 56, borderRadius: 10, backgroundColor: c.navy100, alignItems: 'center', justifyContent: 'center' }}><Icono nombre="documento" color={c.navy} /></View>
              : <Image source={{ uri: archivo.uri }} style={{ width: 56, height: 56, borderRadius: 10 }} accessibilityLabel="Foto del comprobante" />}
            <View style={{ flex: 1 }}>
              <Texto negrita>{archivo.tipo === 'application/pdf' ? archivo.nombre : 'Foto del comprobante'}</Texto>
              <Texto tenue tam={12}>Lista para enviar</Texto>
            </View>
            <Boton titulo="Cambiar" variante="fantasma" pequeno onPress={() => setArchivo(null)} />
          </Tarjeta>
        ) : (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <View style={{ flex: 1, minWidth: 100 }}><Boton titulo="Cámara" icono="camara" variante="secundario" onPress={() => elegir('camara')} /></View>
            <View style={{ flex: 1, minWidth: 100 }}><Boton titulo="Galería" icono="galeria" variante="secundario" onPress={() => elegir('galeria')} /></View>
            <View style={{ flex: 1, minWidth: 100 }}><Boton titulo="PDF" icono="documento" variante="secundario" onPress={() => elegir('pdf')} /></View>
          </View>
        )}
        {errores.archivo ? <Text style={[texto(13, 500), { color: c.bad }]}>{errores.archivo}</Text> : null}
      </View>

      {enviar.isError && <Tarjeta tono="peligro"><Texto negrita>No se pudo enviar.</Texto><Texto tenue>{mensajeDe(enviar.error)}</Texto></Tarjeta>}
      <Boton titulo="Enviar comprobante" icono="check" cargando={enviar.isPending} onPress={() => validar() && enviar.mutate()} />
      <Texto tenue tam={12}>Su estado de cuenta se actualiza cuando la administración confirma el ingreso del dinero. Recibirá una notificación.</Texto>
    </Pantalla>
  );
}
