import Storage from 'expo-sqlite/kv-store';
import { useColorScheme } from 'react-native';

import { Colors, type Tema } from '@/constants/theme';
import { crearAlmacen, useAlmacen } from '@/lib/almacen';

export type PreferenciaTema = 'auto' | 'light' | 'dark';

const CLAVE_TEMA = 'tema_aplicacion';

function leerPreferencia(): PreferenciaTema {
  try {
    const guardada = Storage.getItemSync(CLAVE_TEMA);
    return guardada === 'light' || guardada === 'dark' ? guardada : 'auto';
  } catch {
    return 'auto';
  }
}

const almacenTema = crearAlmacen<PreferenciaTema>(leerPreferencia());

export function usePreferenciaTema(): PreferenciaTema {
  return useAlmacen(almacenTema);
}

export function guardarPreferenciaTema(preferencia: PreferenciaTema) {
  Storage.setItemSync(CLAVE_TEMA, preferencia);
  almacenTema.set(preferencia);
}

export function useEsquema(): 'light' | 'dark' {
  const sistema = useColorScheme();
  const preferencia = usePreferenciaTema();
  return preferencia === 'auto' ? (sistema === 'dark' ? 'dark' : 'light') : preferencia;
}

export function useTheme(): Tema {
  return Colors[useEsquema()];
}
