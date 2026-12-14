import { Directory, File, Paths } from 'expo-file-system';
import * as IntentLauncher from 'expo-intent-launcher';
import { router } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

import { ApiError, cabecerasAuth } from '@/lib/api';
import { urlApi } from '@/lib/config';
import type { ChecklistResumen, DocumentoVehiculo } from '@/types';

/**
 * Archivos PDF que la app guarda en el teléfono: documentos de los vehículos (permiso de
 * circulación, SOAP, revisión técnica…) y los comprobantes de checklist.
 *
 * Se guardan una sola vez: al volver a abrirlos no se descargan de nuevo, así el conductor
 * los tiene disponibles sin señal —por ejemplo, en una fiscalización en ruta—. Cada archivo
 * lleva su versión en el nombre, de modo que si el documento se renueva o el checklist se
 * firma o aprueba, el archivo guardado se reemplaza por el nuevo.
 */
const CARPETA_DOCUMENTOS = 'documentos';
const CARPETA_CHECKLISTS = 'checklists';
const CARPETA_TEMPORAL = 'temporal';

function carpeta(nombre: string): Directory {
  const dir = new Directory(Paths.document, nombre);

  dir.create({ intermediates: true, idempotent: true });

  return dir;
}

/** Marca de versión a partir de una fecha ISO; '0' cuando no hay. */
function version(fecha: string | null | undefined): string {
  return (fecha ?? '').replace(/\D/g, '') || '0';
}

/* ---------- documentos de vehículos ---------- */

function archivoDocumento(doc: DocumentoVehiculo): File {
  return new File(carpeta(CARPETA_DOCUMENTOS), `doc-${doc.id}-${version(doc.actualizado_en)}.pdf`);
}

export function estaDescargado(doc: DocumentoVehiculo): boolean {
  if (doc.id === null || !doc.tiene_archivo) return false;

  return esUtilizable(archivoDocumento(doc));
}

/** Devuelve el PDF del documento, descargándolo solo si hace falta. */
export async function obtenerDocumento(vehiculoId: number, doc: DocumentoVehiculo): Promise<File> {
  if (doc.id === null || !doc.tiene_archivo) {
    throw new ApiError('Este documento no tiene un archivo cargado.', 404);
  }

  return obtener(
    archivoDocumento(doc),
    urlApi(`/vehiculos/${vehiculoId}/documentos/${doc.id}/archivo`),
    CARPETA_DOCUMENTOS,
    `doc-${doc.id}-`
  );
}

/* ---------- comprobantes de checklist ---------- */

function archivoChecklist(registro: Pick<ChecklistResumen, 'id' | 'actualizado_en'>): File {
  return new File(carpeta(CARPETA_CHECKLISTS), `checklist-${registro.id}-${version(registro.actualizado_en)}.pdf`);
}

export function checklistDescargado(registro: Pick<ChecklistResumen, 'id' | 'actualizado_en'>): boolean {
  return esUtilizable(archivoChecklist(registro));
}

/**
 * PDF de un checklist. Si ya está guardado en su versión actual se entrega tal cual; si el
 * registro cambió en el servidor (lo firmaron, lo aprobaron) se descarga la versión nueva.
 */
export function obtenerPdfChecklist(registro: Pick<ChecklistResumen, 'id' | 'actualizado_en'>): Promise<File> {
  return obtener(
    archivoChecklist(registro),
    urlApi(`/checklists/${registro.id}/pdf`),
    CARPETA_CHECKLISTS,
    `checklist-${registro.id}-`
  );
}

/* ---------- descarga y validación ---------- */

/**
 * Entrega el archivo guardado si sigue sirviendo; si no está, quedó a medias o se corrompió,
 * lo descarga de nuevo. También borra las versiones anteriores del mismo documento.
 */
async function obtener(destino: File, url: string, dirNombre: string, prefijo: string): Promise<File> {
  if (destino.exists) {
    if (esUtilizable(destino)) return destino;

    // Quedó incompleto o dañado (se interrumpió una descarga, se llenó el disco): se repite.
    borrar(destino);
  }

  for (const entrada of carpeta(dirNombre).list()) {
    if (entrada instanceof File && entrada.name.startsWith(prefijo)) borrar(entrada);
  }

  return descargar(url, destino);
}

async function descargar(url: string, destino: File): Promise<File> {
  let archivo: File;

  try {
    archivo = await File.downloadFileAsync(url, destino, { headers: cabecerasAuth(), idempotent: true });
  } catch {
    borrar(destino);

    throw new ApiError('No se pudo descargar el archivo. Revise su conexión.', 0);
  }

  // Si el servidor respondió con un error (JSON o HTML), lo guardado no es un PDF.
  if (!esUtilizable(archivo)) {
    borrar(archivo);

    throw new ApiError('El archivo no está disponible en el servidor.', 404);
  }

  return archivo;
}

/** ¿El archivo existe y es un PDF legible? Un PDF siempre empieza con "%PDF". */
function esUtilizable(archivo: File): boolean {
  try {
    if (!archivo.exists || (archivo.size ?? 0) < 5) return false;

    const lector = archivo.open();
    const inicio = lector.readBytesSync(4);

    lector.close();

    return inicio[0] === 0x25 && inicio[1] === 0x50 && inicio[2] === 0x44 && inicio[3] === 0x46;
  } catch {
    return false;
  }
}

function borrar(archivo: File): void {
  try {
    if (archivo.exists) archivo.delete();
  } catch {
    // Ya no está o no se puede borrar: se sigue igual.
  }
}

/* ---------- apertura ---------- */

/**
 * Muestra un PDF. En iOS se abre dentro de la app (el visor del sistema lo renderiza);
 * en Android se entrega al visor de PDF instalado, que es lo habitual en esa plataforma.
 */
export async function abrirPdf(archivo: File, titulo: string): Promise<void> {
  if (Platform.OS === 'android') {
    try {
      await IntentLauncher.startActivityAsync('android.intent.action.VIEW', {
        data: archivo.contentUri,
        type: 'application/pdf',
        flags: 1, // FLAG_GRANT_READ_URI_PERMISSION
      });
    } catch {
      // Sin visor de PDF instalado: se ofrece compartirlo o abrirlo con otra app.
      await compartirPdf(archivo, titulo);
    }

    return;
  }

  router.push({ pathname: '/visor', params: { uri: archivo.uri, titulo } });
}

export async function compartirPdf(archivo: File, titulo: string): Promise<void> {
  if (!(await Sharing.isAvailableAsync())) {
    throw new ApiError('Este dispositivo no permite compartir archivos.', 0);
  }

  await Sharing.shareAsync(archivo.uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: titulo });
}

/* ---------- espacio ocupado ---------- */

export function espacioDescargado(): { cantidad: number; bytes: number } {
  let cantidad = 0;
  let bytes = 0;

  for (const nombre of [CARPETA_DOCUMENTOS, CARPETA_CHECKLISTS, CARPETA_TEMPORAL]) {
    try {
      const dir = new Directory(Paths.document, nombre);

      if (!dir.exists) continue;

      for (const entrada of dir.list()) {
        if (entrada instanceof File) {
          cantidad++;
          bytes += entrada.size ?? 0;
        }
      }
    } catch {
      // Carpeta inaccesible: no se cuenta.
    }
  }

  return { cantidad, bytes };
}

/** Libera el espacio. Lo descargado se vuelve a bajar cuando haya conexión. */
export function borrarDescargados(): void {
  for (const nombre of [CARPETA_DOCUMENTOS, CARPETA_CHECKLISTS, CARPETA_TEMPORAL]) {
    try {
      const dir = new Directory(Paths.document, nombre);

      if (dir.exists) dir.delete();
    } catch {
      // Nada que borrar.
    }
  }
}
