import { View } from 'react-native';

import { BarraDisponibilidadMp } from '@/components/monitoreo-mp/disponibilidad';
import { GraficoMp } from '@/components/monitoreo-mp/grafico';
import { Aviso, Cargando } from '@/components/ui/basicos';
import { Boton } from '@/components/ui/boton';
import { Texto } from '@/components/ui/texto';
import { Espacio, Radio } from '@/constants/theme';
import { useConsultaMp } from '@/hooks/use-consulta-mp';
import { useTheme } from '@/hooks/use-theme';
import { eficienciaMp, ETIQUETAS_MP, valorMp, type UnidadMp } from '@/lib/monitoreo-mp';
import type { DisponibilidadMp, EquipoMp, LecturaMp, ParticulaMp } from '@/types';

export type ResumenHoraMp = { historial: LecturaMp[]; promedios: Record<ParticulaMp, number | null> & { count: number } };

export function ResumenEquipoMp({ equipo, unidad, abrirNotas }: {
  equipo: EquipoMp;
  unidad: UnidadMp;
  abrirNotas: () => void;
}) {
  const tema = useTheme();
  const ruta = `/mp/equipos/${encodeURIComponent(equipo.device_id)}`;
  const resumen = useConsultaMp<ResumenHoraMp>(`${ruta}/resumen`, { range: '1h' });
  const disponibilidad = useConsultaMp<DisponibilidadMp>(`${ruta}/availability`, { range: '24h' });
  const eficiencia = eficienciaMp(resumen.datos?.promedios[equipo.particula_medida], equipo.linea_base);
  const nota = equipo.ultima_observacion;
  const ultimaLectura = equipo.ultima_lectura?.sensor_timestamp;
  const seccion = { borderTopWidth: 1, borderTopColor: tema.border, paddingTop: Espacio.md, gap: Espacio.sm };
  return <View style={{ gap: Espacio.md }}>
    {resumen.cargando && !resumen.datos ? <Cargando /> : null}
    {resumen.error ? <Aviso tono="danger" accion={{ titulo: 'Reintentar', onPress: resumen.cargar }}>{resumen.error}</Aviso> : null}
    {resumen.datos ? <>
      <View style={seccion}>
        <Texto variante="cuerpoMedio">Promedio de la última hora</Texto>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Espacio.sm }}>
          {equipo.parametros_visibles.map((p) => (
            <View key={p} style={{ flexGrow: 1, minWidth: 100, padding: Espacio.sm, borderRadius: Radio.sm, backgroundColor: tema.surfaceAlt }}>
              <Texto variante="rotulo">{ETIQUETAS_MP[p]}</Texto>
              <Texto variante="destacado">{valorMp(resumen.datos?.promedios[p], unidad)} {unidad}</Texto>
              <Texto variante="secundario">Último dato: {valorMp(equipo.ultima_lectura?.[p], unidad)}</Texto>
            </View>
          ))}
        </View>
        <GraficoMp lecturas={resumen.datos.historial} particula={equipo.particula_medida} particulas={equipo.parametros_visibles} unidad={unidad} />
        <View style={{ backgroundColor: tema.surfaceAlt, padding: Espacio.sm, borderRadius: Radio.sm, gap: Espacio.xs }}>
          <Texto variante="secundario">Rango del gráfico · Última hora</Texto>
          <Texto variante="cuerpoMedio">Eficiencia 1 h ({ETIQUETAS_MP[equipo.particula_medida]}): {eficiencia == null ? '—' : `${eficiencia.toLocaleString('es-CL', { maximumFractionDigits: 2 })}%`}</Texto>
          <Texto variante="secundario">{resumen.datos.promedios.count} lecturas en el rango</Texto>
        </View>
      </View>
    </> : null}
    <View style={seccion}>
      <BarraDisponibilidadMp titulo="Disponibilidad en 24 h" datos={disponibilidad.datos} inicio="Hace 24 h" fin="Ahora" />
      {disponibilidad.error ? <Aviso tono="warning" accion={{ titulo: 'Reintentar', onPress: disponibilidad.cargar }}>{disponibilidad.error}</Aviso> : null}
    </View>
    <View style={seccion}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: Espacio.sm }}>
        <Texto variante="rotulo">Última observación</Texto>
        <Boton titulo={`Notas (${equipo.observaciones_count})`} icono="chatbox-outline" variante="secundario" onPress={abrirNotas} />
      </View>
      <Texto numberOfLines={3}>{nota?.observacion ?? 'Sin observaciones registradas.'}</Texto>
      {nota ? <Texto variante="secundario">{nota.registrada_por}{nota.registrada_at ? ` · ${new Date(nota.registrada_at).toLocaleString('es-CL')}` : ''}</Texto> : null}
    </View>
    <Texto variante="secundario">Alertas: {equipo.alertas_activas ? 'Activadas' : 'Desactivadas'}</Texto>
    <Texto variante="secundario">Última lectura: {ultimaLectura ? new Date(ultimaLectura).toLocaleString('es-CL') : 'Sin datos'}</Texto>
  </View>;
}
