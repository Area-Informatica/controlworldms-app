import { fireEvent, renderRouter, screen, testRouter, waitFor } from 'expo-router/testing-library';
import { Text } from 'react-native';

import LayoutApp from '@/app/(app)/_layout';
import LayoutTabs from '@/app/(app)/(tabs)/_layout';
import InicioChecklist from '@/components/checklist/inicio';

jest.mock('@/lib/sesion', () => ({
  useSesion: () => ({ usuario: { id: 1, nombre: 'Usuario', modulos: ['checklist'] } }),
}));
jest.mock('@/lib/sincronizacion', () => ({ useSincronizacion: () => {} }));
jest.mock('@/lib/catalogo', () => ({
  useCatalogo: () => ({ catalogo: null }),
  refrescarCatalogo: jest.fn(),
}));
jest.mock('@/lib/cola', () => ({
  useCola: () => ({ items: [], porEnviar: [], conError: 0, sincronizando: false }),
  sincronizar: jest.fn(),
}));
jest.mock('@/lib/historial', () => ({
  useHistorial: () => ({ registros: [], totales: null, cargando: false, refrescando: false, error: null }),
  useRefrescarAlVolver: () => {},
}));
jest.mock('@/lib/red', () => ({ useEnLinea: () => false }));
jest.mock('@/components/filas', () => ({ FilaChecklist: () => null, FilaPendiente: () => null }));

const PantallaInicio = () => <Text>Inicio general</Text>;
const PantallaVehiculos = () => <Text>Contenido de vehículos</Text>;
const PantallaHistorial = () => <Text>Contenido de historial</Text>;
const PantallaPerfil = () => <Text>Perfil</Text>;

test.each([
  ['Vehículos', 'Contenido de vehículos', '/vehiculos'],
  ['Historial', 'Contenido de historial', '/historial'],
])('el acceso %s abre su pantalla y permite volver al checklist', async (boton, contenido, ruta) => {
  const app = await renderRouter({
    '(app)/_layout': LayoutApp,
    '(app)/(tabs)/_layout': LayoutTabs,
    '(app)/(tabs)/index': PantallaInicio,
    '(app)/(tabs)/checklists': InicioChecklist,
    '(app)/(tabs)/perfil': PantallaPerfil,
    '(app)/(tabs)/camaras': PantallaInicio,
    '(app)/vehiculos': PantallaVehiculos,
    '(app)/historial': PantallaHistorial,
    '(app)/escanear': PantallaInicio,
    '(app)/vehiculo/[id]': PantallaInicio,
    '(app)/checklist/nuevo/[vehiculoId]': PantallaInicio,
    '(app)/checklist/resultado/[uuid]': PantallaInicio,
    '(app)/checklist/[id]': PantallaInicio,
    '(app)/camara/[id]': PantallaInicio,
    '(app)/visor': PantallaInicio,
  }, { initialUrl: '/checklists' });

  await fireEvent.press(screen.getByRole('button', { name: boton }));
  await waitFor(() => expect(screen.getByText(contenido)).toBeTruthy());
  expect(app.getPathname()).toBe(ruta);

  await testRouter.back('/checklists');
});
