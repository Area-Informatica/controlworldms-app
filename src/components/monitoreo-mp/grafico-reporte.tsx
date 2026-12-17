import { View } from 'react-native';
import Svg, { Circle, Line, Polyline, Rect } from 'react-native-svg';

import { Texto } from '@/components/ui/texto';
import { Espacio } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type Punto = { fecha: string; concentracion: number | null | undefined; eficiencia: number | null | undefined };

export function GraficoReporteMp({ puntos, barras }: { puntos: Punto[]; barras: boolean }) {
  const tema = useTheme();
  const ancho = 300; const alto = 120;
  const techo = puntos.reduce((max, p) => Math.max(max, p.concentracion ?? 0), 0) || 1;
  const x = (i: number) => (i + 0.5) * ancho / Math.max(1, puntos.length);
  const y = (valor: number, max: number) => alto - 4 - Math.max(0, Math.min(1, valor / max)) * (alto - 8);
  const trazos = (campo: 'concentracion' | 'eficiencia', escala: number, color: string) => {
    const grupos: { x: number; y: number }[][] = [[]];
    puntos.forEach((p, i) => {
      const valor = p[campo];
      if (valor == null || !Number.isFinite(Number(valor))) { if (grupos[grupos.length - 1].length) grupos.push([]); return; }
      grupos[grupos.length - 1].push({ x: x(i), y: y(Number(valor), escala) });
    });
    return grupos.filter((grupo) => grupo.length > 0).map((grupo, indice) => (
      grupo.length === 1
        ? <Circle key={`${campo}-${indice}`} cx={grupo[0].x} cy={grupo[0].y} r={2.6} fill={color} />
        : <Polyline key={`${campo}-${indice}`} points={grupo.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke={color} strokeWidth={2} />
    ));
  };
  if (!puntos.some((p) => p.concentracion != null || p.eficiencia != null)) {
    return <Texto variante="secundario">Sin lecturas en el período.</Texto>;
  }
  const meses = puntos.length > 7;
  const diasVisibles = meses ? new Set([0, 6, 13, 20, puntos.length - 1]) : new Set(puntos.map((_, indice) => indice));
  return <View style={{ gap: Espacio.sm }} accessible accessibilityLabel="Gráfico de concentración y eficiencia. Los valores detallados se encuentran en la lista por día.">
    <View style={{ flexDirection: 'row', gap: Espacio.xs }}>
      <View style={{ height: 145, justifyContent: 'space-between', alignItems: 'flex-end' }}>
        {[techo, techo / 2, 0].map((valor, indice) => <Texto key={indice} variante="secundario">{valor.toLocaleString('es-CL', { maximumFractionDigits: 3 })}</Texto>)}
      </View>
      <View style={{ flex: 1 }}>
        <Svg width="100%" height={145} viewBox={`0 0 ${ancho} ${alto}`} preserveAspectRatio="none">
          {[0, 50, 100].map((valor) => <Line key={valor} x1={0} y1={y(valor, 100)} x2={ancho} y2={y(valor, 100)} stroke={tema.borderStrong} strokeWidth={0.75} strokeDasharray={valor ? '3 3' : undefined} />)}
          {barras ? puntos.map((p, i) => p.concentracion == null ? null : <Rect key={p.fecha} x={x(i) - Math.min(8, ancho / puntos.length * 0.32)} y={y(p.concentracion, techo) - (p.concentracion === 0 ? 1 : 0)} width={Math.min(16, ancho / puntos.length * 0.64)} height={Math.max(1, alto - 4 - y(p.concentracion, techo))} fill={tema.info} />) : trazos('concentracion', techo, tema.info)}
          {trazos('eficiencia', 100, tema.danger)}
        </Svg>
        <View style={{ height: 20 }}>
          {puntos.map((p, indice) => diasVisibles.has(indice) ? (
            <Texto key={p.fecha} variante="secundario" style={{ position: 'absolute', left: `${100 * x(indice) / ancho}%`, width: 22, marginLeft: -11, textAlign: 'center' }}>
              {p.fecha.slice(-2)}
            </Texto>
          ) : null)}
        </View>
      </View>
      <View style={{ height: 145, justifyContent: 'space-between', alignItems: 'flex-end' }}>
        {['100%', '50%', '0%'].map((valor) => <Texto key={valor} variante="secundario">{valor}</Texto>)}
      </View>
    </View>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Espacio.md }}>
      <Texto variante="secundario" style={{ color: tema.info }}>Concentración (mg/m³)</Texto>
      <Texto variante="secundario" style={{ color: tema.danger }}>Eficiencia</Texto>
    </View>
  </View>;
}
