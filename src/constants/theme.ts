/**
 * Tema de la app. Los colores salen de la paleta de la web (controlworldms/tailwind.config.js):
 * primary = verde azulado de marca, neutros = slate y los mismos semánticos
 * (success / warning / danger / info). La estética es de app nativa, no una copia de la web.
 */

export const Paleta = {
  primary: {
    50: '#e6f7f5',
    100: '#ccefed',
    200: '#99dfdb',
    300: '#66cfc9',
    400: '#33bfb7',
    500: '#009486',
    600: '#00796e',
    700: '#005f56',
    800: '#00463e',
    900: '#002c26',
  },
  slate: {
    50: '#f8fafc',
    100: '#f1f5f9',
    200: '#e2e8f0',
    300: '#cbd5e1',
    400: '#94a3b8',
    500: '#64748b',
    600: '#475569',
    700: '#334155',
    800: '#1e293b',
    900: '#0f172a',
    950: '#020617',
  },
} as const;

const light = {
  background: Paleta.slate[100],
  surface: '#ffffff',
  surfaceAlt: Paleta.slate[50],
  border: Paleta.slate[200],
  borderStrong: Paleta.slate[300],

  text: Paleta.slate[900],
  textSecondary: Paleta.slate[600],
  textMuted: Paleta.slate[400],

  /** Fondo de botones y barras de marca; el texto encima va en onPrimary. */
  primary: Paleta.primary[600],
  primaryPressed: Paleta.primary[700],
  /** Acento para texto e íconos sobre fondos claros. */
  tint: Paleta.primary[600],
  primarySoft: Paleta.primary[50],
  primaryBorder: Paleta.primary[200],
  onPrimary: '#ffffff',
  hero: Paleta.primary[600],
  heroDeep: Paleta.primary[700],

  success: '#059669',
  successSoft: '#ecfdf5',
  successBorder: '#a7f3d0',
  warning: '#b45309',
  warningSoft: '#fffbeb',
  warningBorder: '#fde68a',
  orange: '#c2410c',
  danger: '#dc2626',
  dangerSoft: '#fef2f2',
  dangerBorder: '#fecaca',
  info: '#2563eb',
  infoSoft: '#eff6ff',
  infoBorder: '#bfdbfe',
  neutral: Paleta.slate[600],
  neutralSoft: Paleta.slate[100],
  neutralBorder: Paleta.slate[200],

  overlay: 'rgba(15, 23, 42, 0.55)',
  shadow: '#0f172a',
};

export type Tema = Record<keyof typeof light, string>;

const dark: Tema = {
  background: Paleta.slate[950],
  surface: Paleta.slate[900],
  surfaceAlt: Paleta.slate[800],
  border: Paleta.slate[800],
  borderStrong: Paleta.slate[700],

  text: Paleta.slate[100],
  textSecondary: Paleta.slate[300],
  textMuted: Paleta.slate[500],

  primary: Paleta.primary[500],
  primaryPressed: Paleta.primary[600],
  tint: Paleta.primary[400],
  primarySoft: 'rgba(0, 148, 134, 0.18)',
  primaryBorder: 'rgba(51, 191, 183, 0.35)',
  onPrimary: '#ffffff',
  hero: Paleta.primary[800],
  heroDeep: Paleta.primary[900],

  success: '#34d399',
  successSoft: 'rgba(16, 185, 129, 0.16)',
  successBorder: 'rgba(52, 211, 153, 0.35)',
  warning: '#fbbf24',
  orange: '#fb923c',
  warningSoft: 'rgba(245, 158, 11, 0.16)',
  warningBorder: 'rgba(251, 191, 36, 0.35)',
  danger: '#f87171',
  dangerSoft: 'rgba(239, 68, 68, 0.16)',
  dangerBorder: 'rgba(248, 113, 113, 0.35)',
  info: '#60a5fa',
  infoSoft: 'rgba(59, 130, 246, 0.16)',
  infoBorder: 'rgba(96, 165, 250, 0.35)',
  neutral: Paleta.slate[300],
  neutralSoft: Paleta.slate[800],
  neutralBorder: Paleta.slate[700],

  overlay: 'rgba(2, 6, 23, 0.7)',
  shadow: '#000000',
};

export const Colors: Record<'light' | 'dark', Tema> = { light, dark };

/** Colores de la consola de Monitoreo MP y de sus series en la web. */
export const ColoresSalaMp = {
  light: { fondo: '#eef2f7', panel: '#ffffff', acento: '#0284c7', normal: '#15803d', alerta: '#be123c' },
  dark: { fondo: '#070d18', panel: '#0e1726', acento: '#38bdf8', normal: '#22c55e', alerta: '#fb4d61' },
} as const;

export const ColoresParticulasMp = {
  pm1: '#94a3b8', pm25: '#63b3ed', pm4: '#68d391', pm10: '#3b82f6', tsp_average: '#ef4444',
} as const;

export type Tono = 'primary' | 'success' | 'warning' | 'danger' | 'info' | 'neutral';

/** Color de texto, fondo suave y borde de un tono semántico. */
export function coloresDeTono(tema: Tema, tono: Tono) {
  switch (tono) {
    case 'primary':
      return { texto: tema.tint, fondo: tema.primarySoft, borde: tema.primaryBorder };
    case 'success':
      return { texto: tema.success, fondo: tema.successSoft, borde: tema.successBorder };
    case 'warning':
      return { texto: tema.warning, fondo: tema.warningSoft, borde: tema.warningBorder };
    case 'danger':
      return { texto: tema.danger, fondo: tema.dangerSoft, borde: tema.dangerBorder };
    case 'info':
      return { texto: tema.info, fondo: tema.infoSoft, borde: tema.infoBorder };
    default:
      return { texto: tema.neutral, fondo: tema.neutralSoft, borde: tema.neutralBorder };
  }
}

/** La web usa Inter; acá se carga por peso porque Android no sintetiza los pesos de una fuente propia. */
export const Fuentes = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
} as const;

export const Espacio = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const Radio = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  pill: 999,
} as const;

/** Alto mínimo de cualquier control táctil (guías de iOS y Android). */
export const TactilMinimo = 48;

export function sombra(tema: Tema, nivel: 1 | 2 = 1) {
  return {
    shadowColor: tema.shadow,
    shadowOffset: { width: 0, height: nivel === 1 ? 1 : 6 },
    shadowOpacity: nivel === 1 ? 0.06 : 0.12,
    shadowRadius: nivel === 1 ? 4 : 16,
    elevation: nivel === 1 ? 1 : 6,
  };
}
