import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View, type LayoutChangeEvent } from 'react-native';
import { GestureDetector, usePanGesture, usePinchGesture, useSimultaneousGestures } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CamaraMp } from '@/components/monitoreo-mp/camara';
import { BarraDisponibilidadMp } from '@/components/monitoreo-mp/disponibilidad';
import { GraficoMp, MiniGraficoMp } from '@/components/monitoreo-mp/grafico';
import { MedidorEficienciaMp } from '@/components/monitoreo-mp/medidor-eficiencia';
import { PanelRangoPersonalizadoMp, type RangoPersonalizadoMp } from '@/components/monitoreo-mp/rango-personalizado';
import { Boton, BotonIcono } from '@/components/ui/boton';
import { Texto } from '@/components/ui/texto';
import { ColoresParticulasMp, ColoresSalaMp, Espacio, Radio, TactilMinimo } from '@/constants/theme';
import { useConsultaMp } from '@/hooks/use-consulta-mp';
import { useEsquema, useTheme } from '@/hooks/use-theme';
import { recursosDemoActivos } from '@/lib/config';
import { haceCuanto } from '@/lib/formato';
import { eficienciaMp, estadoConcentracionMp, estadoEquipoMp, ETIQUETAS_MP, fechaCortaMp, fechaHoraLocalMp, horaLocalMp, instanteMp, valorMp, type UnidadMp } from '@/lib/monitoreo-mp';
import type { DisponibilidadMp, EquipoMp, LecturaMp, ParticulaMp } from '@/types';

const RANGOS = [{ clave: '1h', texto: '1 h' }, { clave: '6h', texto: '6 h' }, { clave: '24h', texto: '24 h' }, { clave: '7d', texto: '7 d' }];
const UNIDADES: { clave: UnidadMp; texto: string }[] = [{ clave: 'µg/m³', texto: 'µg/m³' }, { clave: 'mg/m³', texto: 'mg/m³' }];
const VACIO: LecturaMp[] = [];
export type ConsultaSalaMp = { range: string } | RangoPersonalizadoMp;

type Resumen = { historial: LecturaMp[]; promedios: Record<ParticulaMp, number | null>; disponibilidad: DisponibilidadMp };

const porcentaje = (valor: number | null) => valor == null ? '—' : `${valor.toLocaleString('es-CL', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
const medicion = (valor: number | null | undefined, unidad: UnidadMp) => valor == null ? '—' : `${valorMp(valor, unidad)} ${unidad}`;

function limitarDesplazamiento(posicion: number, dimensionVisor: number, proporcion: number, zoom: number) {
  'worklet';
  const limite = Math.max(0, dimensionVisor * (proporcion * zoom - 1) / 2);
  return Math.max(-limite, Math.min(limite, posicion));
}

export function SalaControlMp({ equipo, unidad, consulta, cambiarUnidad, aplicarConsulta, verCamara, horizontal, cambiarOrientacion, salir }: {
  equipo: EquipoMp;
  unidad: UnidadMp;
  consulta: ConsultaSalaMp;
  cambiarUnidad: () => void;
  aplicarConsulta: (consulta: ConsultaSalaMp) => void;
  verCamara: boolean;
  horizontal: boolean;
  cambiarOrientacion: () => void;
  salir: () => void;
}) {
  const tema = useTheme();
  const paleta = ColoresSalaMp[useEsquema()];
  const demo = recursosDemoActivos();
  const insets = useSafeAreaInsets();
  const ventana = useWindowDimensions();
  const ruta = `/mp/equipos/${encodeURIComponent(equipo.device_id)}`;
  const { datos, error, cargando, proximaActualizacion } = useConsultaMp<Resumen>(`${ruta}/resumen`, consulta);
  const historico = useConsultaMp<Record<ParticulaMp, number | null>>(`${ruta}/historico-total`, undefined, 900000);
  const [visor, setVisor] = useState({ width: Math.max(1, ventana.width), height: Math.max(1, ventana.height - 110) });
  const [medidasTablero, setMedidasTablero] = useState<{ clave: string; ancho: number; alto: number } | null>(null);
  const [particula, setParticula] = useState(equipo.particula_medida);
  const [series, setSeries] = useState<ParticulaMp[]>([equipo.particula_medida]);
  const [editandoRango, setEditandoRango] = useState(false);

  const panoramica = visor.width >= visor.height * 1.2;
  const factorTexto = Math.max(1, ventana.fontScale);
  const anchoMinimo = panoramica ? 1120 : 510;
  const altoReferencia = panoramica ? (verCamara ? 510 : 420) : (verCamara ? 855 : 690);
  const anchoBase = Math.max(visor.width, anchoMinimo * factorTexto);
  const ajusteBase = visor.width / anchoBase;
  const claveMedidas = `${equipo.device_id}/${visor.width}/${visor.height}/${factorTexto}/${verCamara}`;
  const medidas = medidasTablero?.clave === claveMedidas ? medidasTablero : null;
  const altoEstimado = altoReferencia * factorTexto;
  const altoGrafico = (panoramica ? 220 : 170) + Math.max(0, visor.height / ajusteBase - altoEstimado);
  const anchoTablero = medidas?.ancho ?? anchoBase;
  const altoTablero = medidas?.alto ?? altoEstimado;
  const ajuste = visor.width / anchoTablero;
  const proporcionY = altoTablero * ajuste / visor.height;
  const escala = useSharedValue(1);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const inicioX = useSharedValue(0);
  const inicioY = useSharedValue(0);
  const ancho = useSharedValue(0);
  const alto = useSharedValue(0);
  const pellizco = usePinchGesture({
    onUpdate: (evento) => {
      const anterior = escala.value;
      const zoom = Math.max(1, Math.min(3, anterior * evento.scaleChange));
      const focoX = evento.focalX - ancho.value / 2;
      const focoY = evento.focalY - alto.value / 2;
      x.value = limitarDesplazamiento(focoX + (x.value - focoX) * zoom / anterior, ancho.value, 1, zoom);
      y.value = limitarDesplazamiento(focoY + (y.value - focoY) * zoom / anterior, alto.value, proporcionY, zoom);
      escala.value = zoom;
    },
  });
  const arrastre = usePanGesture({
    maxPointers: 1,
    onActivate: () => { inicioX.value = x.value; inicioY.value = y.value; },
    onUpdate: (evento) => {
      if (evento.numberOfPointers > 1) return;
      x.value = limitarDesplazamiento(inicioX.value + evento.translationX, ancho.value, 1, escala.value);
      y.value = limitarDesplazamiento(inicioY.value + evento.translationY, alto.value, proporcionY, escala.value);
    },
  });
  const gestos = useSimultaneousGestures(pellizco, arrastre);
  const transformacion = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }, { translateY: y.value }, { scale: ajuste * escala.value }] }));

  function restablecerZoom() {
    escala.set(1);
    x.set(0);
    y.set(0);
  }

  function medirVisor(evento: LayoutChangeEvent) {
    const { width, height } = evento.nativeEvent.layout;
    if (width <= 0 || height <= 0 || (width === visor.width && height === visor.height && ancho.get() > 0)) return;
    ancho.set(width);
    alto.set(height);
    restablecerZoom();
    setVisor({ width, height });
  }

  function medirTablero(evento: LayoutChangeEvent) {
    const { width, height } = evento.nativeEvent.layout;
    if (height <= 0 || Math.abs(width - anchoTablero) > 1) return;

    // Si falta alto, los paneles se redistribuyen sobre un tablero lógico más ancho.
    // Solo se amplía dentro de cada tamaño del visor para evitar oscilaciones por saltos de línea.
    const anchoNecesario = Math.round(height * ajuste) > visor.height
      ? Math.max(anchoTablero, Math.ceil(height * visor.width / visor.height))
      : anchoTablero;
    setMedidasTablero((previas) => (
      previas?.clave === claveMedidas && previas.ancho === anchoNecesario && previas.alto === height
        ? previas : { clave: claveMedidas, ancho: anchoNecesario, alto: height }
    ));
  }

  const referencia = equipo.particula_medida;
  const campos = equipo.parametros_visibles.length ? equipo.parametros_visibles : [referencia];
  const lecturas = datos?.historial ?? VACIO;
  const actual = equipo.ultima_lectura?.[particula];
  const promedio = datos?.promedios[particula];
  const promedioReferencia = datos?.promedios[referencia];
  const maximo = lecturas.reduce<number | null>((max, lectura) => {
    const valor = lectura[particula];
    return valor == null || !Number.isFinite(Number(valor)) ? max : Math.max(max ?? Number(valor), Number(valor));
  }, null);
  const eficiencia = eficienciaMp(promedioReferencia, equipo.linea_base);
  const total = eficienciaMp(historico.datos?.[referencia], equipo.linea_base);
  const umbralUg = equipo.linea_base * 200;
  const margenUg = promedio == null ? null : umbralUg - promedio;
  const estado = estadoConcentracionMp(actual, particula === referencia, equipo.linea_base);
  const colorEstado = estado === 'Normal' ? paleta.normal : estado === 'En límite' ? tema.warning
    : estado === 'Sobre umbral' ? paleta.alerta : estado === 'Referencia' ? paleta.acento : tema.textSecondary;
  const colorEficiencia = eficiencia == null ? tema.textSecondary : eficiencia >= 85 ? paleta.normal : eficiencia >= 80 ? tema.warning : paleta.alerta;
  const panel = [estilos.panel, { backgroundColor: paleta.panel, borderColor: tema.border }];
  const rangoRapido = 'range' in consulta ? consulta.range : undefined;

  const indicadores = (
      <View style={estilos.fila}>
        <View style={[panel, { flex: 1.15, borderColor: colorEstado }]}>
          <View style={[estilos.fila, { alignItems: 'center', flexWrap: 'wrap' }]}>
            <Texto variante="cuerpoMedio" style={{ flexGrow: 1 }}>{ETIQUETAS_MP[particula]} en vivo</Texto>
            <Texto variante="rotulo" style={{ color: colorEstado }}>{estado}</Texto>
          </View>
          <Texto variante="titulo" numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: 36, lineHeight: 41, color: colorEstado, fontVariant: ['tabular-nums'] }}>
            {valorMp(actual, unidad)} <Texto variante="cuerpoMedio" color="secundario">{unidad}</Texto>
          </Texto>
          <MiniGraficoMp lecturas={lecturas} particula={particula} color={paleta.acento} alto={54} />
          <View style={estilos.fila}>
            <DatoSala titulo="Máximo del rango" valor={medicion(maximo, unidad)} />
            <DatoSala titulo="Promedio del rango" valor={medicion(promedio, unidad)} />
          </View>
          <View style={estilos.fila}>
            <DatoSala
              titulo={particula === referencia ? 'Margen al umbral' : 'Umbral del equipo'}
              valor={particula === referencia
                ? margenUg == null ? '—' : `${medicion(Math.abs(margenUg), unidad)} ${margenUg < 0 ? 'sobre' : 'bajo'} el umbral`
                : `${medicion(umbralUg, unidad)} · ${ETIQUETAS_MP[referencia]}`}
              color={particula === referencia && margenUg != null ? margenUg < 0 ? paleta.alerta : paleta.normal : undefined}
            />
          </View>
        </View>
        <View style={[panel, { flex: 1, minWidth: 0 }]}>
          <View style={[estilos.fila, { flexWrap: 'wrap', alignItems: 'baseline' }]}>
            <Texto variante="cuerpoMedio">Eficiencia de supresión</Texto>
            <Texto variante="secundario">(1 − C / LB) × 100</Texto>
          </View>
          <MedidorEficienciaMp valor={eficiencia} color={colorEficiencia} />
          <View style={estilos.fila}>
            <DatoSala titulo={`${ETIQUETAS_MP[referencia]} promedio`} valor={medicion(promedioReferencia, unidad)} color={colorEficiencia} />
            <DatoSala titulo="Línea base" valor={medicion(equipo.linea_base * 1000, unidad)} />
            <DatoSala titulo="Umbral máx." valor={medicion(umbralUg, unidad)} />
          </View>
          <View style={estilos.fila}>
            <DatoSala titulo="Eficiencia histórica total" valor={porcentaje(total)} />
          </View>
          <BarraDisponibilidadMp titulo="Disponibilidad del equipo" datos={datos?.disponibilidad} sala="completa" />
        </View>
      </View>
  );

  const camara = verCamara ? (
    <View style={[panel, { height: panoramica ? 180 : 160 }]} pointerEvents="none">
      <View style={[estilos.fila, { justifyContent: 'space-between' }]}>
        <Texto variante="cuerpoMedio">{demo ? 'Cámara' : 'Cámara en vivo'}</Texto>
        <Texto variante="secundario">Sala de control</Texto>
      </View>
      <View style={{ flex: 1, borderRadius: Radio.sm, overflow: 'hidden', backgroundColor: tema.surfaceAlt }}>
        <CamaraMp device={equipo.device_id} automatica compacta />
      </View>
    </View>
  ) : null;

  const tarjetas = (
    <View key="particulas" style={estilos.fila}>
      {campos.map((campo) => {
        const activo = particula === campo;
        const color = ColoresParticulasMp[campo];
        const lectura = equipo.ultima_lectura?.[campo];
        const estadoChip = estadoConcentracionMp(lectura, campo === referencia, equipo.linea_base);
        const colorLectura = estadoChip === 'Sobre umbral' ? paleta.alerta
          : estadoChip === 'En límite' ? tema.warning : estadoChip === 'Normal' ? paleta.normal : tema.text;
        return (
          <Pressable
            key={campo}
            accessibilityRole="button"
            accessibilityLabel={`Mostrar ${ETIQUETAS_MP[campo]}`}
            accessibilityState={{ selected: activo }}
            accessibilityValue={{ text: medicion(lectura, unidad) }}
            onPress={() => { setParticula(campo); setSeries([campo]); }}
            style={[panel, estilos.tarjetaParticula, activo && { borderColor: paleta.acento, backgroundColor: tema.infoSoft }]}
          >
            <Texto variante="rotulo" numberOfLines={1}>{ETIQUETAS_MP[campo]}{campo === referencia ? ' ●' : ''}</Texto>
            <Texto variante="destacado" numberOfLines={1} adjustsFontSizeToFit style={{ color: colorLectura, fontVariant: ['tabular-nums'] }}>
              {valorMp(lectura, unidad)}<Texto variante="secundario"> {unidad}</Texto>
            </Texto>
            <MiniGraficoMp lecturas={lecturas} particula={campo} color={color} alto={19} />
            <Texto variante="secundario" numberOfLines={2} adjustsFontSizeToFit>Prom. rango {medicion(datos?.promedios[campo], unidad)}</Texto>
          </Pressable>
        );
      })}
    </View>
  );

  const tendencia = (
    <View key="tendencia" style={panel}>
      <View style={[estilos.fila, { justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }]}>
        <Texto variante="cuerpoMedio">Tendencia del rango seleccionado</Texto>
        <View style={[estilos.fila, { alignItems: 'center' }]}>
          <SegmentosSala etiqueta="Rango rápido" opciones={RANGOS} activa={rangoRapido} elegir={(range) => aplicarConsulta({ range })} />
          <BotonIcono icono="calendar-outline" etiqueta="Rango personalizado" tamano={36} onPress={() => setEditandoRango(true)} fondo={rangoRapido ? tema.surfaceAlt : tema.infoSoft} />
        </View>
      </View>
      {!rangoRapido && 'from' in consulta ? <Texto variante="secundario">{fechaHoraLocalMp(consulta.from)} – {fechaHoraLocalMp(consulta.to)}</Texto> : null}
      {error ? <Texto variante="secundario">{error}</Texto> : cargando && !datos ? <Texto variante="secundario">Cargando lecturas…</Texto> : (
        <GraficoMp lecturas={lecturas} particula={particula} particulas={campos} unidad={unidad} umbralUg={umbralUg} soloActividad arrastreSala={arrastre} interactivo={{
          altoGrafico,
          visibles: series,
          referencia,
          alternar: (campo) => setSeries((visibles) => visibles.includes(campo) ? visibles.filter((visible) => visible !== campo) : [...visibles, campo]),
        }} />
      )}
    </View>
  );

  return (
    <View style={[estilos.pantalla, {
      backgroundColor: paleta.fondo,
      paddingTop: insets.top + Espacio.xs,
      paddingBottom: insets.bottom + Espacio.xs,
      paddingLeft: (insets.left ?? 0) + Espacio.xs,
      paddingRight: (insets.right ?? 0) + Espacio.xs,
    }]}>
      <View style={estilos.acciones}>
        <Boton titulo="Salir" icono="arrow-back-outline" variante="secundario" onPress={salir} />
        <View style={estilos.tituloSala}>
          <Texto variante="cuerpoMedio" numberOfLines={1} adjustsFontSizeToFit accessibilityRole="header">Sala de control</Texto>
        </View>
        <BotonIcono
          icono={horizontal ? 'phone-portrait-outline' : 'phone-landscape-outline'}
          etiqueta={horizontal ? 'Cambiar a vista vertical' : 'Cambiar a vista horizontal'}
          onPress={() => { restablecerZoom(); cambiarOrientacion(); }}
          tamano={TactilMinimo}
          fondo={tema.surface}
        />
      </View>
      <GestureDetector gesture={gestos}>
        <View testID="visor-sala" collapsable={false} style={estilos.visor} onLayout={medirVisor}>
          <Animated.View testID="tablero-sala" onLayout={medirTablero} style={[estilos.tablero, {
            width: anchoTablero,
            left: (visor.width - anchoTablero) / 2,
            top: (visor.height - altoTablero) / 2,
          }, transformacion]}>
            <BarraSala equipo={equipo} unidad={unidad} cambiarUnidad={cambiarUnidad} cargando={cargando} proximaActualizacion={proximaActualizacion} />
            <View testID="contenido-sala" style={{ flexDirection: panoramica ? 'row' : 'column', gap: Espacio.sm }}>
              <View style={{ flex: panoramica ? 1 : undefined, minWidth: 0, gap: Espacio.sm }}>
                {indicadores}
                {camara}
              </View>
              <View style={{ flex: panoramica ? 1.1 : undefined, minWidth: 0, gap: Espacio.sm }}>
                {tarjetas}
                {tendencia}
              </View>
            </View>
          </Animated.View>
        </View>
      </GestureDetector>
      {editandoRango ? <PanelRangoPersonalizadoMp
        horizontal={horizontal}
        aplicado={'from' in consulta ? consulta : null}
        cerrar={() => setEditandoRango(false)}
        guardar={(rango) => { aplicarConsulta(rango); setEditandoRango(false); }}
      /> : null}
    </View>
  );
}

function BarraSala({ equipo, unidad, cambiarUnidad, cargando, proximaActualizacion }: {
  equipo: EquipoMp; unidad: UnidadMp; cambiarUnidad: () => void; cargando: boolean; proximaActualizacion?: number | null;
}) {
  const tema = useTheme();
  const paleta = ColoresSalaMp[useEsquema()];
  const [ahora, setAhora] = useState(Date.now);
  useEffect(() => {
    const reloj = setInterval(() => setAhora(Date.now()), 1000);
    return () => clearInterval(reloj);
  }, []);
  const ultima = equipo.ultima_lectura?.sensor_timestamp;
  const estado = estadoEquipoMp(ultima, ahora);
  const color = estado === 'En línea' ? paleta.normal : estado === 'Desactualizado' ? tema.warning : paleta.alerta;
  const avance = proximaActualizacion ? Math.round(100 * Math.max(0, Math.min(1, 1 - (proximaActualizacion - ahora) / 60000))) : 0;
  const metadatos = [['Faena', equipo.faena], ['Punto', equipo.ubicacion], ['Partícula', ETIQUETAS_MP[equipo.particula_medida]], ['Línea base', medicion(equipo.linea_base * 1000, unidad)]]
    .filter(([, valor]) => valor);

  return (
    <View style={[estilos.panel, { borderColor: tema.border, backgroundColor: paleta.panel }]}>
      <View style={[estilos.fila, { alignItems: 'center', justifyContent: 'space-between' }]}>
        <View style={[estilos.fila, { flex: 1, alignItems: 'center', minWidth: 0 }]}>
          <View style={{ width: 10, height: 10, borderRadius: Radio.pill, backgroundColor: color }} />
          <View style={{ flex: 1 }}>
            <Texto variante="rotulo" style={{ color }}>{estado === 'Desactualizado' ? 'Señal desactualizada' : estado}</Texto>
            <Texto variante="cuerpoMedio" numberOfLines={2}>{equipo.nombre}</Texto>
            <Texto variante="secundario">{[equipo.numero_serie, equipo.device_id].filter(Boolean).join(' / ')}</Texto>
          </View>
        </View>
        <View style={estilos.reloj}>
          <Texto variante="rotulo">Último dato</Texto>
          <Texto variante="secundarioMedio">{haceCuanto(instanteMp(ultima))}</Texto>
        </View>
        <View style={estilos.reloj}>
          <Texto variante="destacado" style={{ fontVariant: ['tabular-nums'] }}>{horaLocalMp(ahora, true)}</Texto>
          <Texto variante="secundario">{fechaCortaMp(ahora)}</Texto>
        </View>
        <SegmentosSala etiqueta="Unidad de medida" opciones={UNIDADES} activa={unidad} elegir={(seleccion) => { if (seleccion !== unidad) cambiarUnidad(); }} />
      </View>
      {metadatos.length ? <View style={[estilos.fila, { flexWrap: 'wrap' }]}>
        {metadatos.map(([rotulo, valor]) => (
            <View key={rotulo} style={{ borderRadius: Radio.pill, paddingHorizontal: Espacio.sm, paddingVertical: Espacio.xs, backgroundColor: tema.surfaceAlt, borderWidth: 1, borderColor: tema.border, maxWidth: '100%' }}>
              <Texto variante="secundarioMedio"><Texto variante="secundario">{rotulo} </Texto>{valor}</Texto>
            </View>
          ))}
      </View> : null}
      <View accessibilityRole="progressbar" accessibilityLabel="Actualización automática cada 60 segundos" accessibilityValue={{ min: 0, max: 100, now: avance }} style={{ height: 3, borderRadius: Radio.pill, backgroundColor: tema.border, overflow: 'hidden' }}>
        <View style={{ height: '100%', width: `${cargando ? 100 : avance}%`, backgroundColor: paleta.acento }} />
      </View>
    </View>
  );
}

function DatoSala({ titulo, valor, color }: { titulo: string; valor: string; color?: string }) {
  const tema = useTheme();
  return (
    <View style={{ flex: 1, minWidth: 0, gap: 2, padding: Espacio.xs, borderRadius: Radio.sm, backgroundColor: tema.surfaceAlt, borderWidth: 1, borderColor: tema.border }}>
      <Texto variante="secundario">{titulo}</Texto>
      <Texto variante="secundarioMedio" style={[{ fontVariant: ['tabular-nums'] }, color ? { color } : undefined]}>{valor}</Texto>
    </View>
  );
}

function SegmentosSala({ etiqueta, opciones, activa, elegir }: {
  etiqueta: string; opciones: { clave: string; texto: string }[]; activa?: string; elegir: (clave: string) => void;
}) {
  const tema = useTheme();
  return (
    <View accessibilityLabel={etiqueta} style={{ flexDirection: 'row', borderWidth: 1, borderColor: tema.borderStrong, borderRadius: Radio.sm, overflow: 'hidden' }}>
      {opciones.map(({ clave, texto }, indice) => (
        <Pressable key={clave} accessibilityRole="button" accessibilityState={{ selected: activa === clave }} onPress={() => elegir(clave)}
          style={{ minHeight: 39, justifyContent: 'center', paddingHorizontal: Espacio.sm, borderLeftWidth: indice ? 1 : 0, borderColor: tema.border, backgroundColor: activa === clave ? tema.infoSoft : tema.surfaceAlt }}>
          <Texto variante="secundarioMedio" style={{ color: activa === clave ? tema.info : tema.text }}>{texto}</Texto>
        </Pressable>
      ))}
    </View>
  );
}

const estilos = StyleSheet.create({
  pantalla: { flex: 1, gap: Espacio.xs },
  acciones: { flexDirection: 'row', alignItems: 'center', gap: Espacio.sm },
  tituloSala: { flex: 1, alignItems: 'center', minWidth: 0 },
  visor: { flex: 1, overflow: 'hidden' },
  tablero: { position: 'absolute', gap: Espacio.sm },
  panel: { minWidth: 0, padding: Espacio.sm, gap: Espacio.xs, borderWidth: 1, borderRadius: Radio.md },
  fila: { flexDirection: 'row', gap: Espacio.xs },
  reloj: { alignItems: 'center' },
  tarjetaParticula: { flex: 1, gap: 2, padding: Espacio.xs, paddingHorizontal: Espacio.sm },
});
