/**
 * Cola de envío sin conexión. Corre sobre una base SQLite real (ver preparar.ts) con el
 * servidor simulado, para comprobar que un checklist nunca se pierde ni se duplica.
 */
import { api, ApiError } from '@/lib/api';
import { borrarCarpeta, existeArchivo } from '@/lib/archivos';
import { almacenCola, descartar, encolar, prepararCola, recargarCola, reintentar, sincronizar } from '@/lib/cola';
import { obtenerDb } from '@/lib/db';
import { almacenSesion } from '@/lib/sesion';
import type { Usuario } from '@/types';

import { carga, resumen } from './datos';

jest.mock('@/lib/api', () => ({
  ...jest.requireActual('@/lib/api'),
  api: jest.fn(),
  obtenerToken: () => 'token-de-prueba',
}));

jest.mock('@/lib/archivos', () => ({
  existeArchivo: jest.fn(() => true),
  borrarCarpeta: jest.fn(),
}));

jest.mock('@/lib/sesion', () => {
  const { crearAlmacen } = jest.requireActual('@/lib/almacen');

  return { almacenSesion: crearAlmacen({ usuario: null }) };
});

const apiSimulada = api as jest.MockedFunction<typeof api>;

const usuario = (id: number): Usuario => ({ id, nombre: `Usuario ${id}`, email: `u${id}@worldms.cl`, foto_url: null, roles: [] });

const aceptado = (id: number) => ({
  checklist: { id },
  url_firma_supervisor: `https://controlworldms.cl/registro-checklist/${id}/firma-movil/supervisor?token=abc`,
  ya_existia: false,
});

const guardar = (uuid: string, realizadoEn?: string) =>
  encolar({ carga: carga(uuid, realizadoEn), resumen, patente: 'ABCD12', vehiculoDesc: 'Toyota Hilux', plantilla: 'Inspección pre-uso' });

const estadoDe = (uuid: string) => almacenCola.get().items.find((i) => i.uuid === uuid);

beforeEach(async () => {
  const db = await obtenerDb();

  await db.runAsync('DELETE FROM checklists_pendientes');
  almacenSesion.set({ usuario: usuario(1) });
  apiSimulada.mockReset();
  (existeArchivo as jest.Mock).mockReturnValue(true);
  (borrarCarpeta as jest.Mock).mockClear();
  await recargarCola();
});

test('un checklist terminado queda guardado como pendiente', async () => {
  await guardar('a');

  expect(estadoDe('a')).toMatchObject({ estado: 'pendiente', patente: 'ABCD12', intentos: 0, registro_id: null });
  expect(estadoDe('a')?.carga.detalles).toHaveLength(1);
  expect(estadoDe('a')?.resumen.porcentaje).toBe(50);
});

test('con conexión se envía, guarda el registro del servidor y libera las fotos', async () => {
  apiSimulada.mockResolvedValueOnce(aceptado(501));
  await guardar('a');

  await sincronizar();

  expect(apiSimulada).toHaveBeenCalledWith('/checklists', expect.objectContaining({ metodo: 'POST' }));
  expect(estadoDe('a')).toMatchObject({
    estado: 'enviado',
    registro_id: 501,
    url_firma_supervisor: expect.stringContaining('/firma-movil/supervisor'),
    ultimo_error: null,
  });
  expect(borrarCarpeta).toHaveBeenCalledWith('a');
});

test('sin conexión sigue pendiente, conserva las fotos y no intenta los demás', async () => {
  apiSimulada.mockRejectedValue(new ApiError('No se pudo conectar con el servidor.', 0));
  await guardar('a', '2026-10-01T08:00:00.000Z');
  await guardar('b', '2026-10-01T09:00:00.000Z');

  await sincronizar();

  expect(apiSimulada).toHaveBeenCalledTimes(1);
  expect(estadoDe('a')).toMatchObject({ estado: 'pendiente', intentos: 1, ultimo_error: 'No se pudo conectar con el servidor.' });
  expect(estadoDe('b')).toMatchObject({ estado: 'pendiente', intentos: 0 });
  expect(borrarCarpeta).not.toHaveBeenCalled();
});

test('al volver la conexión se envían en el orden en que se hicieron', async () => {
  apiSimulada.mockRejectedValueOnce(new ApiError('Sin conexión', 0));
  await guardar('b', '2026-10-01T09:00:00.000Z');
  await guardar('a', '2026-10-01T08:00:00.000Z');
  await sincronizar();

  const enviados: string[] = [];

  apiSimulada.mockImplementation(async (_ruta, opciones) => {
    // En las pruebas FormData es el de Node; el identificador viaja como campo de texto.
    enviados.push(String((opciones?.cuerpo as FormData).get('client_uuid')));

    return aceptado(enviados.length) as never;
  });
  await sincronizar();

  expect(enviados).toEqual(['a', 'b']);
  expect(almacenCola.get().items.every((i) => i.estado === 'enviado')).toBe(true);
});

test('un rechazo del servidor (validación) no se reintenta solo y avisa el motivo', async () => {
  apiSimulada.mockRejectedValueOnce(new ApiError('La plantilla no corresponde al tipo de este vehículo.', 422));
  await guardar('a');

  await sincronizar();
  await sincronizar();

  expect(apiSimulada).toHaveBeenCalledTimes(1);
  expect(estadoDe('a')).toMatchObject({ estado: 'error', ultimo_error: 'La plantilla no corresponde al tipo de este vehículo.' });
  expect(borrarCarpeta).not.toHaveBeenCalled();
});

test('reintentar manda de nuevo un checklist que había quedado con error', async () => {
  apiSimulada.mockRejectedValueOnce(new ApiError('Rechazado', 422)).mockResolvedValueOnce(aceptado(77));
  await guardar('a');
  await sincronizar();

  await reintentar('a');

  expect(estadoDe('a')).toMatchObject({ estado: 'enviado', registro_id: 77 });
});

test('un fallo pasajero del servidor (503) deja el checklist en la cola y sigue con el resto', async () => {
  apiSimulada.mockRejectedValueOnce(new ApiError('No se pudo guardar el archivo.', 503)).mockResolvedValueOnce(aceptado(9));
  await guardar('a', '2026-10-01T08:00:00.000Z');
  await guardar('b', '2026-10-01T09:00:00.000Z');

  await sincronizar();

  expect(estadoDe('a')).toMatchObject({ estado: 'pendiente', intentos: 1 });
  expect(estadoDe('b')).toMatchObject({ estado: 'enviado', registro_id: 9 });
});

test('si la sesión expiró (401) no se pierde nada y se detiene', async () => {
  apiSimulada.mockRejectedValue(new ApiError('Su sesión expiró.', 401));
  await guardar('a', '2026-10-01T08:00:00.000Z');
  await guardar('b', '2026-10-01T09:00:00.000Z');

  await sincronizar();

  expect(apiSimulada).toHaveBeenCalledTimes(1);
  expect(estadoDe('a')?.estado).toBe('pendiente');
  expect(estadoDe('b')?.estado).toBe('pendiente');
});

test('si faltan las fotos o la firma en el teléfono no se envía incompleto', async () => {
  (existeArchivo as jest.Mock).mockReturnValue(false);
  await guardar('a');

  await sincronizar();

  expect(apiSimulada).not.toHaveBeenCalled();
  expect(estadoDe('a')?.estado).toBe('error');
});

test('al abrir la app se retoman los envíos interrumpidos y se limpian los enviados antiguos', async () => {
  const db = await obtenerDb();
  const hace5Dias = new Date(Date.now() - 5 * 86400000).toISOString();

  await guardar('interrumpido');
  await guardar('viejo');
  await guardar('reciente');
  await db.runAsync("UPDATE checklists_pendientes SET estado = 'enviando' WHERE uuid = 'interrumpido'");
  await db.runAsync("UPDATE checklists_pendientes SET estado = 'enviado', enviado_en = ? WHERE uuid = 'viejo'", hace5Dias);
  await db.runAsync("UPDATE checklists_pendientes SET estado = 'enviado', enviado_en = ? WHERE uuid = 'reciente'", new Date().toISOString());

  await prepararCola();

  expect(estadoDe('interrumpido')?.estado).toBe('pendiente');
  expect(estadoDe('viejo')).toBeUndefined();
  expect(estadoDe('reciente')?.estado).toBe('enviado');
});

test('cada usuario ve y envía solo sus propios checklists', async () => {
  await guardar('de-usuario-1');

  almacenSesion.set({ usuario: usuario(2) });
  await recargarCola();
  apiSimulada.mockResolvedValue(aceptado(1));
  await sincronizar();

  expect(almacenCola.get().items).toHaveLength(0);
  expect(apiSimulada).not.toHaveBeenCalled();

  almacenSesion.set({ usuario: usuario(1) });
  await recargarCola();

  expect(estadoDe('de-usuario-1')?.estado).toBe('pendiente');
});

test('descartar elimina el checklist y sus archivos', async () => {
  await guardar('a');

  await descartar('a');

  expect(estadoDe('a')).toBeUndefined();
  expect(borrarCarpeta).toHaveBeenCalledWith('a');
});

test('dos sincronizaciones simultáneas no envían dos veces el mismo checklist', async () => {
  apiSimulada.mockResolvedValue(aceptado(5));
  await guardar('a');

  await Promise.all([sincronizar(), sincronizar()]);

  expect(apiSimulada).toHaveBeenCalledTimes(1);
});
