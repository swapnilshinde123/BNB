// Gomzo glass look, taken value for value from the app design canvas.
export const colors = {
  ink: '#1d211f',
  ink2: '#5b615d',
  ink3: '#7d837f',
  muted: '#8b908c',
  green: '#244c3d',
  greenTint: '#e8f0eb',
  greenInk: '#1f3b2f',
  amber: '#f5c75e',
  amberInk: '#3a2a05',
  orange: '#d9822b',
  star: '#d9a12b',
  white: '#ffffff',
  line: 'rgba(29,33,31,0.12)',
  line2: 'rgba(29,33,31,0.08)',
  fill: 'rgba(29,33,31,0.06)',
  fill2: 'rgba(29,33,31,0.05)',
  sheet: '#faf9f6',
  dangerBg: '#fbe9e4',
  dangerInk: '#8a2f17',
  map: '#e7ebe4',
  // GOMZO brand colours: coral for loved and celebrated moments, deep green for brand marks.
  brand: '#DD643F',
  brandDeep: '#263F33',
};

export const font = {
  400: 'PlusJakartaSans_400Regular',
  500: 'PlusJakartaSans_500Medium',
  600: 'PlusJakartaSans_600SemiBold',
  700: 'PlusJakartaSans_700Bold',
  800: 'PlusJakartaSans_800ExtraBold',
} as const;
export type Weight = keyof typeof font;

// Frosted card and solid card, as in the design.
export const glass = {
  backgroundColor: 'rgba(255,255,255,0.62)',
  borderWidth: 1,
  borderColor: 'rgba(255,255,255,0.85)',
  boxShadow: '0px 12px 34px rgba(60,80,90,0.10)',
} as const;

export const solid = {
  backgroundColor: 'rgba(255,255,255,0.92)',
  borderWidth: 1,
  borderColor: 'rgba(255,255,255,0.95)',
  boxShadow: '0px 8px 24px rgba(60,80,90,0.08)',
} as const;
