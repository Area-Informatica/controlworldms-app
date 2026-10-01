import Ionicons from '@expo/vector-icons/Ionicons';
import { memo } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { AnilloProgreso, Etiqueta, Patente, Tarjeta } from '@/components/ui/basicos';
import { Texto } from '@/components/ui/texto';
import { Espacio } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { fechaAmigable } from '@/lib/formato';
import { descripcionVehiculo, estadoDocumental, etiquetaRegistro, tonoCumplimiento } from '@/lib/vehiculos';
import type { ChecklistPendiente, ChecklistResumen, Vehiculo } from '@/types';

/** Un vehículo en una lista: patente, descripción y el estado de su documentación. */
export const FilaVehiculo = memo(function FilaVehiculo({ vehiculo, onPress }: { vehiculo: Vehiculo; onPress: () => void }) {
  const tema = useTheme();
  const documentos = estadoDocumental(vehiculo);
  const incidentes = vehiculo.incidentes_pendientes.length;

  return (
    <Tarjeta onPress={onPress} etiqueta={`Vehículo ${vehiculo.patente}, ${descripcionVehiculo(vehiculo)}, ${documentos.texto}`}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: Espacio.md }}>
        <View style={{ flex: 1, gap: 6 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: Espacio.sm }}>
            <Patente valor={vehiculo.patente} />
            {vehiculo.status !== 'ACTIVO' ? <Etiqueta texto={capitalizar(vehiculo.status)} tono="warning" /> : null}
          </View>
          <Texto variante="cuerpoMedio" numberOfLines={1}>
            {descripcionVehiculo(vehiculo) || 'Vehículo'}
          </Texto>
          <Texto variante="secundario" numberOfLines={1}>
            {[vehiculo.tipo_vehiculo, vehiculo.centro_costo].filter(Boolean).join(' · ') || 'Sin tipo asignado'}
          </Texto>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 2 }}>
            <Etiqueta texto={documentos.texto} tono={documentos.tono} icono="document-text-outline" />
            {incidentes > 0 ? (
              <Etiqueta
                texto={incidentes === 1 ? '1 incidente abierto' : `${incidentes} incidentes abiertos`}
                tono="warning"
                icono="warning-outline"
              />
            ) : null}
          </View>
        </View>
        <Ionicons name="chevron-forward" size={20} color={tema.textMuted} />
      </View>
    </Tarjeta>
  );
});

/** Un checklist que ya está en el servidor. */
export const FilaChecklist = memo(function FilaChecklist({ registro, onPress }: { registro: ChecklistResumen; onPress: () => void }) {
  const tema = useTheme();
  const estado = etiquetaRegistro(registro.estado, registro.firma_pendiente);

  return (
    <Tarjeta
      onPress={onPress}
      etiqueta={`Checklist de ${registro.vehiculo.patente ?? 'vehículo'}, ${estado.texto}, ${registro.porcentaje} por ciento de cumplimiento`}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: Espacio.md }}>
        <AnilloProgreso porcentaje={registro.porcentaje} tono={tonoCumplimiento(registro.porcentaje)} tamano={52} grosor={5} />
        <View style={{ flex: 1, gap: 4 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: Espacio.sm }}>
            <Patente valor={registro.vehiculo.patente ?? '—'} />
            <Etiqueta texto={estado.texto} tono={estado.tono} />
          </View>
          <Texto variante="secundario" numberOfLines={1}>
            {registro.plantilla ?? 'Checklist'}
          </Texto>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: Espacio.md }}>
            <Texto variante="secundario" color="tenue">
              {fechaAmigable(registro.fecha)}
            </Texto>
            {registro.incidentes > 0 ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                <Ionicons name="warning" size={13} color={tema.warning} />
                <Texto variante="secundario" style={{ color: tema.warning }}>
                  {registro.incidentes}
                </Texto>
              </View>
            ) : null}
          </View>
        </View>
        <Ionicons name="chevron-forward" size={20} color={tema.textMuted} />
      </View>
    </Tarjeta>
  );
});

/** Un checklist guardado en el teléfono que todavía no llega al servidor (o que acaba de llegar). */
export const FilaPendiente = memo(function FilaPendiente({ item, onPress }: { item: ChecklistPendiente; onPress: () => void }) {
  const tema = useTheme();

  const estado = {
    pendiente: { texto: 'Por enviar', tono: 'warning' as const },
    enviando: { texto: 'Enviando…', tono: 'info' as const },
    error: { texto: 'Requiere atención', tono: 'danger' as const },
    enviado: { texto: 'Enviado', tono: 'success' as const },
  }[item.estado];

  return (
    <Tarjeta onPress={onPress} etiqueta={`Checklist de ${item.patente}, ${estado.texto}`}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: Espacio.md }}>
        <View
          style={{
            width: 52,
            height: 52,
            borderRadius: 26,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: item.estado === 'error' ? tema.dangerSoft : tema.warningSoft,
          }}>
          {item.estado === 'enviando' ? (
            <ActivityIndicator color={tema.info} />
          ) : (
            <Ionicons
              name={item.estado === 'error' ? 'alert-circle' : 'cloud-upload'}
              size={24}
              color={item.estado === 'error' ? tema.danger : tema.warning}
            />
          )}
        </View>
        <View style={{ flex: 1, gap: 4 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: Espacio.sm }}>
            <Patente valor={item.patente} />
            <Etiqueta texto={estado.texto} tono={estado.tono} />
          </View>
          <Texto variante="secundario" numberOfLines={1}>
            {item.plantilla}
          </Texto>
          <Texto variante="secundario" color="tenue">
            {fechaAmigable(item.realizado_en)} · {item.resumen.porcentaje}% de cumplimiento
          </Texto>
        </View>
        <Ionicons name="chevron-forward" size={20} color={tema.textMuted} />
      </View>
    </Tarjeta>
  );
});

function capitalizar(texto: string): string {
  return texto ? texto[0].toUpperCase() + texto.slice(1).toLowerCase() : texto;
}
