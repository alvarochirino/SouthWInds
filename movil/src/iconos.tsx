import Svg, { Circle, Path, Rect } from 'react-native-svg';

/** Íconos de trazo (24×24), del mismo estilo que el menú de la plataforma web. */
export type NombreIcono =
  | 'inicio' | 'cuenta' | 'servicios' | 'avisos' | 'mas' | 'atras' | 'adelante' | 'check' | 'camara' | 'galeria' | 'documento'
  | 'energia' | 'agua' | 'casa' | 'salir' | 'candado' | 'recibo' | 'alquiler' | 'reloj' | 'alerta' | 'cerrar' | 'clima' | 'pago';

const TRAZOS: Record<NombreIcono, (c: string) => React.ReactNode> = {
  inicio: () => <Path d="M3 11l9-7 9 7v10H3z M9 21v-6h6v6" />,
  cuenta: () => <><Rect x={2} y={5} width={20} height={14} rx={2} /><Path d="M2 10h20M6 15h4" /></>,
  servicios: () => <Path d="M14.7 6.3a4 4 0 00-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 005.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z" />,
  avisos: () => <Path d="M6 8a6 6 0 0112 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.9 1.9 0 003.4 0" />,
  mas: () => <><Circle cx={5} cy={12} r={1.4} /><Circle cx={12} cy={12} r={1.4} /><Circle cx={19} cy={12} r={1.4} /></>,
  atras: () => <Path d="M15 18l-6-6 6-6" />,
  adelante: () => <Path d="M9 18l6-6-6-6" />,
  check: () => <Path d="M5 12.5l4.5 4.5L19 7.5" />,
  camara: () => <><Path d="M4 8h3l2-3h6l2 3h3v11H4z" /><Circle cx={12} cy={13} r={3.5} /></>,
  galeria: () => <><Rect x={3} y={4} width={18} height={16} rx={2} /><Circle cx={9} cy={10} r={2} /><Path d="M21 17l-5-5-9 8" /></>,
  documento: () => <><Path d="M6 2h9l5 5v15H6z" /><Path d="M14 2v6h6M9 13h7M9 17h5" /></>,
  energia: () => <Path d="M13 2L4 14h7l-1 8 9-12h-7z" />,
  agua: () => <Path d="M12 2s7 8 7 13a7 7 0 01-14 0c0-5 7-13 7-13z" />,
  casa: () => <><Path d="M3 10l9-6 9 6" /><Path d="M5 9v12h14V9M10 21v-6h4v6" /></>,
  salir: () => <Path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10" />,
  candado: () => <><Rect x={4} y={10} width={16} height={11} rx={2} /><Path d="M8 10V7a4 4 0 018 0v3" /></>,
  recibo: () => <Path d="M6 2h12v20l-3-2-3 2-3-2-3 2zM9 7h6M9 11h6M9 15h4" />,
  alquiler: () => <><Rect x={3} y={4} width={18} height={17} rx={2} /><Path d="M3 9h18M8 2v4M16 2v4" /></>,
  reloj: () => <><Circle cx={12} cy={12} r={9} /><Path d="M12 7v5l3 2" /></>,
  alerta: () => <><Path d="M12 3l10 18H2z" /><Path d="M12 10v5M12 18v.5" /></>,
  cerrar: () => <Path d="M6 6l12 12M18 6L6 18" />,
  clima: () => <Path d="M3 12h3a3 3 0 100-6M2 16h13a3 3 0 110 6M4 9h11a3 3 0 100-6" />,
  pago: () => <><Rect x={2} y={6} width={20} height={12} rx={2} /><Circle cx={12} cy={12} r={2.5} /><Path d="M6 9v.01M18 15v.01" /></>,
};

export function Icono({ nombre, color, tam = 22, grosor = 1.8 }: { nombre: NombreIcono; color: string; tam?: number; grosor?: number }) {
  return (
    <Svg width={tam} height={tam} style={{ flexShrink: 0 }} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={grosor} strokeLinecap="round" strokeLinejoin="round">
      {TRAZOS[nombre](color)}
    </Svg>
  );
}
