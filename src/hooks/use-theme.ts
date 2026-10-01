import { useColorScheme } from 'react-native';

import { Colors, type Tema } from '@/constants/theme';

export function useEsquema(): 'light' | 'dark' {
  return useColorScheme() === 'dark' ? 'dark' : 'light';
}

export function useTheme(): Tema {
  return Colors[useEsquema()];
}
