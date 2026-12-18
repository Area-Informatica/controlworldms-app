import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { BarraDisponibilidadMp } from '@/components/monitoreo-mp/disponibilidad';
import { GraficoMp } from '@/components/monitoreo-mp/grafico';
import { Aviso, Cargando, Chip } from '@/components/ui/basicos';
import { Boton } from '@/components/ui/boton';
import { Texto } from '@/components/ui/texto';
import { Espacio, Radio } from '@/constants/theme';
import { useConsultaMp } from '@/hooks/use-consulta-mp';
import { useTheme } from '@/hooks/use-theme';
import { eficienciaMp, fechaHoraLocalMp, instanteMp, lecturaAtrasadaMp, valorMp, type UnidadMp } from '@/lib/monitoreo-mp';
import type { DisponibilidadMp, EquipoMp, LecturaMp, ParticulaMp } from '@/types';

export type DatosResumenMp = {
  historial: LecturaMp[];
  promedios: Record<ParticulaMp, number | null> & { count: number };
  disponibilidad: DisponibilidadMp;
};

const RANGOS = [
  { valor: '1h', etiqueta: '1 h' },
  { valor: '6h', etiqueta: '6 h' },
  { valor: '24h', etiqueta: '24 h' },
] as const;

export type RangoResumenMp = (typeof RANGOS)[number]['valor'];

export function ResumenEquipoMp({ equipo, unidad, rango, cambiarRango, abrirNotas }: {
  equipo: EquipoMp;
  unidad: UnidadMp;
  rango: RangoResumenMp;
  cambiarRango: (rango: RangoResumenMp) => void;
  abrirNotas: () => void;
}) {
  const tema = useTheme();
  const nota = equipo.ultima_observacion;
  const ultimaLectura = equipo.ultima_lectura?.sensor_timestamp;
  const instanteLectura = instanteMp(ultimaLectura);
  const [ahora, setAhora] = useState(Date.now);
  const lecturaAtrasada = lecturaAtrasadaMp(instanteLectura, ahora);
  const fechaLectura = instanteLectura ? fechaHoraLocalMp(instanteLectura, true) : 'Sin datos';

  useEffect(() => {
    const reloj = setInterval(() => setAhora(Date.now()), 60000);
    return () => clearInterval(reloj);
  }, []);

  return <View style={{ gap: Espacio.sm }}>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Espacio.sm }}>
      {RANGOS.map(({ valor, etiqueta }) => (
        <View key={valor} style={{ flex: 1, minWidth: 64 }}>
          <Chip texto={etiqueta} activo={rango === valor} onPress={() => cambiarRango(valor)} />
        </View>
      ))}
    </View>
    <MedicionesResumenMp key={rango} equipo={equipo} unidad={unidad} rango={rango} />
    {lecturaAtrasada ? (
      <View accessibilityLiveRegion="polite" style={{ flexDirection: 'row', alignItems: 'center', gap: Espacio.xs, paddingHorizontal: Espacio.sm, paddingVertical: Espacio.xs, borderRadius: Radio.sm, borderWidth: 1, borderColor: tema.warningBorder, backgroundColor: tema.warningSoft }}>
        <Ionicons name="warning-outline" size={16} color={tema.warning} accessible={false} />
        <Texto variante="secundarioMedio" style={{ flex: 1, color: tema.warning }}>Más de 1 h sin lecturas · {fechaLectura}</Texto>
      </View>
    ) : <Texto variante="secundario">Última lectura: {fechaLectura}</Texto>}
    <View style={{ borderTopWidth: 1, borderTopColor: tema.border, paddingTop: Espacio.sm, gap: Espacio.xs }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: Espacio.sm }}>
        <Texto variante="rotulo">Última observación</Texto>
        <Boton titulo={`Notas (${equipo.observaciones_count})`} icono="chatbox-outline" variante="texto" tamano="compacto" onPress={abrirNotas} />
      </View>
      <Texto numberOfLines={3}>{nota?.observacion ?? 'Sin observaciones registradas.'}</Texto>
      {nota ? <Texto variante="secundario">{nota.registrada_por}{nota.registrada_at ? ` · ${fechaHoraLocalMp(nota.registrada_at, true)}` : ''}</Texto> : null}
    </View>
  </View>;
}

function MedicionesResumenMp({ equipo, unidad, rango }: { equipo: EquipoMp; unidad: UnidadMp; rango: RangoResumenMp }) {
  const tema = useTheme();
  const ruta = `/mp/equipos/${encodeURIComponent(equipo.device_id)}`;
  const resumen = useConsultaMp<DatosResumenMp>(`${ruta}/resumen`, { range: rango });
  const promedio = resumen.datos?.promedios.pm10;
  // La línea base de la web corresponde a la partícula de referencia del equipo.
  const lineaBase = equipo.particula_medida === 'pm10' && Number.isFinite(equipo.linea_base) && equipo.linea_base > 0
    ? equipo.linea_base : null;
  const eficiencia = lineaBase == null ? null : eficienciaMp(promedio, lineaBase);
  const umbral = lineaBase == null ? undefined : lineaBase * 200;
  const colorEficiencia = eficiencia == null ? tema.textSecondary : eficiencia >= 80 ? tema.success : tema.danger;
  return <View style={{ gap: Espacio.xs }}>
    {resumen.cargando && !resumen.datos ? <Cargando /> : null}
    {resumen.error ? <Aviso tono="danger" accion={{ titulo: 'Reintentar', onPress: resumen.cargar }}>{resumen.error}</Aviso> : null}
    {resumen.datos ? <>
      <View style={{ flexDirection: 'row', gap: Espacio.sm }}>
        <View style={{ flex: 1, padding: Espacio.sm, borderRadius: Radio.sm, backgroundColor: tema.primarySoft }}>
          <Texto variante="secundarioMedio">PM10 promedio</Texto>
          <Texto variante="subtitulo" color="acento">{valorMp(promedio, unidad)} {unidad}</Texto>
        </View>
        <View style={{ flex: 1, padding: Espacio.sm, borderRadius: Radio.sm, backgroundColor: tema.surfaceAlt }}>
          <Texto variante="secundarioMedio">Eficiencia del rango</Texto>
          <Texto variante="subtitulo" style={{ color: colorEficiencia }}>{eficiencia == null ? '—' : `${eficiencia.toLocaleString('es-CL', { maximumFractionDigits: 1 })}%`}</Texto>
        </View>
      </View>
      <GraficoMp lecturas={resumen.datos.historial} particula="pm10" unidad={unidad} umbralUg={umbral} resumen={{ lineaBaseMg: lineaBase }} />
      {lineaBase == null ? <Texto variante="secundario">Sin línea base de referencia para PM10.</Texto> : null}
      <BarraDisponibilidadMp titulo="Disponibilidad" datos={resumen.datos.disponibilidad} soloPorcentaje />
    </> : null}
  </View>;
}
