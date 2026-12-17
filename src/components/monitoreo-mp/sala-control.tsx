import { View } from 'react-native';
import { GestureDetector, usePanGesture, usePinchGesture, useSimultaneousGestures } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Polyline } from 'react-native-svg';

import { CamaraMp } from '@/components/monitoreo-mp/camara';
import { Boton } from '@/components/ui/boton';
import { Texto } from '@/components/ui/texto';
import { Espacio } from '@/constants/theme';
import { useConsultaMp } from '@/hooks/use-consulta-mp';
import { useTheme } from '@/hooks/use-theme';
import { eficienciaMp, estadoEquipoMp, ETIQUETAS_MP, valorMp, type UnidadMp } from '@/lib/monitoreo-mp';
import type { EquipoMp, LecturaMp, ParticulaMp } from '@/types';

type Resumen = { historial: LecturaMp[]; promedios: Record<ParticulaMp, number | null>; disponibilidad: { uptime_percent: number } };

/** Consola compacta; el zoom y el desplazamiento no modifican las mediciones. */
export function SalaControlMp({ equipo, unidad, consulta, cambiarUnidad, verCamara, salir }: {
  equipo: EquipoMp; unidad: UnidadMp; consulta: { range: string } | { from: string; to: string }; cambiarUnidad: () => void; verCamara: boolean; salir: () => void;
}) {
  const tema = useTheme();
  const insets = useSafeAreaInsets();
  const ruta = `/mp/equipos/${encodeURIComponent(equipo.device_id)}`;
  const { datos, error, cargando } = useConsultaMp<Resumen>(`${ruta}/resumen`, consulta);
  const historico = useConsultaMp<Record<ParticulaMp, number | null>>(`${ruta}/historico-total`, undefined, 900000);
  const escala = useSharedValue(1);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const inicioX = useSharedValue(0);
  const inicioY = useSharedValue(0);
  const ancho = useSharedValue(0);
  const alto = useSharedValue(0);
  const pellizco = usePinchGesture({
    onUpdate: (evento) => {
      escala.value = Math.max(1, Math.min(3, escala.value * evento.scaleChange));
      const limiteX = ancho.value * (escala.value - 1) / 2;
      const limiteY = alto.value * (escala.value - 1) / 2;
      x.value = Math.max(-limiteX, Math.min(limiteX, x.value));
      y.value = Math.max(-limiteY, Math.min(limiteY, y.value));
    },
  });
  const arrastre = usePanGesture({
    onActivate: () => { inicioX.value = x.value; inicioY.value = y.value; },
    onUpdate: (evento) => {
      const limiteX = ancho.value * (escala.value - 1) / 2;
      const limiteY = alto.value * (escala.value - 1) / 2;
      x.value = Math.max(-limiteX, Math.min(limiteX, inicioX.value + evento.translationX));
      y.value = Math.max(-limiteY, Math.min(limiteY, inicioY.value + evento.translationY));
    },
  });
  const gestos = useSimultaneousGestures(pellizco, arrastre);
  const transformacion = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }, { translateY: y.value }, { scale: escala.value }] }));
  const particula = equipo.particula_medida;
  const eficiencia = eficienciaMp(datos?.promedios[particula], equipo.linea_base);
  const total = eficienciaMp(historico.datos?.[particula], equipo.linea_base);
  const lecturasRango = datos?.historial ?? [];
  let minimo = Infinity;
  let maximo = -Infinity;
  for (const lectura of lecturasRango) {
    const valor = lectura[particula];
    if (valor != null && Number.isFinite(Number(valor))) { minimo = Math.min(minimo, Number(valor)); maximo = Math.max(maximo, Number(valor)); }
  }
  const tramos: string[][] = [];
  let tramo: string[] = [];
  const paso = Math.max(1, Math.floor(lecturasRango.length / 300));
  lecturasRango.forEach((lectura, indice) => {
    const valor = lectura[particula];
    if (valor == null || !Number.isFinite(Number(valor))) {
      if (tramo.length) tramos.push(tramo);
      tramo = [];
    } else if (indice % paso === 0 || indice === lecturasRango.length - 1 || !tramo.length) {
      const px = lecturasRango.length > 1 ? indice * 100 / (lecturasRango.length - 1) : 50;
      const py = 45 - (maximo === minimo ? 20 : (Number(valor) - minimo) / (maximo - minimo) * 40);
      tramo.push(`${px},${py}`);
    }
  });
  if (tramo.length) tramos.push(tramo);
  const porcentaje = (valor: number | null) => valor == null ? '—' : `${valor.toLocaleString('es-CL', { maximumFractionDigits: 1 })}%`;
  const nombreRango = 'range' in consulta ? consulta.range.toUpperCase() : 'PERSONALIZADO';
  const panel = { backgroundColor: tema.surface, borderColor: tema.border, borderWidth: 1, borderRadius: 8, padding: Espacio.sm, overflow: 'hidden' as const };
  const textoChico = { fontSize: 10, lineHeight: 13 };

  return <View style={{ flex: 1, paddingTop: insets.top + Espacio.xs, paddingBottom: insets.bottom + Espacio.xs, paddingHorizontal: Espacio.sm, gap: Espacio.xs }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: Espacio.xs }}>
      <Boton titulo="Salir" variante="secundario" tamano="compacto" onPress={salir} />
      <Boton titulo={unidad} variante="secundario" tamano="compacto" onPress={cambiarUnidad} />
      <Boton titulo="Restablecer zoom" variante="secundario" tamano="compacto" onPress={() => { escala.set(1); x.set(0); y.set(0); }} />
    </View>
    <Texto variante="secundario" style={textoChico}>Separe dos dedos para ampliar; arrastre para desplazarse.</Texto>
    <View style={{ flex: 1, overflow: 'hidden' }} onLayout={(e) => { ancho.value = e.nativeEvent.layout.width; alto.value = e.nativeEvent.layout.height; }}>
      <GestureDetector gesture={gestos}>
        <Animated.View style={[{ flex: 1, gap: Espacio.xs }, transformacion]}>
          <View style={[panel, { flex: 0.65 }]}>
            <Texto variante="cuerpoMedio" numberOfLines={1}>{equipo.nombre} · {estadoEquipoMp(equipo.ultima_lectura?.sensor_timestamp)}</Texto>
            <Texto variante="secundario" numberOfLines={1} style={textoChico}>{[equipo.centro_costo, equipo.ubicacion, equipo.device_id].filter(Boolean).join(' · ')}</Texto>
            <Texto variante="secundario" numberOfLines={1} style={textoChico}>Última lectura: {equipo.ultima_lectura?.sensor_timestamp ? new Date(equipo.ultima_lectura.sensor_timestamp).toLocaleString('es-CL') : 'Sin datos'}</Texto>
          </View>
          <View style={{ flex: 1.3, flexDirection: 'row', gap: Espacio.xs }}>
            <View style={[panel, { flex: 1 }]}>
              <Texto variante="secundario" style={textoChico}>{ETIQUETAS_MP[particula]} EN VIVO</Texto>
              <Texto variante="destacado">{valorMp(equipo.ultima_lectura?.[particula], unidad)} {unidad}</Texto>
              <Texto variante="secundario" style={textoChico}>Promedio {nombreRango}: {valorMp(datos?.promedios[particula], unidad)}</Texto>
              <Texto variante="secundario" style={textoChico}>Línea base: {equipo.linea_base} mg/m³</Texto>
            </View>
            <View style={[panel, { flex: 1 }]}>
              <Texto variante="secundario" style={textoChico}>EFICIENCIA DE SUPRESIÓN</Texto>
              <Texto variante="destacado">{porcentaje(eficiencia)}</Texto>
              <Texto variante="secundario" style={textoChico}>Histórica: {porcentaje(total)}</Texto>
              <Texto variante="secundario" style={textoChico}>Disponibilidad: {datos ? `${datos.disponibilidad.uptime_percent}%` : '—'}</Texto>
            </View>
          </View>
          <View style={{ flex: 1.5, flexDirection: 'row', gap: Espacio.xs }}>
            <View style={[panel, { flex: 1 }]} pointerEvents="none">
              <Texto variante="secundario" style={textoChico}>CÁMARA EN VIVO</Texto>
              {verCamara ? <CamaraMp device={equipo.device_id} automatica compacta /> : <Texto variante="secundario" style={textoChico}>Cámara no disponible para su cuenta.</Texto>}
            </View>
            <View style={[panel, { flex: 1 }]}>
              <Texto variante="secundario" style={textoChico}>PROMEDIO DEL RANGO · {nombreRango}</Texto>
              {equipo.parametros_visibles.map((p) => <Texto key={p} variante="secundario" numberOfLines={1} style={textoChico}>{ETIQUETAS_MP[p]}: {valorMp(datos?.promedios[p], unidad)} {unidad}</Texto>)}
            </View>
          </View>
          <View style={[panel, { flex: 1.8, gap: Espacio.xs }]}>
            <Texto variante="secundario" style={textoChico}>TENDENCIA · {ETIQUETAS_MP[particula]} · {nombreRango}</Texto>
            {error ? <Texto variante="secundario" style={textoChico}>{error}</Texto>
              : cargando && !datos ? <Texto variante="secundario" style={textoChico}>Cargando…</Texto>
              : tramos.length ? (
                <View style={{ flex: 1 }}>
                  <Svg width="100%" height="100%" viewBox="0 0 100 50" preserveAspectRatio="none">
                    {tramos.map((puntos, indice) => (
                      <Polyline
                        key={indice}
                        points={puntos.length === 1 ? `${puntos[0]} ${puntos[0]}` : puntos.join(' ')}
                        fill="none"
                        stroke={tema.tint}
                        strokeWidth={1}
                      />
                    ))}
                  </Svg>
                </View>
              ) : <Texto variante="secundario" style={textoChico}>Sin lecturas en el rango.</Texto>}
          </View>
        </Animated.View>
      </GestureDetector>
    </View>
  </View>;
}
