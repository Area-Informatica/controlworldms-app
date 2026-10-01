import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

/**
 * Archivos de los checklists que todavía no llegan al servidor (fotos y firma).
 *
 * Van en la carpeta de documentos de la app —no en la de caché, que el sistema puede
 * vaciar cuando falta espacio— porque un checklist hecho sin conexión puede pasar días
 * en el teléfono antes de enviarse.
 */
const RAIZ = 'pendientes';

/** Lado mayor de las fotos al guardarlas. Suficiente para evidencia y liviano para subir con mala señal. */
const LADO_MAXIMO = 1280;
const CALIDAD = 0.6;

function carpeta(uuid: string): Directory {
  const dir = new Directory(Paths.document, RAIZ, uuid);

  dir.create({ intermediates: true, idempotent: true });

  return dir;
}

/**
 * Reduce la foto y la deja en la carpeta del checklist. Devuelve la URI definitiva.
 */
export async function guardarFoto(
  origen: { uri: string; width?: number; height?: number },
  uuid: string,
  nombre: string
): Promise<string> {
  const contexto = ImageManipulator.manipulate(origen.uri);
  const ancho = origen.width ?? 0;
  const alto = origen.height ?? 0;

  if (Math.max(ancho, alto) > LADO_MAXIMO) {
    contexto.resize(ancho >= alto ? { width: LADO_MAXIMO } : { height: LADO_MAXIMO });
  }

  const imagen = await contexto.renderAsync();
  const reducida = await imagen.saveAsync({ compress: CALIDAD, format: SaveFormat.JPEG });

  return moverA(reducida.uri, uuid, `${nombre}.jpg`);
}

export function guardarFirma(uriTemporal: string, uuid: string): string {
  return moverA(uriTemporal, uuid, 'firma.png');
}

function moverA(uri: string, uuid: string, nombre: string): string {
  const destino = new File(carpeta(uuid), nombre);

  if (destino.exists) destino.delete();

  new File(uri).move(destino);

  return destino.uri;
}

export function borrarArchivo(uri: string | null | undefined): void {
  if (!uri) return;

  try {
    const archivo = new File(uri);

    if (archivo.exists) archivo.delete();
  } catch {
    // Si ya no está, no hay nada que limpiar.
  }
}

export function existeArchivo(uri: string): boolean {
  try {
    return new File(uri).exists;
  } catch {
    return false;
  }
}

/** Borra todas las fotos y la firma de un checklist (ya enviado o descartado). */
export function borrarCarpeta(uuid: string): void {
  try {
    const dir = new Directory(Paths.document, RAIZ, uuid);

    if (dir.exists) dir.delete();
  } catch {
    // Nada que limpiar.
  }
}
