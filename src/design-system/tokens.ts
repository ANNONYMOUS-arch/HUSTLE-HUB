export const designTokens = {
  colors: {
    primaryBlack: '#0D0F12',
    primaryBlackHover: '#232730',
    primaryNavy: '#0D0F12',
    primaryNavyHover: '#232730',
    accentYellow: '#FDE047',
    accentYellowHover: '#FACC15',
    accentYellowSoft: '#FEFCE8',
    emerald: '#10B981',
    emeraldHover: '#059669',
    emeraldSoft: '#ECFDF5',
    emeraldText: '#065F46',
    background: '#F8F8F6',
    white: '#FFFFFF',
    textMain: '#0D0F12',
    textSecondary: '#525866',
    border: '#E5E5E0',
    borderStrong: '#D4D4CC',
    warningBg: '#FFFBEB',
    warningText: '#92400E',
    dangerBg: '#FEF2F2',
    dangerText: '#991B1B',
  },
  typography: {
    headingFont: "'Manrope', sans-serif",
    bodyFont: "'Inter', sans-serif",
    monoFont: "'JetBrains Mono', monospace",
  },
  radii: {
    sm: '8px',
    md: '16px',
    lg: '20px',
  },
  shadows: {
    card: '0 2px 10px 0 rgba(13, 15, 18, 0.04)',
    elevated: '0 10px 30px -10px rgba(13, 15, 18, 0.08), 0 2px 6px -2px rgba(13, 15, 18, 0.04)',
  },
} as const;

export type DesignTokens = typeof designTokens;
