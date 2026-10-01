/**
 * Archivos guardados en el teléfono: documentos de vehículos y comprobantes de checklist.
 * Lo que se comprueba es que no se descargue dos veces lo mismo, y que sí se vuelva a
 * descargar cuando el archivo dejó de servir o quedó desactualizado.
 */
import { archivos, descargas, File, NO_PDF, PDF, reiniciar, servidor } from './archivos-simulados';

jest.mock('expo-file-system', () => require('./archivos-simulados'));
jest.mock('expo-intent-launcher', () => ({ startActivityAsync: jest.fn(async () => ({})) }));
jest.mock('expo-sharing', () => ({ isAvailableAsync: jest.fn(async () => true), shareAsync: jest.fn(async () => {}) }));
jest.mock('@/lib/api', () => ({
  ...jest.requireActual('@/lib/api'),
  cabecerasAuth: () => ({ Authorization: 'Bearer prueba' }),
}));
jest.mock('@/lib/config', () => ({ urlApi: (ruta: string) => `https://servidor.cl/api/app/v1${ruta}` }));

import { ApiError } from '@/lib/api';
import { borrarDescargados, checklistDescargado, espacioDescargado, estaDescargado, obtenerDocumento, obtenerPdfChecklist } from '@/lib/documentos';
import type { DocumentoVehiculo } from '@/types';

const documento = (actualizado: string | null): DocumentoVehiculo => ({
  id: 7,
  tipo_documento_id: 100,
  nombre: 'Permiso de circulación',
  fecha_inicial: null,
  fecha_termino: null,
  dias_alerta: 30,
  estado: 'activo',
  tiene_archivo: true,
  actualizado_en: actualizado,
});

const checklist = (actualizado: string | null) => ({ id: 42, actualizado_en: actualizado });

beforeEach(reiniciar);

describe('comprobante de checklist', () => {
  test('la primera vez se descarga y queda guardado', async () => {
    expect(checklistDescargado(checklist('2026-10-01T10:00:00Z'))).toBe(false);

    const archivo = await obtenerPdfChecklist(checklist('2026-10-01T10:00:00Z'));

    expect(descargas).toEqual(['https://servidor.cl/api/app/v1/checklists/42/pdf']);
    expect(archivo.exists).toBe(true);
    expect(checklistDescargado(checklist('2026-10-01T10:00:00Z'))).toBe(true);
  });

  test('si ya está guardado no se vuelve a descargar', async () => {
    await obtenerPdfChecklist(checklist('2026-10-01T10:00:00Z'));
    await obtenerPdfChecklist(checklist('2026-10-01T10:00:00Z'));
    await obtenerPdfChecklist(checklist('2026-10-01T10:00:00Z'));

    expect(descargas).toHaveLength(1);
  });

  test('si el registro cambió en el servidor se descarga la versión nueva y se borra la anterior', async () => {
    const antes = await obtenerPdfChecklist(checklist('2026-10-01T10:00:00Z'));

    // El supervisor firmó: cambia fecha_actualizacion.
    const despues = await obtenerPdfChecklist(checklist('2026-10-02T09:00:00Z'));

    expect(descargas).toHaveLength(2);
    expect(despues.uri).not.toBe(antes.uri);
    expect(antes.exists).toBe(false);
    expect(espacioDescargado().cantidad).toBe(1);
  });

  test('si el archivo se borró del teléfono se descarga de nuevo', async () => {
    const archivo = await obtenerPdfChecklist(checklist('2026-10-01T10:00:00Z'));

    // Equivale a que el sistema libere espacio o el usuario borre la carpeta.
    archivo.delete();
    expect(checklistDescargado(checklist('2026-10-01T10:00:00Z'))).toBe(false);

    await obtenerPdfChecklist(checklist('2026-10-01T10:00:00Z'));

    expect(descargas).toHaveLength(2);
  });

  test('si lo guardado quedó corrupto o a medias se descarga de nuevo', async () => {
    const archivo = await obtenerPdfChecklist(checklist('2026-10-01T10:00:00Z'));

    // Una descarga interrumpida deja un archivo que no es un PDF.
    archivos.set(archivo.uri, new Uint8Array([0x00, 0x01]));
    expect(checklistDescargado(checklist('2026-10-01T10:00:00Z'))).toBe(false);

    const nuevo = await obtenerPdfChecklist(checklist('2026-10-01T10:00:00Z'));

    expect(descargas).toHaveLength(2);
    expect([...(nuevo.open().readBytes(4) as Uint8Array)]).toEqual([...PDF.slice(0, 4)]);
  });

  test('si el servidor responde con un error, no queda un archivo inservible', async () => {
    servidor.respuesta = NO_PDF;

    await expect(obtenerPdfChecklist(checklist(null))).rejects.toBeInstanceOf(ApiError);
    expect(espacioDescargado().cantidad).toBe(0);
  });

  test('sin conexión avisa y no deja basura', async () => {
    servidor.respuesta = null;

    await expect(obtenerPdfChecklist(checklist(null))).rejects.toMatchObject({ status: 0 });
    expect(espacioDescargado().cantidad).toBe(0);
  });
});

describe('documentos del vehículo', () => {
  test('se guardan una vez y se reutilizan', async () => {
    expect(estaDescargado(documento('2026-09-01T10:00:00Z'))).toBe(false);

    await obtenerDocumento(4, documento('2026-09-01T10:00:00Z'));
    await obtenerDocumento(4, documento('2026-09-01T10:00:00Z'));

    expect(descargas).toEqual(['https://servidor.cl/api/app/v1/vehiculos/4/documentos/7/archivo']);
    expect(estaDescargado(documento('2026-09-01T10:00:00Z'))).toBe(true);
  });

  test('un documento renovado reemplaza al anterior', async () => {
    await obtenerDocumento(4, documento('2026-09-01T10:00:00Z'));
    await obtenerDocumento(4, documento('2026-12-01T10:00:00Z'));

    expect(descargas).toHaveLength(2);
    expect(espacioDescargado().cantidad).toBe(1);
    expect(estaDescargado(documento('2026-09-01T10:00:00Z'))).toBe(false);
  });

  test('un documento sin archivo cargado no se intenta descargar', async () => {
    await expect(obtenerDocumento(4, { ...documento(null), tiene_archivo: false })).rejects.toMatchObject({ status: 404 });
    expect(descargas).toHaveLength(0);
  });
});

describe('espacio ocupado', () => {
  test('cuenta documentos y comprobantes juntos, y se liberan todos', async () => {
    await obtenerDocumento(4, documento('2026-09-01T10:00:00Z'));
    await obtenerPdfChecklist(checklist('2026-10-01T10:00:00Z'));

    expect(espacioDescargado()).toEqual({ cantidad: 2, bytes: PDF.length * 2 });

    borrarDescargados();

    expect(espacioDescargado().cantidad).toBe(0);
    expect(checklistDescargado(checklist('2026-10-01T10:00:00Z'))).toBe(false);
  });
});

describe('el archivo vive en la carpeta de documentos, no en la caché', () => {
  test('para que el sistema no lo borre al liberar espacio', async () => {
    const archivo = await obtenerPdfChecklist(checklist(null));

    expect(archivo.uri.startsWith('/doc/')).toBe(true);
    expect(new File(archivo.uri).exists).toBe(true);
  });
});
