import Storage from 'expo-sqlite/kv-store';
import { useColorScheme } from 'react-native';

import { Colors, type Tema } from '@/constants/theme';
import { crearAlmacen, useAlmacen } from '@/lib/almacen';

export type PreferenciaTema = 'auto' | 'light' | 'dark';

const CLAVE_TEMA = 'tema_aplicacion';

function leerPreferencia(): PreferenciaTema | null {
  try {
    const guardada = Storage.getItemSync(CLAVE_TEMA);
    return guardada === 'auto' || guardada === 'light' || guardada === 'dark' ? guardada : null;
  } catch {
    return null;
  }
}

const almacenTema = crearAlmacen<PreferenciaTema | null>(leerPreferencia());

export function usePreferenciaTema(): PreferenciaTema {
  return useAlmacen(almacenTema) ?? 'auto';
}

/** Una elección explícita de Sistema también cuenta como una preferencia guardada. */
export function useAparienciaPendiente(): boolean {
  return useAlmacen(almacenTema) === null;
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
