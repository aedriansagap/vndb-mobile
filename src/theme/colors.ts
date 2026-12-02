export const colors = {
  // Core Surfaces (Deep Obsidian Layers)
  background: '#09090F',
  surface: '#13131E',
  surfaceElevated: '#1C1C2B',
  surfaceLight: '#27273A',
  overlay: 'rgba(9, 9, 15, 0.78)',
  overlayStrong: 'rgba(9, 9, 15, 0.92)',

  // Brand & Accents
  primary: '#FF2E93',
  primaryMuted: 'rgba(255, 46, 147, 0.16)',
  primaryBorder: 'rgba(255, 46, 147, 0.42)',

  secondary: '#00E5FF',
  secondaryMuted: 'rgba(0, 229, 255, 0.14)',
  secondaryBorder: 'rgba(0, 229, 255, 0.35)',

  accent: '#8B5CF6',
  accentMuted: 'rgba(139, 92, 246, 0.16)',
  accentBorder: 'rgba(139, 92, 246, 0.38)',

  gold: '#FFB800',
  goldMuted: 'rgba(255, 184, 0, 0.16)',

  // Typography
  text: '#F8F8FC',
  textSecondary: '#C8C8DA',
  textMuted: '#8B8BA3',
  textSubtle: '#5E5E76',

  // Hairlines & Borders
  border: 'rgba(255, 255, 255, 0.08)',
  borderStrong: 'rgba(255, 255, 255, 0.16)',

  // Semantic Status
  success: '#10B981',
  successMuted: 'rgba(16, 185, 129, 0.16)',
  error: '#EF4444',
  errorMuted: 'rgba(239, 68, 68, 0.16)',
  warning: '#F59E0B',
  warningMuted: 'rgba(245, 158, 11, 0.16)',
  info: '#38BDF8',
  infoMuted: 'rgba(56, 189, 248, 0.16)',
} as const;

export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

export const borderRadius = {
  xs: 4,
  sm: 6,
  md: 10,
  lg: 16,
  xl: 22,
  round: 9999,
} as const;

export const typography = {
  hero: {
    fontSize: 28,
    fontWeight: '800' as const,
    letterSpacing: -0.5,
  },
  h1: {
    fontSize: 24,
    fontWeight: '800' as const,
    letterSpacing: -0.3,
  },
  h2: {
    fontSize: 18,
    fontWeight: '700' as const,
    letterSpacing: -0.2,
  },
  h3: {
    fontSize: 15,
    fontWeight: '700' as const,
  },
  body: {
    fontSize: 14,
    lineHeight: 22,
  },
  caption: {
    fontSize: 12,
    fontWeight: '500' as const,
  },
  micro: {
    fontSize: 11,
    fontWeight: '600' as const,
    letterSpacing: 0.3,
  },
};
