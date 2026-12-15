import { File } from 'expo-file-system';

import type { CargaChecklist } from '@/types';

/** Prepara los datos y archivos para el fetch de Expo, que acepta File en FormData. */
export function armarFormulario(carga: CargaChecklist): FormData {
  const formulario = new FormData();

  formulario.append('client_uuid', carga.client_uuid);
  formulario.append('vehiculo_id', String(carga.vehiculo_id));
  formulario.append('checklist_base_id', String(carga.checklist_base_id));
  formulario.append('kilometraje', String(carga.kilometraje));
  formulario.append('realizado_en', carga.realizado_en);
  formulario.append('detalles', JSON.stringify(carga.detalles));
  formulario.append('incidentes', JSON.stringify(carga.incidentes.map(({ foto, ...resto }) => resto)));

  formulario.append('firma', new File(carga.firma));

  for (const foto of carga.fotos) {
    formulario.append(`fotos[${foto.item_id}]`, new File(foto.uri));
  }

  carga.incidentes.forEach((incidente, indice) => {
    if (incidente.foto) formulario.append(`incidentes_fotos[${indice}]`, new File(incidente.foto));
  });

  formulario.append('archivos_esperados', String(1 + carga.fotos.length + carga.incidentes.filter((i) => i.foto).length));

  return formulario;
}
