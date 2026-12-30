import { olvidarCatalogo } from '@/lib/catalogo';
import { borrarCachePorPrefijo } from '@/lib/db';
import { borrarDescargados } from '@/lib/documentos';

/**
 * Borra del teléfono lo que se descargó con una sesión, al cerrarla o cuando el servidor
 * la rechaza (usuario desactivado, sesión cerrada desde administración, o vencida).
 *
 * Sin esto, el siguiente conductor que ingrese en el mismo teléfono vería los vehículos y
 * la documentación del anterior, y quien dejó la empresa conservaría los PDF.
 *
 * Se va: el catálogo de vehículos, el historial y los detalles de checklists guardados, y
 * todos los PDF descargados.
 *
 * Se queda, a propósito:
 * - Los checklists terminados que aún no se enviaron (tabla checklists_pendientes y sus
 *   fotos en la carpeta "pendientes"). Son trabajo hecho en terreno; están atados a su
 *   usuario y se envían cuando vuelva a ingresar.
 * - Los borradores a medio llenar, también guardados por usuario.
 */
export async function borrarDatosDeSesion(): Promise<void> {
  borrarDescargados();

  await Promise.all([
    olvidarCatalogo(),
    // Claves de src/lib/historial.ts: listado por usuario y detalle de cada checklist.
    borrarCachePorPrefijo('historial:').catch(() => {}),
    borrarCachePorPrefijo('checklist:').catch(() => {}),
    borrarCachePorPrefijo('permisos:').catch(() => {}),
  ]);
}
