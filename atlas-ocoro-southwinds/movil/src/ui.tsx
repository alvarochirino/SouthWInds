import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Animated,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icono, type NombreIcono } from './iconos';
import { RADIO, etiqueta, texto, tinte, titulo, useTema } from './tema';
import { mensajeDe } from './api/cliente';

export { Icono, type NombreIcono };

/** Pantalla con encabezado (antetítulo + título DM Serif), desplazable y con «tirar para actualizar». */
export function Pantalla({
  antetitulo, titulo: t, subtitulo, volver, children, onRefrescar, refrescando, pie,
}: {
  antetitulo?: string; titulo: string; subtitulo?: string; volver?: boolean; children: ReactNode;
  onRefrescar?: () => void; refrescando?: boolean; pie?: ReactNode;
}) {
  const c = useTema();
  const router = useRouter();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={['top']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ padding: 16, paddingBottom: 32, gap: 12 }}
          refreshControl={onRefrescar ? <RefreshControl refreshing={!!refrescando} onRefresh={onRefrescar} tintColor={c.gold} colors={[c.navy]} /> : undefined}
        >
          {volver && (
            <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} accessibilityRole="button" accessibilityLabel="Volver"
              hitSlop={10} style={{ flexDirection: 'row', alignItems: 'center', gap: 2, alignSelf: 'flex-start', marginLeft: -6 }}>
              <Icono nombre="atras" color={c.navy} />
              <Text style={[texto(14, 600), { color: c.navy }]}>Volver</Text>
            </Pressable>
          )}
          <View style={{ gap: 4, marginBottom: 4 }}>
            {antetitulo && <Text style={[etiqueta(), { color: c.goldInk }]}>{antetitulo}</Text>}
            <Text accessibilityRole="header" style={[titulo(30), { color: c.ink }]}>{t}</Text>
            {subtitulo && <Text style={[texto(14), { color: c.muted, lineHeight: 20 }]}>{subtitulo}</Text>}
          </View>
          {children}
        </ScrollView>
        {pie}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function Tarjeta({ children, estilo, tono, onPress }: { children: ReactNode; estilo?: ViewStyle; tono?: 'aviso' | 'peligro' | 'ok' | 'marca'; onPress?: () => void }) {
  const c = useTema();
  const bg = tono === 'aviso' ? tinte(c.warn, 10) : tono === 'peligro' ? tinte(c.bad, 9) : tono === 'ok' ? tinte(c.ok, 9) : tono === 'marca' ? c.navy100 : c.surface;
  const caja: ViewStyle = { backgroundColor: bg, borderRadius: RADIO.tarjeta, borderWidth: 1, borderColor: c.line, padding: 16, gap: 8, ...c.sombra, ...estilo };
  if (!onPress) return <View style={caja}>{children}</View>;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [caja, pressed && { opacity: 0.85 }]}>
      {children}
    </Pressable>
  );
}

export function Seccion({ children }: { children: ReactNode }) {
  const c = useTema();
  return <Text style={[titulo(20), { color: c.ink, marginTop: 8 }]}>{children}</Text>;
}

export function Texto({ children, tenue, negrita, tam, centro, color }: { children: ReactNode; tenue?: boolean; negrita?: boolean; tam?: number; centro?: boolean; color?: string }) {
  const c = useTema();
  const s = tam ?? (tenue ? 13 : 15);
  return <Text style={[texto(s, negrita ? 700 : 400), { color: color ?? (tenue ? c.muted : c.ink), lineHeight: Math.round(s * 1.45), textAlign: centro ? 'center' : 'left' }]}>{children}</Text>;
}

export function Etiqueta({ children, color }: { children: ReactNode; color?: string }) {
  const c = useTema();
  return <Text style={[etiqueta(), { color: color ?? c.muted }]}>{children}</Text>;
}

/** Fila «etiqueta : valor» (lista .kv de la web). */
export function Fila({ etiqueta: e, valor, fuerte }: { etiqueta: string; valor: ReactNode; fuerte?: boolean }) {
  const c = useTema();
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: c.line }}>
      <Text style={[texto(14), { color: c.muted, flexShrink: 1 }]}>{e}</Text>
      {typeof valor === 'string' || typeof valor === 'number'
        ? <Text style={[texto(14, fuerte ? 700 : 600), { color: c.ink, textAlign: 'right', flexShrink: 1 }]}>{valor}</Text>
        : valor}
    </View>
  );
}

type Variante = 'primario' | 'secundario' | 'peligro' | 'fantasma' | 'dorado';
export function Boton({ titulo: t, onPress, variante = 'primario', deshabilitado, cargando, pequeno, icono }: {
  titulo: string; onPress: () => void; variante?: Variante; deshabilitado?: boolean; cargando?: boolean; pequeno?: boolean; icono?: NombreIcono;
}) {
  const c = useTema();
  const fondo = { primario: c.primary, dorado: c.gold, secundario: c.surface, peligro: c.surface, fantasma: 'transparent' }[variante];
  const tinta = { primario: c.onPrimary, dorado: '#1B1200', secundario: c.navy, peligro: c.bad, fantasma: c.navy }[variante];
  const borde = variante === 'secundario' || variante === 'peligro' ? c.line : 'transparent';
  const inactivo = deshabilitado || cargando;
  return (
    <Pressable onPress={onPress} disabled={inactivo} accessibilityRole="button" accessibilityState={{ disabled: !!inactivo, busy: !!cargando }}
      style={({ pressed }) => ({ minHeight: pequeno ? 38 : 50, paddingHorizontal: pequeno ? 14 : 18, borderRadius: RADIO.boton, backgroundColor: fondo,
        borderWidth: 1, borderColor: borde, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, opacity: inactivo ? 0.5 : pressed ? 0.85 : 1 })}>
      {cargando ? <ActivityIndicator color={tinta} /> : icono ? <Icono nombre={icono} color={tinta} tam={18} /> : null}
      <Text style={[texto(pequeno ? 13 : 15, 700), { color: tinta }]}>{t}</Text>
    </Pressable>
  );
}

export function Campo({ etiqueta: e, error, ayuda, ...props }: TextInputProps & { etiqueta: string; error?: string | null; ayuda?: string }) {
  const c = useTema();
  const [foco, setFoco] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      <Text style={[texto(13, 600), { color: c.ink }]}>{e}</Text>
      <TextInput
        placeholderTextColor={c.muted}
        {...props}
        onFocus={(ev) => { setFoco(true); props.onFocus?.(ev); }}
        onBlur={(ev) => { setFoco(false); props.onBlur?.(ev); }}
        style={[texto(16), { minHeight: props.multiline ? 88 : 50, borderRadius: RADIO.boton, borderWidth: 1.5, paddingHorizontal: 14, paddingVertical: 12,
          borderColor: error ? c.bad : foco ? c.gold : c.line, backgroundColor: c.surface, color: c.ink, textAlignVertical: props.multiline ? 'top' : 'center' }]}
      />
      {error ? <Text style={[texto(13, 500), { color: c.bad }]}>{error}</Text> : ayuda ? <Text style={[texto(12), { color: c.muted }]}>{ayuda}</Text> : null}
    </View>
  );
}

/** Opciones en chips (una sola elegida). */
export function Opciones<T extends string>({ etiqueta: e, opciones, valor, onCambio }: { etiqueta: string; opciones: { valor: T; texto: string }[]; valor: T | null; onCambio: (v: T) => void }) {
  const c = useTema();
  return (
    <View style={{ gap: 6 }}>
      <Text style={[texto(13, 600), { color: c.ink }]}>{e}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {opciones.map((o) => {
          const sel = o.valor === valor;
          return (
            <Pressable key={o.valor} onPress={() => onCambio(o.valor)} accessibilityRole="radio" accessibilityState={{ selected: sel }}
              style={{ minHeight: 40, paddingHorizontal: 14, borderRadius: RADIO.chip, borderWidth: 1.5, justifyContent: 'center',
                borderColor: sel ? c.navy : c.line, backgroundColor: sel ? c.navy100 : c.surface }}>
              <Text style={[texto(14, sel ? 700 : 500), { color: sel ? c.navy : c.ink }]}>{o.texto}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** Píldora de estado con punto de color (pill de la web). */
export function Estado({ texto: t, color }: { texto: string; color: string }) {
  const c = useTema();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: RADIO.chip, backgroundColor: tinte(color, 12) }}>
      <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: color }} />
      <Text style={[texto(12, 600), { color: c.ink }]}>{t}</Text>
    </View>
  );
}
export function colorEstado(c: ReturnType<typeof useTema>, estado: string): string {
  return ({ Pagado: c.ok, Validado: c.ok, Completada: c.ok, Pendiente: c.warn, Solicitada: c.warn, 'En revisión': c.info, Programada: c.info,
    Vencido: c.bad, Rechazado: c.bad, Cancelada: c.muted } as Record<string, string>)[estado] ?? c.muted;
}

export function Barra({ fraccion, color, alto = 10 }: { fraccion: number; color?: string; alto?: number }) {
  const c = useTema();
  return (
    <View style={{ height: alto, borderRadius: alto, backgroundColor: c.sunken, overflow: 'hidden' }} accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(fraccion * 100) }}>
      <View style={{ width: `${Math.max(0, Math.min(1, fraccion)) * 100}%`, height: '100%', backgroundColor: color ?? c.gold, borderRadius: alto }} />
    </View>
  );
}

/** Indicador (kpi de la web). */
export function Indicador({ titulo: t, valor, detalle, color }: { titulo: string; valor: string; detalle?: string; color?: string }) {
  const c = useTema();
  return (
    <View style={{ flex: 1, minWidth: 140, backgroundColor: c.surface, borderRadius: RADIO.tarjeta, borderWidth: 1, borderColor: c.line, padding: 14, gap: 4 }}>
      <Text style={[etiqueta(), { color: c.muted, fontSize: 10 }]}>{t}</Text>
      <Text style={[texto(20, 700), { color: color ?? c.ink }]}>{valor}</Text>
      {detalle && <Text style={[texto(12), { color: c.muted }]}>{detalle}</Text>}
    </View>
  );
}

export function Cargando({ texto: t = 'Cargando…' }: { texto?: string }) {
  const c = useTema();
  return (
    <View style={{ flex: 1, minHeight: 200, alignItems: 'center', justifyContent: 'center', gap: 12, backgroundColor: c.bg }}>
      <ActivityIndicator size="large" color={c.gold} />
      <Text style={[texto(14), { color: c.muted }]}>{t}</Text>
    </View>
  );
}

export function ErrorVista({ error, reintentar }: { error: unknown; reintentar?: () => void }) {
  return (
    <Tarjeta tono="peligro">
      <Texto negrita>No se pudo cargar.</Texto>
      <Texto tenue>{mensajeDe(error)}</Texto>
      {reintentar && <Boton titulo="Reintentar" variante="secundario" pequeno onPress={reintentar} />}
    </Tarjeta>
  );
}

export function Vacio({ icono, titulo: t, texto: d }: { icono: NombreIcono; titulo: string; texto?: string }) {
  const c = useTema();
  return (
    <View style={{ alignItems: 'center', gap: 8, paddingVertical: 28 }}>
      <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: c.navy100, alignItems: 'center', justifyContent: 'center' }}>
        <Icono nombre={icono} color={c.navy} tam={26} />
      </View>
      <Text style={[texto(15, 700), { color: c.ink }]}>{t}</Text>
      {d && <Text style={[texto(13), { color: c.muted, textAlign: 'center', maxWidth: 300 }]}>{d}</Text>}
    </View>
  );
}

// ---------- Mensaje emergente (toast) ----------
const CtxMensaje = createContext<(m: string) => void>(() => undefined);
export const useMensaje = () => useContext(CtxMensaje);

export function ProveedorMensajes({ children }: { children: ReactNode }) {
  const c = useTema();
  const ins = useSafeAreaInsets();
  const [msg, setMsg] = useState<string | null>(null);
  const op = useRef(new Animated.Value(0)).current;
  const t = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mostrar = useCallback((m: string) => {
    setMsg(m);
    Animated.timing(op, { toValue: 1, duration: 160, useNativeDriver: Platform.OS !== 'web' }).start();
    if (t.current) clearTimeout(t.current);
    t.current = setTimeout(() => Animated.timing(op, { toValue: 0, duration: 200, useNativeDriver: Platform.OS !== 'web' }).start(() => setMsg(null)), 3200);
  }, [op]);
  useEffect(() => () => { if (t.current) clearTimeout(t.current); }, []);
  return (
    <CtxMensaje.Provider value={mostrar}>
      {children}
      {msg && (
        <Animated.View pointerEvents="none" accessibilityLiveRegion="polite"
          style={{ position: 'absolute', left: 16, right: 16, bottom: ins.bottom + 84, opacity: op, backgroundColor: c.navy900, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 14, ...c.sombra }}>
          <Text style={[texto(14, 600), { color: '#FFFFFF', textAlign: 'center' }]}>{msg}</Text>
        </Animated.View>
      )}
    </CtxMensaje.Provider>
  );
}

// ---------- Hoja inferior ----------
export function Hoja({ visible, onCerrar, titulo: t, children }: { visible: boolean; onCerrar: () => void; titulo: string; children: ReactNode }) {
  const c = useTema();
  const ins = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onCerrar}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,15,40,.45)' }} onPress={onCerrar} accessibilityLabel="Cerrar" />
        <View style={{ backgroundColor: c.bg, borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 18, paddingBottom: ins.bottom + 18, gap: 12, maxHeight: '88%' }}>
          <View style={{ alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: c.line }} />
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text style={[titulo(22), { color: c.ink, flexShrink: 1 }]}>{t}</Text>
            <Pressable onPress={onCerrar} hitSlop={10} accessibilityRole="button" accessibilityLabel="Cerrar">
              <Icono nombre="cerrar" color={c.muted} />
            </Pressable>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12 }}>{children}</ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
