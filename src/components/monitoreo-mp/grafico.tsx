import { useId, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Circle, Defs, G, Line, LinearGradient, Polygon, Polyline, Stop } from 'react-native-svg';

import { Boton } from '@/components/ui/boton';
import { Texto } from '@/components/ui/texto';
import { Espacio } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { ETIQUETAS_MP, valorMp, type UnidadMp } from '@/lib/monitoreo-mp';
import type { LecturaMp, ParticulaMp } from '@/types';

/** Tendencia compacta para las tarjetas de partículas, sin unir intervalos sin datos. */
export function MiniGraficoMp({ lecturas, particula }: { lecturas: LecturaMp[]; particula: ParticulaMp }) {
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
  return <Svg accessible={false} height={42} width="100%" viewBox="0 0 100 40" preserveAspectRatio="none">
    {tramos.map((puntos, indice) => <Polyline key={indice} points={puntos.length === 1 ? `${puntos[0]} ${puntos[0]}` : puntos.join(' ')} fill="none" stroke={tema.tint} strokeWidth={1.5} />)}
  </Svg>;
}

const ANCHO = 300;
const ALTO = 132;
const BASE = ALTO - 6;
const MARCAS = [1, 0.5, 0];
const xPunto = (indice: number, total: number) => total > 1 ? indice * ANCHO / (total - 1) : ANCHO / 2;
const yPunto = (valor: number, techo: number) => BASE - (valor / techo) * (ALTO - 12);

/** La partícula principal se destaca como en el tablero web. Los huecos siguen visibles. */
export function GraficoMp({ lecturas, particula, particulas, unidad, umbralUg, soloActividad = false }: {
  lecturas: LecturaMp[];
  particula: ParticulaMp;
  particulas?: ParticulaMp[];
  unidad: UnidadMp;
  umbralUg?: number;
  soloActividad?: boolean;
}) {
  const tema = useTheme();
  const idArea = `area-mp-${useId().replace(/[^a-z0-9-]/gi, '')}`;
  const [anchoVista, setAnchoVista] = useState(0);
  const [seleccion, setSeleccion] = useState<number | null>(null);
  const [verUmbral, setVerUmbral] = useState(true);
  const umbral = umbralUg != null && Number.isFinite(umbralUg) && umbralUg > 0 ? umbralUg : null;
  const { series, techo, hayDatos } = useMemo(() => {
    const campos = particulas?.length ? particulas : [particula];
    const visibles = new Set(campos);
    if (visibles.has(particula)) {
      visibles.delete(particula);
    }
    const orden = campos.includes(particula) ? [particula, ...visibles] : [...visibles];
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
    const techo = Math.max(maximo, verUmbral ? umbral ?? 0 : 0) || 1;
    const series = valoresPorSerie.map(({ campo, valores }) => {
      const tramos: { x: number; y: number }[][] = [[]];
      valores.forEach((valor, indice) => {
        const tramo = tramos[tramos.length - 1];
        if (valor != null) tramo.push({ x: xPunto(indice, valores.length), y: yPunto(valor, techo) });
        else if (tramo.length) tramos.push([]);
      });
      return { campo, valores, tramos: tramos.filter((tramo) => tramo.length > 0) };
    });
    return { series, techo, hayDatos };
  }, [lecturas, particula, particulas, soloActividad, umbral, verUmbral]);

  if (!hayDatos) return <Texto variante="secundario">Sin lecturas en el rango.</Texto>;
  const colores = [tema.info, tema.danger, tema.tint, tema.warning, tema.neutral];
  const activo = seleccion != null && lecturas[seleccion] ? seleccion : null;
  const lecturaActiva = activo != null ? lecturas[activo] : null;
  const marcasTiempo = [...new Set([0, Math.floor((lecturas.length - 1) / 2), lecturas.length - 1])];
  return (
    <View style={{ gap: Espacio.sm }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: Espacio.sm }}>
        {series.map(({ campo }, indice) => (
          <Texto key={campo} variante="secundarioMedio" style={{ color: colores[indice] }}>
            {indice === 0 ? '━' : '┄'} {ETIQUETAS_MP[campo]}
          </Texto>
        ))}
        <Texto variante="secundario">{unidad}</Texto>
        {umbral != null ? (
          <Boton
            titulo={verUmbral ? 'Ocultar umbral' : 'Mostrar umbral'}
            tamano="compacto"
            variante="secundario"
            onPress={() => setVerUmbral(!verUmbral)}
          />
        ) : null}
      </View>
      {verUmbral && umbral != null ? <Texto variante="secundario" style={{ color: tema.warning }}>┄ Umbral · {valorMp(umbral, unidad)} {unidad}</Texto> : null}
      <View style={{ flexDirection: 'row', gap: Espacio.xs }}>
        <View style={{ justifyContent: 'space-between', alignItems: 'flex-end', height: 140 }}>
          {MARCAS.map((marca) => <Texto key={marca} variante="secundario">{valorMp(techo * marca, unidad)}</Texto>)}
        </View>
        <View style={{ flex: 1 }} onLayout={(evento) => setAnchoVista(evento.nativeEvent.layout.width)}>
          <Svg height={140} width="100%" viewBox={`0 0 ${ANCHO} ${ALTO}`} preserveAspectRatio="none">
            <Defs>
              <LinearGradient id={idArea} x1="0%" y1="0%" x2="0%" y2="100%">
                <Stop offset="0" stopColor={colores[0]} stopOpacity={0.24} />
                <Stop offset="1" stopColor={colores[0]} stopOpacity={0.04} />
              </LinearGradient>
            </Defs>
            {MARCAS.map((marca) => {
              const y = yPunto(techo * marca, techo);
              return <Line key={marca} x1={0} x2={ANCHO} y1={y} y2={y} stroke={tema.borderStrong} strokeWidth={0.75} strokeDasharray={marca ? '3 3' : undefined} />;
            })}
            {series.map(({ campo, tramos }, indice) => tramos.map((tramo, tramoIndice) => {
              const clave = `${campo}-${tramoIndice}`;
              const color = colores[indice];
              if (tramo.length === 1) return <Circle key={clave} cx={tramo[0].x} cy={tramo[0].y} r={2.5} fill={color} />;
              const puntos = tramo.map(({ x, y }) => `${x},${y}`).join(' ');
              return (
                <G key={clave}>
                  {indice === 0 ? <Polygon points={`${tramo[0].x},${BASE} ${puntos} ${tramo[tramo.length - 1].x},${BASE}`} fill={`url(#${idArea})`} /> : null}
                  <Polyline points={puntos} fill="none" stroke={color} strokeWidth={indice === 0 ? 2.2 : 1.7} strokeDasharray={indice > 0 ? '5 3' : undefined} />
                </G>
              );
            }))}
            {verUmbral && umbral != null ? <Line x1={0} x2={ANCHO} y1={yPunto(umbral, techo)} y2={yPunto(umbral, techo)} stroke={tema.warning} strokeWidth={1.5} strokeDasharray="6 4" /> : null}
            {activo != null ? <Line x1={xPunto(activo, lecturas.length)} x2={xPunto(activo, lecturas.length)} y1={6} y2={BASE} stroke={tema.textSecondary} strokeDasharray="3 3" /> : null}
          </Svg>
          <Pressable
            accessibilityRole="adjustable"
            accessibilityLabel="Gráfico de concentración"
            accessibilityHint="Toque un punto para consultar las lecturas."
            accessibilityActions={[{ name: 'increment', label: 'Siguiente lectura' }, { name: 'decrement', label: 'Lectura anterior' }]}
            onAccessibilityAction={(evento) => setSeleccion((previa) => Math.max(0, Math.min(lecturas.length - 1, (previa ?? 0) + (evento.nativeEvent.actionName === 'increment' ? 1 : -1))))}
            onPress={(evento) => {
              if (anchoVista > 0) setSeleccion(Math.max(0, Math.min(lecturas.length - 1, Math.round(evento.nativeEvent.locationX / anchoVista * (lecturas.length - 1)))));
            }}
            style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 140 }}
          />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: Espacio.xs }}>
            {marcasTiempo.map((indice) => {
              const fecha = lecturas[indice].sensor_timestamp;
              return <Texto key={indice} variante="secundario">{fecha ? new Date(fecha).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' }) : '—'}</Texto>;
            })}
          </View>
        </View>
      </View>
      {lecturaActiva && activo != null ? (
        <View accessibilityLiveRegion="polite" style={{ gap: Espacio.xs }}>
          <Texto variante="secundario">{lecturaActiva.sensor_timestamp ? new Date(lecturaActiva.sensor_timestamp).toLocaleString('es-CL') : '—'}</Texto>
          <Texto variante="cuerpoMedio">
            {series.map(({ campo, valores }) => `${ETIQUETAS_MP[campo]} ${valorMp(valores[activo], unidad)}`).join(' · ')} {unidad}
          </Texto>
        </View>
      ) : null}
    </View>
  );
}
