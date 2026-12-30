import { fireEvent, renderRouter, screen, testRouter, waitFor } from 'expo-router/testing-library';
import { Text } from 'react-native';

import LayoutApp from '@/app/(app)/_layout';
import LayoutTabs from '@/app/(app)/(tabs)/_layout';
import Inicio from '@/app/(app)/(tabs)/index';

let mockModulos: ('checklist' | 'camaras' | 'monitoreo_mp' | 'permisos')[] = ['checklist', 'monitoreo_mp'];
jest.mock('@/lib/sesion', () => ({ useSesion: () => ({ usuario: { id: 1, nombre: 'Usuario', modulos: mockModulos } }) }));
jest.mock('@/lib/sincronizacion', () => ({ useSincronizacion: () => {} }));
jest.mock('@/lib/cola', () => ({ useCola: () => ({ porEnviar: [] }) }));
jest.mock('@/lib/red', () => ({ useEnLinea: () => true }));

const Vacia = () => <Text>Contenido de prueba</Text>;
const Monitoreo = () => <Text>Contenido de Monitoreo MP</Text>;
const Permisos = () => <Text>Contenido de Permisos</Text>;
const rutas = {
  '(app)/_layout': LayoutApp,
  '(app)/(tabs)/_layout': LayoutTabs,
  '(app)/(tabs)/index': Inicio,
  '(app)/(tabs)/checklists': Vacia,
  '(app)/(tabs)/camaras': Vacia,
  '(app)/(tabs)/perfil': Vacia,
  '(app)/monitoreo-mp/index': Monitoreo,
  '(app)/monitoreo-mp/[id]': Vacia,
  '(app)/monitoreo-mp/configuracion': Vacia,
  '(app)/permisos/index': Permisos,
  '(app)/permisos/nuevo': Vacia,
  '(app)/permisos/[id]': Vacia,
  '(app)/vehiculos': Vacia,
  '(app)/historial': Vacia,
  '(app)/escanear': Vacia,
  '(app)/vehiculo/[id]': Vacia,
  '(app)/checklist/nuevo/[vehiculoId]': Vacia,
  '(app)/checklist/resultado/[uuid]': Vacia,
  '(app)/checklist/[id]': Vacia,
  '(app)/camara/[id]': Vacia,
  '(app)/visor': Vacia,
};

test('Monitoreo MP se abre desde Inicio y no ocupa una pestaña inferior', async () => {
  mockModulos = ['checklist', 'monitoreo_mp'];
  const app = await renderRouter(rutas, { initialUrl: '/' });
  expect(screen.queryByLabelText(/Monitoreo MP, tab/)).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Abrir Monitoreo MP' }));
  await waitFor(() => expect(screen.getByText('Contenido de Monitoreo MP')).toBeTruthy());
  expect(app.getPathname()).toBe('/monitoreo-mp');
  await testRouter.back('/');
});

test('Inicio no ofrece Monitoreo MP a usuarios sin el permiso', async () => {
  mockModulos = ['checklist'];
  await renderRouter(rutas, { initialUrl: '/' });
  expect(screen.queryByRole('button', { name: 'Abrir Monitoreo MP' })).toBeNull();
});

test('Permisos se abre desde Inicio solo para usuarios autorizados', async () => {
  mockModulos = ['checklist', 'permisos'];
  const app = await renderRouter(rutas, { initialUrl: '/' });
  await fireEvent.press(screen.getByRole('button', { name: 'Abrir Permisos' }));
  await waitFor(() => expect(screen.getByText('Contenido de Permisos')).toBeTruthy());
  expect(app.getPathname()).toBe('/permisos');
  await testRouter.back('/');

  mockModulos = ['checklist'];
  await renderRouter(rutas, { initialUrl: '/' });
  expect(screen.queryByRole('button', { name: 'Abrir Permisos' })).toBeNull();
});
