import { crearAlmacen, useAlmacen } from '@/lib/almacen';
import { api, ApiError, obtenerToken } from '@/lib/api';
import { borrarCarpeta, existeArchivo } from '@/lib/archivos';
import { obtenerDb } from '@/lib/db';
import { almacenSesion } from '@/lib/sesion';
import type { CargaChecklist, ChecklistPendiente, ChecklistResumen, EstadoEnvio, ResumenLocal } from '@/types';

/**
 * Cola de envío de checklists.
 *
 * Todo checklist terminado se guarda primero acá, en la base local, y después se envía.
 * Con señal sale de inmediato; sin señal queda "pendiente" y se envía solo cuando la
 * conexión vuelve o al abrir la app. Así nunca se pierde un checklist por mala señal.
 *
 * El servidor reconoce cada checklist por su client_uuid, por lo que reintentar un envío
 * que en realidad sí había llegado no lo duplica.
 */

/** Los enviados se conservan unos días para poder mostrar su resultado y el QR de firma. */
const DIAS_CONSERVAR_ENVIADOS = 3;
const ESPERA_ENVIO_MS = 120000;

type EstadoCola = {
  /** Checklists del usuario actual: por enviar, con error y enviados recientes. */
  items: ChecklistPendiente[];
  sincronizando: boolean;
};

export const almacenCola = crearAlmacen<EstadoCola>({ items: [], sincronizando: false });

type Fila = {
  uuid: string;
  usuario_id: number;
  vehiculo_id: number;
  patente: string;
  vehiculo_desc: string;
  plantilla: string;
  carga: string;
  resumen: string;
  estado: EstadoEnvio;
  intentos: number;
  ultimo_error: string | null;
  realizado_en: string;
  registro_id: number | null;
  url_firma_supervisor: string | null;
  enviado_en: string | null;
};

function aPendiente(fila: Fila): ChecklistPendiente {
  return {
    ...fila,
    carga: JSON.parse(fila.carga) as CargaChecklist,
    resumen: JSON.parse(fila.resumen) as ResumenLocal,
  };
}

function usuarioActual(): number | null {
  return almacenSesion.get().usuario?.id ?? null;
}

/** Relee la cola del usuario con sesión. */
export async function recargarCola(): Promise<void> {
  const usuarioId = usuarioActual();

  if (!usuarioId) {
    almacenCola.set((previo) => ({ ...previo, items: [] }));
    return;
  }

  const db = await obtenerDb();
  const filas = await db.getAllAsync<Fila>(
    'SELECT * FROM checklists_pendientes WHERE usuario_id = ? ORDER BY realizado_en DESC',
    usuarioId
  );

  almacenCola.set((previo) => ({ ...previo, items: filas.map(aPendiente) }));
}

/**
 * Se llama al abrir la app: recupera envíos que quedaron a medias (la app se cerró
 * mientras subía) y limpia los enviados antiguos.
 */
export async function prepararCola(): Promise<void> {
  const db = await obtenerDb();
  const limite = new Date(Date.now() - DIAS_CONSERVAR_ENVIADOS * 86400000).toISOString();

  await db.runAsync("UPDATE checklists_pendientes SET estado = 'pendiente' WHERE estado = 'enviando'");
  await db.runAsync("DELETE FROM checklists_pendientes WHERE estado = 'enviado' AND enviado_en < ?", limite);
  await recargarCola();
}

export async function encolar(datos: {
  carga: CargaChecklist;
  resumen: ResumenLocal;
  patente: string;
  vehiculoDesc: string;
  plantilla: string;
}): Promise<void> {
  const usuarioId = usuarioActual();

  if (!usuarioId) throw new Error('No hay una sesión activa.');

  const db = await obtenerDb();

  await db.runAsync(
    `INSERT INTO checklists_pendientes
       (uuid, usuario_id, vehiculo_id, patente, vehiculo_desc, plantilla, carga, resumen, estado, realizado_en)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pendiente', ?)`,
    datos.carga.client_uuid,
    usuarioId,
    datos.carga.vehiculo_id,
    datos.patente,
    datos.vehiculoDesc,
    datos.plantilla,
    JSON.stringify(datos.carga),
    JSON.stringify(datos.resumen),
    datos.carga.realizado_en
  );

  await recargarCola();
}

async function marcar(uuid: string, cambios: Partial<Omit<Fila, 'uuid' | 'carga' | 'resumen'>>): Promise<void> {
  const columnas = Object.keys(cambios);

  if (!columnas.length) return;

  const db = await obtenerDb();

  await db.runAsync(
    `UPDATE checklists_pendientes SET ${columnas.map((c) => `${c} = ?`).join(', ')} WHERE uuid = ?`,
    ...(Object.values(cambios) as (string | number | null)[]),
    uuid
  );
}

function armarFormulario(carga: CargaChecklist): FormData {
  const formulario = new FormData();

  formulario.append('client_uuid', carga.client_uuid);
  formulario.append('vehiculo_id', String(carga.vehiculo_id));
  formulario.append('checklist_base_id', String(carga.checklist_base_id));
  formulario.append('kilometraje', String(carga.kilometraje));
  formulario.append('realizado_en', carga.realizado_en);
  formulario.append('detalles', JSON.stringify(carga.detalles));
  formulario.append('incidentes', JSON.stringify(carga.incidentes.map(({ foto, ...resto }) => resto)));

  // En React Native un archivo se adjunta como { uri, name, type }.
  const adjuntar = (campo: string, uri: string, name: string, type: string) =>
    formulario.append(campo, { uri, name, type } as unknown as Blob);

  adjuntar('firma', carga.firma, 'firma.png', 'image/png');

  for (const foto of carga.fotos) {
    adjuntar(`fotos[${foto.item_id}]`, foto.uri, `item-${foto.item_id}.jpg`, 'image/jpeg');
  }

  carga.incidentes.forEach((incidente, indice) => {
    if (incidente.foto) adjuntar(`incidentes_fotos[${indice}]`, incidente.foto, `incidente-${indice}.jpg`, 'image/jpeg');
  });

  // El servidor compara esta cifra con lo que recibió: PHP puede descartar archivos sin avisar.
  formulario.append('archivos_esperados', String(1 + carga.fotos.length + carga.incidentes.filter((i) => i.foto).length));

  return formulario;
}

function faltanArchivos(carga: CargaChecklist): boolean {
  const uris = [carga.firma, ...carga.fotos.map((f) => f.uri), ...carga.incidentes.map((i) => i.foto).filter(Boolean)];

  return uris.some((uri) => !existeArchivo(uri as string));
}

type RespuestaEnvio = { checklist: ChecklistResumen; url_firma_supervisor: string | null; ya_existia: boolean };

/** Envía un checklist. Devuelve false si conviene dejar de intentar por ahora (sin señal o sin sesión). */
async function enviar(item: ChecklistPendiente): Promise<boolean> {
  if (faltanArchivos(item.carga)) {
    await marcar(item.uuid, {
      estado: 'error',
      ultimo_error: 'No se encontraron las fotos o la firma en el teléfono. Debe repetir el checklist.',
    });
    return true;
  }

  await marcar(item.uuid, { estado: 'enviando' });
  await recargarCola();

  try {
    const respuesta = await api<RespuestaEnvio>('/checklists', {
      metodo: 'POST',
      cuerpo: armarFormulario(item.carga),
      espera: ESPERA_ENVIO_MS,
    });

    await marcar(item.uuid, {
      estado: 'enviado',
      ultimo_error: null,
      registro_id: respuesta.checklist.id,
      url_firma_supervisor: respuesta.url_firma_supervisor,
      enviado_en: new Date().toISOString(),
    });
    borrarCarpeta(item.uuid);

    return true;
  } catch (error) {
    const fallo = error instanceof ApiError ? error : new ApiError('Error inesperado al enviar.', 0);

    if (fallo.status === 401 || fallo.reintentable) {
      // Problema pasajero: vuelve a la cola y se reintenta más tarde.
      await marcar(item.uuid, { estado: 'pendiente', intentos: item.intentos + 1, ultimo_error: fallo.message });

      return !(fallo.status === 401 || fallo.sinConexion);
    }

    // El servidor rechazó el contenido (validación): reintentar no lo arregla, requiere atención.
    await marcar(item.uuid, { estado: 'error', intentos: item.intentos + 1, ultimo_error: fallo.message });

    return true;
  }
}

let enCurso: Promise<void> | null = null;

/** Envía todo lo pendiente del usuario actual, de más antiguo a más nuevo. */
export function sincronizar(): Promise<void> {
  enCurso ??= (async () => {
    try {
      if (!usuarioActual() || !obtenerToken()) return;

      await recargarCola();

      const pendientes = almacenCola
        .get()
        .items.filter((i) => i.estado === 'pendiente')
        .sort((a, b) => a.realizado_en.localeCompare(b.realizado_en));

      if (!pendientes.length) return;

      almacenCola.set((previo) => ({ ...previo, sincronizando: true }));

      for (const item of pendientes) {
        const seguir = await enviar(item);

        if (!seguir) break;
      }
    } finally {
      almacenCola.set((previo) => ({ ...previo, sincronizando: false }));
      await recargarCola().catch(() => {});
      enCurso = null;
    }
  })();

  return enCurso;
}

/** Vuelve a poner en la cola un checklist que había quedado con error. */
export async function reintentar(uuid: string): Promise<void> {
  await marcar(uuid, { estado: 'pendiente', ultimo_error: null });
  await recargarCola();
  await sincronizar();
}

/** Descarta un checklist que no se envió, con sus fotos y firma. */
export async function descartar(uuid: string): Promise<void> {
  const db = await obtenerDb();

  await db.runAsync('DELETE FROM checklists_pendientes WHERE uuid = ?', uuid);
  borrarCarpeta(uuid);
  await recargarCola();
}

export function useCola() {
  const { items, sincronizando } = useAlmacen(almacenCola);
  const porEnviar = items.filter((i) => i.estado !== 'enviado');

  return {
    items,
    sincronizando,
    porEnviar,
    conError: porEnviar.filter((i) => i.estado === 'error').length,
  };
}

export function usePendiente(uuid: string): ChecklistPendiente | null {
  return useAlmacen(almacenCola).items.find((i) => i.uuid === uuid) ?? null;
}
