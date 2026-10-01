import { Alert } from 'react-native';

import { crearAlmacen, useAlmacen } from '@/lib/almacen';
import { ApiError } from '@/lib/api';
import { abrirPdf, checklistDescargado, obtenerPdfChecklist } from '@/lib/documentos';
import type { ChecklistResumen } from '@/types';

/**
 * Apertura de los comprobantes de checklist desde cualquier pantalla.
 *
 * Qué hay guardado se consulta al disco, no a una lista en memoria: si el archivo se borra
 * desde fuera de la app (limpieza de espacio del teléfono), la próxima vez simplemente se
 * vuelve a descargar. El contador `revision` solo sirve para que las pantallas vuelvan a
 * mirar el disco cuando algo cambió.
 */
const almacen = crearAlmacen<{ descargando: number | null; revision: number }>({ descargando: null, revision: 0 });

type Registro = Pick<ChecklistResumen, 'id' | 'actualizado_en'>;

export type EstadoPdf = 'ausente' | 'descargando' | 'guardado';

export function useEstadoPdf(registro: Registro): EstadoPdf {
  const { descargando } = useAlmacen(almacen);

  if (descargando === registro.id) return 'descargando';

  return checklistDescargado(registro) ? 'guardado' : 'ausente';
}

/**
 * Abre el comprobante del checklist: lo descarga solo si no está guardado en su versión
 * actual. Avisa al usuario si no se puede.
 */
export async function abrirChecklist(registro: Registro, titulo: string): Promise<void> {
  if (almacen.get().descargando !== null) return;

  const estaba = checklistDescargado(registro);

  // Solo se muestra "descargando" cuando de verdad hay que bajarlo.
  if (!estaba) almacen.set((previo) => ({ ...previo, descargando: registro.id }));

  try {
    await abrirPdf(await obtenerPdfChecklist(registro), titulo);
  } catch (error) {
    Alert.alert(
      'No se pudo abrir el PDF',
      error instanceof ApiError ? error.message : 'Ocurrió un problema al abrir el comprobante. Intente nuevamente.'
    );
  } finally {
    almacen.set((previo) => ({ descargando: null, revision: previo.revision + 1 }));
  }
}
