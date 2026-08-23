import { useColorScheme } from 'react-native';

export function useTheme() {
  const scheme = useColorScheme();
  const dark = scheme === 'dark';

  return {
    dark,
    colors: {
      background:    dark ? '#0d0d0d' : '#ffffff',
      surface:       dark ? '#1c1c1e' : '#f2f2f7',
      border:        dark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.08)',
      text:          dark ? '#ffffff' : '#111111',
      textSecondary: dark ? 'rgba(255,255,255,0.55)' : 'rgba(0,0,0,0.45)',
      teal:          '#3a9e8f',
      tealMuted:     dark ? 'rgba(58,158,143,0.2)' : 'rgba(58,158,143,0.12)',
    },
  };
}
