import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect } from 'react-native-svg';

import { Texto } from '@/components/ui/texto';
import { SeleccionGraficoMp } from '@/components/monitoreo-mp/seleccion-grafico';
import { Espacio, Radio } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { mgEnUnidadMp, type UnidadMp } from '@/lib/monitoreo-mp';

type Punto = {
  fecha: string;
  etiqueta: string;
  concentracion: number | null | undefined;
  eficiencia: number | null | undefined;
};
type Coordenada = { x: number; y: number };

const DIVISIONES = [0, 0.25, 0.5, 0.75, 1];
const BORDE = 9;

function tieneDato(valor: number | null | undefined): valor is number {
  return valor != null && Number.isFinite(valor);
}

function numero(valor: number, decimales: number) {
  return valor.toLocaleString('es-CL', { maximumFractionDigits: decimales });
}

function escalaConcentracion(maximo: number) {
  if (maximo <= 0) return 1;
  const paso = maximo / 4;
  const magnitud = 10 ** Math.floor(Math.log10(paso));
  const multiplo = [1, 2, 2.5, 5, 10].find((valor) => valor * magnitud >= paso) ?? 10;
  return 4 * magnitud * multiplo;
}

function curva(puntos: Coordenada[]) {
  if (puntos.length < 2) return '';
  let camino = `M ${puntos[0].x} ${puntos[0].y}`;
  for (let i = 1; i < puntos.length; i++) {
    const anterior = puntos[i - 1];
    const actual = puntos[i];
    const distancia = (actual.x - anterior.x) * 0.35;
    camino += ` C ${anterior.x + distancia} ${anterior.y} ${actual.x - distancia} ${actual.y} ${actual.x} ${actual.y}`;
  }
  return camino;
}

export function GraficoReporteMp({ puntos, barras, particula, periodo, unidad }: {
  puntos: Punto[]; barras: boolean; particula: string; periodo: 'día' | 'noche' | 'mensual'; unidad: UnidadMp;
}) {
  const tema = useTheme();
  const [ancho, setAncho] = useState(240);
  const [fechaActiva, setFechaActiva] = useState<string | null>(null);
  const mensual = periodo === 'mensual';
  const alto = mensual ? 224 : 200;
  const maximo = puntos.reduce((max, p) => Math.max(max, p.concentracion ?? 0), 0);
  const techo = escalaConcentracion(maximo);
  const decimales = Math.min(4, Math.max(2, Math.ceil(-Math.log10(mgEnUnidadMp(techo / 4, unidad) ?? 1))));
  const anchoEje = Math.max(47, numero(mgEnUnidadMp(techo, unidad) ?? 0, decimales).length * 7 + 5);
  const intervalo = ancho / Math.max(1, puntos.length);
  const x = (i: number) => (i + 0.5) * intervalo;
  const y = (fraccion: number) => alto - BORDE - Math.max(0, Math.min(1, fraccion)) * (alto - 2 * BORDE);
  const anchoBarra = Math.min(mensual ? 20 : 33, intervalo * 0.68);
  const indiceActivo = puntos.findIndex((p) => p.fecha === fechaActiva);
  const activo = puntos[indiceActivo];

  function seleccionar(indice: number) {
    const punto = puntos[Math.max(0, Math.min(puntos.length - 1, indice))];
    if (punto) setFechaActiva(punto.fecha);
  }

  const eficiencia: Coordenada[] = [];
  const concentracion: Coordenada[][] = [[]];
  puntos.forEach((punto, i) => {
    if (tieneDato(punto.eficiencia)) eficiencia.push({ x: x(i), y: y(punto.eficiencia / 100) });
    const tramo = concentracion[concentracion.length - 1];
    if (tieneDato(punto.concentracion)) tramo.push({ x: x(i), y: y(punto.concentracion / techo) });
    else if (tramo.length) concentracion.push([]);
  });
  const sinLecturas = !concentracion.some((tramo) => tramo.length) && !eficiencia.length;
  const salto = mensual ? Math.max(1, Math.ceil(puntos.length / Math.max(2, Math.floor(ancho / 34)))) : 1;

  return (
    <View style={{ gap: Espacio.sm }}>
      <View style={estilos.leyenda}>
        <View style={[estilos.muestra, { backgroundColor: tema.info, height: barras ? 9 : 3 }]} />
        <Texto variante="secundario">{particula} · {unidad}</Texto>
        <View style={{ flex: 1 }} />
        <View style={[estilos.muestra, { backgroundColor: tema.danger, height: 3 }]} />
        <Texto variante="secundario">{mensual ? 'Eficiencia' : 'Mitigación'} · %</Texto>
      </View>
      {sinLecturas ? <Texto variante="secundario">Sin lecturas en el período.</Texto> : (
        <>
          <View style={{ flexDirection: 'row', gap: Espacio.xs }}>
            <View style={[estilos.eje, { height: alto, width: anchoEje }]} pointerEvents="none">
              {DIVISIONES.map((marca) => <Texto key={marca} variante="secundario" style={[estilos.tick, { top: y(marca) - 9 }]}>{numero(mgEnUnidadMp(techo * marca, unidad) ?? 0, decimales)}</Texto>)}
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <View testID="area-grafico-reporte-mp" style={{ height: alto }} onLayout={(evento) => {
                const dimension = evento.nativeEvent.layout.width;
                if (dimension > 0) setAncho(dimension);
              }}>
                <Svg accessible={false} width="100%" height={alto}>
                  {DIVISIONES.map((marca) => <Line key={marca} x1={0} y1={y(marca)} x2={ancho} y2={y(marca)} stroke={tema.borderStrong} strokeWidth={1} />)}
                  <Line x1={0} y1={BORDE} x2={0} y2={alto - BORDE} stroke={tema.borderStrong} strokeWidth={1} />
                  <Line x1={ancho - 0.5} y1={BORDE} x2={ancho - 0.5} y2={alto - BORDE} stroke={tema.borderStrong} strokeWidth={1} />
                  {barras ? puntos.map((p, i) => {
                    if (!tieneDato(p.concentracion)) return null;
                    const base = y(0);
                    const altura = Math.max(1, base - y(p.concentracion / techo));
                    return <Rect key={p.fecha} x={x(i) - anchoBarra / 2} y={base - altura} width={anchoBarra} height={altura}
                      rx={Math.min(4, altura / 2)} fill={tema.info} opacity={indiceActivo === i ? 1 : 0.82} />;
                  }) : concentracion.map((tramo, i) => <SerieReporte key={i} puntos={tramo} color={tema.info} />)}
                  <SerieReporte puntos={eficiencia} color={tema.danger} />
                  {activo ? <Line x1={x(indiceActivo)} y1={BORDE} x2={x(indiceActivo)} y2={alto - BORDE} stroke={tema.textSecondary} strokeDasharray="4 3" /> : null}
                </Svg>
                <SeleccionGraficoMp etiqueta="Gráfico de concentración y eficiencia"
                  acciones={[{ name: 'increment', label: 'Día siguiente' }, { name: 'decrement', label: 'Día anterior' }]}
                  alAccion={(evento) => seleccionar(indiceActivo < 0 ? 0 : indiceActivo + (evento.nativeEvent.actionName === 'increment' ? 1 : -1))}
                  seleccionar={(x) => { if (intervalo > 0 && Number.isFinite(x)) seleccionar(Math.floor(x / intervalo)); }}
                />
              </View>
              <View style={{ height: 20 }}>
                {puntos.map((punto, i) => (i === puntos.length - 1 || (i % salto === 0 && i + salto / 2 < puntos.length - 1)) ? (
                  <Texto key={punto.fecha} variante="secundario" style={[estilos.dia, { left: `${(i + 0.5) * 100 / puntos.length}%` }]}>{punto.etiqueta}</Texto>
                ) : null)}
              </View>
              <Texto variante="secundario" style={{ textAlign: 'center' }}>{mensual ? 'Día del mes' : `Turno ${periodo} por día`}</Texto>
            </View>
            <View style={[estilos.eje, { height: alto, width: 36 }]} pointerEvents="none">
              {DIVISIONES.map((marca) => <Texto key={marca} variante="secundario" style={[estilos.tick, { top: y(marca) - 9, textAlign: 'left' }]}>{marca * 100}%</Texto>)}
            </View>
          </View>
          {activo ? <View accessibilityLiveRegion="polite" style={[estilos.detalle, { backgroundColor: tema.surfaceAlt }]}>
            <Texto variante="secundarioMedio">{activo.fecha.split('-').reverse().join('/')}{!mensual ? ` · Turno ${periodo}` : ''}</Texto>
            <Texto variante="secundario">{particula} {tieneDato(activo.concentracion) ? `${numero(mgEnUnidadMp(activo.concentracion, unidad) ?? 0, unidad === 'mg/m³' ? 4 : 2)} ${unidad}` : '—'} · {mensual ? 'Eficiencia' : 'Mitigación'} {tieneDato(activo.eficiencia) ? `${numero(activo.eficiencia, 2)}%` : '—'}</Texto>
          </View> : null}
        </>
      )}
    </View>
  );
}

function SerieReporte({ puntos, color }: { puntos: Coordenada[]; color: string }) {
  const camino = curva(puntos);
  return <G>
    {camino ? <Path d={camino} fill="none" stroke={color} strokeWidth={2} /> : null}
    {puntos.map((punto) => <Circle key={punto.x} cx={punto.x} cy={punto.y} r={2.5} fill={color} />)}
  </G>;
}

const estilos = StyleSheet.create({
  leyenda: { flexDirection: 'row', alignItems: 'center', gap: Espacio.xs },
  muestra: { width: 12, borderRadius: Radio.sm },
  eje: { position: 'relative' },
  tick: { position: 'absolute', left: 0, right: 0, textAlign: 'right', fontSize: 11, lineHeight: 18 },
  dia: { position: 'absolute', width: 30, marginLeft: -15, textAlign: 'center', fontSize: 11 },
  detalle: { borderRadius: Radio.sm, padding: Espacio.sm, gap: Espacio.xs },
});
