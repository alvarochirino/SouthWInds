import { Platform, useColorScheme, type TextStyle, type ViewStyle } from 'react-native';

/**
 * Línea gráfica Southwinds: los mismos colores que la plataforma web (frontend/styles/00-tokens-tema.css),
 * en claro y oscuro. Tipografías: DM Serif Display (títulos) y Montserrat (texto).
 */
const CLARO = {
  bg: '#F5F3EE', surface: '#FFFFFF', sunken: '#EDEAE2', ink: '#14213A', muted: '#566178', line: '#DDD8CC',
  navy: '#002E6D', navy900: '#001B42', navy100: '#E6ECF4', rail: '#001F4D', gold: '#D69929', goldInk: '#9C6A12',
  ok: '#2E7D4F', warn: '#B7791F', bad: '#B3362B', info: '#2C5D8A', onPrimary: '#FFFFFF', primary: '#002E6D',
  c1: '#002E6D', c2: '#D69929', c3: '#3C6799', c4: '#E8851A', c5: '#5A9E1B', c6: '#00A39F',
};
const OSCURO: typeof CLARO = {
  bg: '#071428', surface: '#0D1F3B', sunken: '#0A1932', ink: '#EEF2F8', muted: '#A3B2C9', line: '#1E3456',
  navy: '#9DBBEB', navy900: '#020C1C', navy100: '#12294A', rail: '#020E22', gold: '#E5B04A', goldInk: '#E5B04A',
  ok: '#5CC28A', warn: '#E8B330', bad: '#F07264', info: '#7FB0E6', onPrimary: '#071428', primary: '#9DBBEB',
  c1: '#8FB0E6', c2: '#E5B04A', c3: '#6F9AD6', c4: '#F7A84A', c5: '#8CCB5A', c6: '#33D1CC',
};

function construir(esquema: 'light' | 'dark') {
  const c = esquema === 'dark' ? OSCURO : CLARO;
  return {
    esquema,
    ...c,
    sombra: {
      shadowColor: '#001B42',
      shadowOpacity: esquema === 'dark' ? 0.35 : 0.08,
      shadowRadius: 12,
      shadowOffset: { width: 0, height: 4 },
      elevation: 3,
      ...(Platform.OS === 'web' ? { boxShadow: esquema === 'dark' ? '0 4px 16px rgba(0,0,0,.35)' : '0 4px 16px rgba(0,27,66,.08)' } : {}),
    } as ViewStyle,
  };
}
const claro = construir('light');
const oscuro = construir('dark');
export type Tema = typeof claro;

export function useTema(): Tema {
  return useColorScheme() === 'dark' ? oscuro : claro;
}

/** Mismo color con transparencia (0–100). */
export const tinte = (hex: string, pct: number) => `${hex.slice(0, 7)}${Math.round((pct / 100) * 255).toString(16).padStart(2, '0')}`;

export const FUENTES = {
  titulo: 'DMSerifDisplay_400Regular',
  texto: { 400: 'Montserrat_400Regular', 500: 'Montserrat_500Medium', 600: 'Montserrat_600SemiBold', 700: 'Montserrat_700Bold' },
} as const;

export const titulo = (tam: number): TextStyle => ({ fontFamily: FUENTES.titulo, fontSize: tam, lineHeight: Math.round(tam * 1.15) });
export const texto = (tam = 15, peso: 400 | 500 | 600 | 700 = 400): TextStyle => ({ fontFamily: FUENTES.texto[peso], fontSize: tam });
/** Etiqueta en mayúsculas espaciadas (.eyebrow de la web). */
export const etiqueta = (): TextStyle => ({ fontFamily: FUENTES.texto[600], fontSize: 11, letterSpacing: 1.6, textTransform: 'uppercase' });

export const RADIO = { tarjeta: 16, boton: 12, chip: 999 };
