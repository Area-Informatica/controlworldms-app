import { act, fireEvent, render, screen } from '@testing-library/react-native';
import Storage from 'expo-sqlite/kv-store';
import type { ReactNode } from 'react';
import { Appearance } from 'react-native';

import Raiz from '@/app/_layout';
import { guardarPreferenciaTema } from '@/hooks/use-theme';

let mockFuentesListas = false;
let mockSesionCargando = true;

jest.mock('expo-font', () => ({
  ...jest.requireActual('expo-font'),
  useFonts: () => [mockFuentesListas, null],
}));

jest.mock('expo-splash-screen', () => ({ preventAutoHideAsync: jest.fn(), hideAsync: jest.fn() }));
jest.mock('expo-status-bar', () => ({ StatusBar: () => null }));
jest.mock('react-native-gesture-handler', () => ({ GestureHandlerRootView: ({ children }: { children: ReactNode }) => children }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('@/lib/sesion', () => ({
  ProveedorSesion: ({ children }: { children: ReactNode }) => children,
  useSesion: () => ({ usuario: null, cargando: mockSesionCargando }),
}));
jest.mock('expo-router', () => {
  const Stack = ({ children }: { children: ReactNode }) => children;
  Stack.Screen = () => null;
  Stack.Protected = ({ guard, children }: { guard: boolean; children: ReactNode }) => guard ? children : null;
  return {
    Stack,
    DarkTheme: { colors: {} },
    DefaultTheme: { colors: {} },
    ThemeProvider: ({ children }: { children: ReactNode }) => children,
  };
});

test('la raíz ofrece la apariencia una sola vez, guarda la elección y permite cambiarla después', async () => {
  const aplicarTema = jest.spyOn(Appearance, 'setColorScheme').mockImplementation(() => {});
  try {
    expect(Storage.getItemSync('tema_aplicacion')).toBeNull();
    const vista = await render(<Raiz />);
    expect(screen.queryByText('Elija la apariencia')).toBeNull();

    mockFuentesListas = true;
    mockSesionCargando = false;
    await vista.rerender(<Raiz />);
    expect(screen.getByRole('header', { name: 'Elija la apariencia' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Sistema', selected: true })).toBeTruthy();
    expect(screen.getByText(/Perfil → Aplicación → Apariencia/)).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Claro' }));
    expect(screen.getByRole('button', { name: 'Claro', selected: true })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Oscuro' }));
    expect(screen.getByRole('button', { name: 'Oscuro', selected: true })).toBeTruthy();
    expect(Storage.getItemSync('tema_aplicacion')).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: 'Continuar' }));
    expect(Storage.getItemSync('tema_aplicacion')).toBe('dark');
    expect(aplicarTema).toHaveBeenLastCalledWith('dark');
    expect(screen.queryByText('Elija la apariencia')).toBeNull();

    await vista.unmount();
    await render(<Raiz />);
    expect(screen.queryByText('Elija la apariencia')).toBeNull();
    await act(() => guardarPreferenciaTema('auto'));
    expect(Storage.getItemSync('tema_aplicacion')).toBe('auto');
    expect(aplicarTema).toHaveBeenLastCalledWith('auto');
    expect(screen.queryByText('Elija la apariencia')).toBeNull();
  } finally {
    aplicarTema.mockRestore();
  }
});
