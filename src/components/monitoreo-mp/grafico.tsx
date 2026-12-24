import { useId, useImperativeHandle, useMemo, useState, type Ref } from 'react';
import { Pressable, View } from 'react-native';
import type { usePanGesture } from 'react-native-gesture-handler';
import Svg, { Circle, Defs, G, Line, LinearGradient, Polygon, Polyline, Stop } from 'react-native-svg';

import { Boton } from '@/components/ui/boton';
import { SeleccionGraficoMp } from '@/components/monitoreo-mp/seleccion-grafico';
import { Texto } from '@/components/ui/texto';
import { ColoresParticulasMp, Espacio, Radio } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { eficienciaMp, ETIQUETAS_MP, fechaCortaMp, fechaHoraLocalMp, horaLocalMp, valorMp, type UnidadMp } from '@/lib/monitoreo-mp';
import type { LecturaMp, ParticulaMp } from '@/types';

/** Tendencia compacta para las tarjetas de partículas, sin unir intervalos sin datos. */
export function MiniGraficoMp({ lecturas, particula, color, alto = 42, aspecto }: {
  lecturas: LecturaMp[]; particula: ParticulaMp; color?: string; alto?: number; aspecto?: number;
}) {
  const tema = useTheme();
  let minimo = Infinity;
  let maximo = -Infinity;
  for (const lectura of lecturas) {
    const valor = lectura[particula];
    if (valor != null && Number.isFinite(Number(valor))) { minimo = Math.min(minimo, Number(valor)); maximo = Math.max(maximo, Number(valor)); }
  }
  if (!Number.isFinite(minimo)) return <Texto variante="secundario">Sin lecturas</Texto>;
  const tramos: string[][] = [];
  let tramo: string[] = [];
  const paso = Math.max(1, Math.floor(lecturas.length / 300));
  lecturas.forEach((lectura, indice) => {
    const valor = lectura[particula];
    if (valor == null || !Number.isFinite(Number(valor))) {
      if (tramo.length) tramos.push(tramo);
      tramo = [];
    } else if (indice % paso === 0 || indice === lecturas.length - 1 || !tramo.length) {
      const x = lecturas.length > 1 ? indice * 100 / (lecturas.length - 1) : 50;
      const y = 38 - (minimo === maximo ? 18 : (Number(valor) - minimo) / (maximo - minimo) * 36);
      tramo.push(`${x},${y}`);
    }
  });
  if (tramo.length) tramos.push(tramo);
  const grafico = <Svg accessible={false} height={aspecto ? '100%' : alto} width="100%" viewBox="0 0 100 40" preserveAspectRatio="none">
    {tramos.map((puntos, indice) => (
      <G key={indice}>
        {color && puntos.length > 1 ? <Polygon points={`${puntos[0].split(',')[0]},40 ${puntos.join(' ')} ${puntos[puntos.length - 1].split(',')[0]},40`} fill={color} opacity={0.13} /> : null}
        <Polyline points={puntos.length === 1 ? `${puntos[0]} ${puntos[0]}` : puntos.join(' ')} fill="none" stroke={color ?? tema.tint} strokeWidth={1.5} />
      </G>
    ))}
  </Svg>;
  return aspecto ? <View style={{ width: '100%', aspectRatio: aspecto }}>{grafico}</View> : grafico;
}

const ANCHO = 300;
const ALTO = 132;
const BASE = ALTO - 6;
const MARCAS = [1, 0.5, 0];
const xPunto = (indice: number, total: number) => total > 1 ? indice * ANCHO / (total - 1) : ANCHO / 2;
const yPunto = (valor: number, techo: number) => BASE - (valor / techo) * (ALTO - 12);

export type ControlGraficoMp = { limpiarSeleccion: () => void };

function tramosGrafico(valores: (number | null)[], techo: number) {
  const tramos: { x: number; y: number }[][] = [[]];
  valores.forEach((valor, indice) => {
    const tramo = tramos[tramos.length - 1];
    if (valor != null) tramo.push({ x: xPunto(indice, valores.length), y: yPunto(valor, techo) });
    else if (tramo.length) tramos.push([]);
  });
  return tramos.filter((tramo) => tramo.length > 0).map((tramo) => ({
    inicio: tramo[0], fin: tramo[tramo.length - 1], unico: tramo.length === 1,
    puntos: tramo.map(({ x, y }) => `${x},${y}`).join(' '),
  }));
}

/** La partícula principal se destaca como en el tablero web. Los huecos siguen visibles. */
export function GraficoMp({ lecturas, particula, particulas, unidad, umbralUg, soloActividad = false, interactivo, arrastreSala, resumen, ref }: {
  lecturas: LecturaMp[];
  particula: ParticulaMp;
  particulas?: ParticulaMp[];
  unidad: UnidadMp;
  umbralUg?: number;
  soloActividad?: boolean;
  interactivo?: { altoGrafico: number; visibles: ParticulaMp[]; referencia: ParticulaMp; alternar: (campo: ParticulaMp) => void };
  arrastreSala?: ReturnType<typeof usePanGesture>;
  resumen?: { lineaBaseMg: number | null };
  ref?: Ref<ControlGraficoMp>;
}) {
  const tema = useTheme();
  const idArea = `area-mp-${useId().replace(/[^a-z0-9-]/gi, '')}`;
  const [anchoVista, setAnchoVista] = useState(0);
  const [seleccion, setSeleccion] = useState<number | null>(null);
  const [verUmbral, setVerUmbral] = useState(true);
  useImperativeHandle(ref, () => ({ limpiarSeleccion: () => setSeleccion(null) }), []);
  const umbral = umbralUg != null && Number.isFinite(umbralUg) && umbralUg > 0 ? umbralUg : null;
  const seriesVisibles = interactivo?.visibles;
  const esResumen = resumen != null;
  const lineaBase = resumen?.lineaBaseMg;
  const { series, techo, hayDatos, valoresEficiencia, tramosEficiencia } = useMemo(() => {
    const campos = particulas?.length ? particulas : [particula];
    const visibles = new Set(campos.filter((campo) => !seriesVisibles || seriesVisibles.includes(campo)));
    const orden = visibles.delete(particula) ? [particula, ...visibles] : [...visibles];
    const actividad = soloActividad ? lecturas.map((lectura) =>
      Object.keys(ETIQUETAS_MP).some((p) => Number(lectura[p as ParticulaMp]) > 0)) : null;
    let maximo = 0;
    let hayDatos = false;
    const valoresPorSerie = orden.map((campo) => ({
      campo,
      valores: lecturas.map((lectura, indice) => {
        const valor = lectura[campo];
        if (valor == null || !Number.isFinite(Number(valor)) || actividad?.[indice] === false) return null;
        hayDatos = true;
        maximo = Math.max(maximo, Number(valor));
        return Number(valor);
      }),
    }));
    const techo = (Math.max(maximo, verUmbral ? umbral ?? 0 : 0) || 1) * (esResumen ? 1.1 : 1);
    const series = valoresPorSerie.map(({ campo, valores }) => ({ campo, valores, tramos: tramosGrafico(valores, techo) }));
    const valoresEficiencia = lineaBase == null ? [] : (valoresPorSerie.find(({ campo }) => campo === particula)?.valores ?? [])
      .map((valor) => eficienciaMp(valor, lineaBase));
    const tramosEficiencia = tramosGrafico(valoresEficiencia, 100);
    return { series, techo, hayDatos, valoresEficiencia, tramosEficiencia };
  }, [lecturas, particula, particulas, soloActividad, umbral, verUmbral, seriesVisibles, esResumen, lineaBase]);

  if (!interactivo && !esResumen && !hayDatos) return <Texto variante="secundario">Sin lecturas en el rango.</Texto>;
  const colores = interactivo ? series.map(({ campo }) => ColoresParticulasMp[campo]) : [tema.info, tema.danger, tema.tint, tema.warning, tema.neutral];
  const dibujar = hayDatos || Boolean(interactivo && umbral != null && verUmbral && lecturas.length > 0);
  const altoGrafico = interactivo?.altoGrafico ?? 140;
  const activo = seleccion != null && lecturas[seleccion] ? seleccion : null;
  const lecturaActiva = activo != null ? lecturas[activo] : null;
  const posicionCursor = activo != null ? xPunto(activo, lecturas.length) : null;
  const marcasTiempo = [...new Set([0, Math.floor((lecturas.length - 1) / 2), lecturas.length - 1])];
  const variosDias = Boolean((interactivo || esResumen) && fechaCortaMp(lecturas[0]?.sensor_timestamp) !== fechaCortaMp(lecturas.at(-1)?.sensor_timestamp));
  const conEficiencia = lineaBase != null;
  return (
    <View style={{ gap: interactivo || esResumen ? Espacio.xs : Espacio.sm }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: Espacio.sm }}>
        {interactivo ? (particulas?.length ? particulas : [particula]).map((campo) => (
          <SerieGrafico key={campo} etiqueta={ETIQUETAS_MP[campo]} color={ColoresParticulasMp[campo]} activa={interactivo.visibles.includes(campo)} alternar={() => interactivo.alternar(campo)} />
        )) : series.map(({ campo }, indice) => (
          <Texto key={campo} variante="secundarioMedio" style={{ color: colores[indice] }}>
            {indice === 0 ? '━' : '┄'} {ETIQUETAS_MP[campo]}
          </Texto>
        ))}
        <Texto variante="secundario">{unidad}</Texto>
        {conEficiencia ? <Texto variante="secundarioMedio" style={{ color: tema.success }}>━ Eficiencia (%)</Texto> : null}
        {interactivo && umbral != null ? (
          <SerieGrafico etiqueta={`Umbral ${ETIQUETAS_MP[interactivo.referencia]} (E≥80%)`} color={tema.warning} activa={verUmbral} alternar={() => setVerUmbral(!verUmbral)} />
        ) : umbral != null && !esResumen ? (
          <Boton
            titulo={verUmbral ? 'Ocultar umbral' : 'Mostrar umbral'}
            tamano="compacto"
            variante="secundario"
            onPress={() => setVerUmbral(!verUmbral)}
          />
        ) : null}
        {esResumen && umbral != null ? <Texto variante="secundarioMedio" style={{ color: tema.warning }}>┄ Umbral {ETIQUETAS_MP[particula]}: {valorMp(umbral, unidad)} {unidad}</Texto> : null}
      </View>
      {!interactivo && !esResumen && verUmbral && umbral != null ? <Texto variante="secundario" style={{ color: tema.warning }}>┄ Umbral · {valorMp(umbral, unidad)} {unidad}</Texto> : null}
      {dibujar ? <View style={{ flexDirection: 'row', gap: Espacio.xs }}>
        <View style={{ justifyContent: 'space-between', alignItems: 'flex-end', height: altoGrafico }}>
              {MARCAS.map((marca) => <Texto key={marca} variante="secundario" style={esResumen ? { fontSize: 11 } : undefined}>{valorMp(techo * marca, unidad)}</Texto>)}
        </View>
        <View style={{ flex: 1 }}>
          <View testID="area-grafico-mp" style={{ height: altoGrafico }} onLayout={(evento) => setAnchoVista(evento.nativeEvent.layout.width)}
            onTouchStart={esResumen ? (evento) => evento.stopPropagation() : undefined}>
          <Svg height={altoGrafico} width="100%" viewBox={`0 0 ${ANCHO} ${ALTO}`} preserveAspectRatio="none">
            <Defs>
              <LinearGradient id={idArea} x1="0%" y1="0%" x2="0%" y2="100%">
                <Stop offset="0" stopColor={colores[0] ?? tema.tint} stopOpacity={0.24} />
                <Stop offset="1" stopColor={colores[0] ?? tema.tint} stopOpacity={0.04} />
              </LinearGradient>
            </Defs>
            {MARCAS.map((marca) => {
              const y = yPunto(techo * marca, techo);
              return <Line key={marca} x1={0} x2={ANCHO} y1={y} y2={y} stroke={tema.borderStrong} strokeWidth={0.75} strokeDasharray={marca ? '3 3' : undefined} />;
            })}
            {series.map(({ campo, tramos }, indice) => tramos.map((tramo, tramoIndice) => {
              const clave = `${campo}-${tramoIndice}`;
              const color = colores[indice];
              if (tramo.unico) return <Circle key={clave} cx={tramo.inicio.x} cy={tramo.inicio.y} r={2.5} fill={color} />;
              return (
                <G key={clave}>
                  {indice === 0 ? <Polygon points={`${tramo.inicio.x},${BASE} ${tramo.puntos} ${tramo.fin.x},${BASE}`} fill={`url(#${idArea})`} /> : null}
                    <Polyline points={tramo.puntos} fill="none" stroke={color} strokeWidth={indice === 0 ? 2.2 : 1.7} strokeDasharray={(interactivo ? campo === 'tsp_average' : indice > 0) ? '5 3' : undefined} />
                </G>
              );
            }))}
            {verUmbral && umbral != null ? <Line testID={esResumen ? `umbral-${particula}` : undefined} x1={0} x2={ANCHO} y1={yPunto(umbral, techo)} y2={yPunto(umbral, techo)} stroke={tema.warning} strokeWidth={1.5} strokeDasharray="6 4" /> : null}
            {conEficiencia ? <G testID="curva-eficiencia-mp">
              {tramosEficiencia.map((tramo, indice) => tramo.unico
                ? <Circle key={indice} cx={tramo.inicio.x} cy={tramo.inicio.y} r={2.5} fill={tema.success} />
                : <Polyline key={indice} points={tramo.puntos} fill="none" stroke={tema.success} strokeWidth={2} />)}
            </G> : null}
            {!esResumen && posicionCursor != null ? <Line x1={posicionCursor} x2={posicionCursor} y1={6} y2={BASE} stroke={tema.textSecondary} strokeDasharray="3 3" /> : null}
          </Svg>
          {esResumen && posicionCursor != null ? (
            <View testID="cursor-seleccion-mp" pointerEvents="none" style={{ position: 'absolute', top: 6, left: `${posicionCursor / ANCHO * 100}%`, transform: [{ translateX: -1 }], width: 2 }}>
              <Svg width={2} height={altoGrafico - 12} accessible={false}>
                <Line x1={1} x2={1} y1={0} y2={altoGrafico - 12} stroke={tema.text} strokeWidth={2} strokeDasharray="5 3" />
              </Svg>
            </View>
          ) : null}
          <SeleccionGraficoMp
            etiqueta="Gráfico de concentración"
            acciones={[{ name: 'increment', label: 'Siguiente lectura' }, { name: 'decrement', label: 'Lectura anterior' }]}
            alAccion={(evento) => setSeleccion((previa) => Math.max(0, Math.min(lecturas.length - 1, previa == null ? 0 : previa + (evento.nativeEvent.actionName === 'increment' ? 1 : -1))))}
            seleccionar={(x) => {
              if (anchoVista > 0 && Number.isFinite(x)) setSeleccion(Math.max(0, Math.min(lecturas.length - 1, Math.round(x / anchoVista * (lecturas.length - 1)))));
            }}
            arrastreSala={arrastreSala}
          />
          {(interactivo || esResumen) && lecturaActiva && activo != null && series.length ? (
            <View pointerEvents="none" accessibilityLiveRegion="polite" style={{ position: 'absolute', top: 2, ...(esResumen && posicionCursor != null && posicionCursor > ANCHO / 2 ? { left: 2 } : { right: 2 }), padding: Espacio.xs, backgroundColor: tema.surface, borderWidth: 1, borderColor: tema.border, borderRadius: Radio.sm }}>
              <Texto variante="secundario">{fechaHoraLocalMp(lecturaActiva.sensor_timestamp, true)}</Texto>
              <Texto variante="secundarioMedio">{series.map(({ campo, valores }) => `${ETIQUETAS_MP[campo]} ${valorMp(valores[activo], unidad)}`).join(' · ')} {unidad}</Texto>
              {conEficiencia ? <Texto variante="secundarioMedio" style={{ color: tema.success }}>Eficiencia: {valoresEficiencia[activo] == null ? '—' : `${valoresEficiencia[activo].toLocaleString('es-CL', { maximumFractionDigits: 1 })}%`}</Texto> : null}
            </View>
          ) : null}
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: Espacio.xs }}>
            {marcasTiempo.map((indice) => {
              const fecha = lecturas[indice].sensor_timestamp;
              const hora = horaLocalMp(fecha);
              const etiqueta = variosDias && hora !== '—' ? `${fechaCortaMp(fecha).slice(0, 5)} ${hora}` : hora;
              return <Texto key={indice} variante="secundario" style={esResumen ? { fontSize: 11, flexShrink: 1 } : undefined}>{etiqueta}</Texto>;
            })}
          </View>
        </View>
        {conEficiencia ? <View style={{ justifyContent: 'space-between', height: altoGrafico }}>
          {MARCAS.map((marca) => <Texto key={marca} variante="secundario" style={{ color: tema.success, fontSize: 11 }}>{marca * 100}%</Texto>)}
        </View> : null}
      </View> : <Texto variante="secundario">{interactivo && lecturas.length && !seriesVisibles?.length ? 'Seleccione una serie en la leyenda.' : 'Sin lecturas en el rango.'}</Texto>}
      {!interactivo && !esResumen && lecturaActiva && activo != null ? (
        <View accessibilityLiveRegion="polite" style={{ gap: Espacio.xs }}>
          <Texto variante="secundario">{fechaHoraLocalMp(lecturaActiva.sensor_timestamp, true)}</Texto>
          <Texto variante="cuerpoMedio">
            {series.map(({ campo, valores }) => `${ETIQUETAS_MP[campo]} ${valorMp(valores[activo], unidad)}`).join(' · ')} {unidad}
          </Texto>
        </View>
      ) : null}
    </View>
  );
}

function SerieGrafico({ etiqueta, color, activa, alternar }: {
  etiqueta: string; color: string; activa: boolean; alternar: () => void;
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Serie ${etiqueta}`} accessibilityState={{ selected: activa }} onPress={alternar}
      style={{ flexDirection: 'row', alignItems: 'center', minHeight: 24, gap: Espacio.xs, opacity: activa ? 1 : 0.48 }}>
      <View style={{ width: 8, height: 8, borderRadius: Radio.pill, backgroundColor: color }} />
      <Texto variante="secundarioMedio">{etiqueta}</Texto>
    </Pressable>
  );
}
