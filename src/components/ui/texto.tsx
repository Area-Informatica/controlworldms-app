import { Text, type TextProps, type TextStyle } from 'react-native';

import { Fuentes } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const VARIANTES = {
  /** Encabezado de pantalla. */
  titulo: { fontSize: 26, lineHeight: 32, fontFamily: Fuentes.bold, letterSpacing: -0.4 },
  /** Encabezado de sección. */
  subtitulo: { fontSize: 18, lineHeight: 24, fontFamily: Fuentes.semibold, letterSpacing: -0.2 },
  /** Título de tarjeta o fila. */
  destacado: { fontSize: 16, lineHeight: 22, fontFamily: Fuentes.semibold },
  cuerpo: { fontSize: 15, lineHeight: 22, fontFamily: Fuentes.regular },
  cuerpoMedio: { fontSize: 15, lineHeight: 22, fontFamily: Fuentes.medium },
  secundario: { fontSize: 13, lineHeight: 18, fontFamily: Fuentes.regular },
  secundarioMedio: { fontSize: 13, lineHeight: 18, fontFamily: Fuentes.medium },
  /** Rótulo en mayúsculas sobre un grupo o un dato. */
  rotulo: { fontSize: 11, lineHeight: 14, fontFamily: Fuentes.semibold, letterSpacing: 0.6, textTransform: 'uppercase' },
} satisfies Record<string, TextStyle>;

type Props = TextProps & {
  variante?: keyof typeof VARIANTES;
  color?: 'texto' | 'secundario' | 'tenue' | 'acento' | 'sobrePrimario';
};

export function Texto({ variante = 'cuerpo', color, style, ...resto }: Props) {
  const tema = useTheme();

  const porDefecto = variante === 'secundario' || variante === 'rotulo' ? 'secundario' : 'texto';
  const colores = {
    texto: tema.text,
    secundario: tema.textSecondary,
    tenue: tema.textMuted,
    acento: tema.tint,
    sobrePrimario: tema.onPrimary,
  };

  return <Text {...resto} style={[VARIANTES[variante], { color: colores[color ?? porDefecto] }, style]} />;
}
