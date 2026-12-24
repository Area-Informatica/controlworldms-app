import { Stack, useLocalSearchParams } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { Pressable, RefreshControl, Switch, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ScrollConIndicador } from '@/components/ui/desplazamiento';
import { CamaraMp } from '@/components/monitoreo-mp/camara';
import { CabeceraMonitoreoMp } from '@/components/monitoreo-mp/cabecera';
import { BarraDisponibilidadMp } from '@/components/monitoreo-mp/disponibilidad';
import { GraficoMp, MiniGraficoMp } from '@/components/monitoreo-mp/grafico';
import { InformesMp } from '@/components/monitoreo-mp/informes';
import { MedidorEficienciaMp } from '@/components/monitoreo-mp/medidor-eficiencia';
import { PanelMp } from '@/components/monitoreo-mp/panel';
import { PanelRangoPersonalizadoMp, type RangoPersonalizadoMp } from '@/components/monitoreo-mp/rango-personalizado';
import { ReporteMp } from '@/components/monitoreo-mp/reporte';
import { SalaControlMp } from '@/components/monitoreo-mp/sala-control';
import { Aviso, Cargando, Etiqueta, Tarjeta } from '@/components/ui/basicos';
import { Boton } from '@/components/ui/boton';
import { Texto } from '@/components/ui/texto';
import { coloresDeTono, Espacio, Radio, type Tono } from '@/constants/theme';
import { useConsultaMp } from '@/hooks/use-consulta-mp';
import { useTheme } from '@/hooks/use-theme';
import { useUnidadMp } from '@/hooks/use-unidad-mp';
import { recursosDemoActivos } from '@/lib/config';
import { eficienciaMp, estadoConcentracionMp, ETIQUETAS_MP, fechaCalendarioMp, fechaHoraLocalMp, valorMp, type UnidadMp } from '@/lib/monitoreo-mp';
import { useSesion } from '@/lib/sesion';
import type { DisponibilidadMp, EquipoMp, LecturaMp, ParticulaMp } from '@/types';

type Detalle = { equipo: EquipoMp; lecturas: LecturaMp[]; capacidades: { ver_camara: boolean } };
type Resumen = { historial: LecturaMp[]; promedios: Record<ParticulaMp, number | null> & { count: number }; disponibilidad: DisponibilidadMp };
type Seccion = 'monitoreo' | 'semanal' | 'mensual';
type OrientacionSala = 'vertical' | 'horizontal';

export default function DetalleMp() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const device = typeof id === 'string' ? id : '';
  const ruta = `/mp/equipos/${encodeURIComponent(device)}`;
  const tema = useTheme();
  const demo = recursosDemoActivos();
  const { usuario } = useSesion();
  const esSalaDeControl = usuario?.roles?.includes('Sala de Control MP') ?? false;
  const insets = useSafeAreaInsets();
  const { datos, error, cargando, enLinea, cargar, proximaActualizacion } = useConsultaMp<Detalle>(ruta);
  const [seccion, setSeccion] = useState<Seccion>('monitoreo');
  const { unidad, cambiarUnidad } = useUnidadMp();
  const [sala, setSala] = useState<OrientacionSala | null>(null);
  const [rango, setRango] = useState('6h');
  const [personalizado, setPersonalizado] = useState<RangoPersonalizadoMp | null>(null);
  const [informe, setInforme] = useState<{ tipo: 'semanal' | 'mensual'; fecha: Date } | null>(null);
  const [fechasReporte, setFechasReporte] = useState(() => ({ semanal: fechaCalendarioMp(), mensual: fechaCalendarioMp() }));
  const contenido = useRef<ComponentRef<typeof ScrollConIndicador>>(null);

  function cambiarSeccion(destino: Seccion) {
    if (destino === seccion) contenido.current?.scrollTo({ y: 0, animated: false });
    else setSeccion(destino);
  }

  return <View style={{ flex: 1, backgroundColor: tema.background }}>
  <Stack.Screen options={{ headerShown: !sala, orientation: sala === 'horizontal' && datos && enLinea ? 'landscape' : 'portrait_up' }} />
  {sala && datos && enLinea ? <SalaControlMp equipo={datos.equipo} unidad={unidad} consulta={personalizado ?? { range: rango }} cambiarUnidad={cambiarUnidad} aplicarConsulta={(consulta) => {
    if ('range' in consulta) {
      setRango(consulta.range);
      setPersonalizado(null);
    } else {
      setPersonalizado(consulta);
    }
  }} verCamara={datos.capacidades.ver_camara} horizontal={sala === 'horizontal'} cambiarOrientacion={() => setSala(sala === 'horizontal' ? 'vertical' : 'horizontal')} salir={() => setSala(null)} /> : <ScrollConIndicador key={`${device}/${seccion}`} ref={contenido} testID="contenido-detalle-mp" style={{ flex: 1 }} contentContainerStyle={{ padding: Espacio.lg, paddingBottom: Espacio.xxxl, gap: Espacio.md }} refreshControl={<RefreshControl refreshing={cargando} onRefresh={cargar} tintColor={tema.tint} />}>
    {sala ? <Boton titulo="Salir de sala de control" variante="secundario" onPress={() => setSala(null)} /> : null}
    {!enLinea ? <Aviso tono="warning" titulo="Sin conexión">El monitoreo requiere conexión a internet.</Aviso> : null}
    {error && enLinea ? <Aviso tono="danger" accion={{ titulo: 'Reintentar', onPress: cargar }}>{error}</Aviso> : null}
    {cargando && !datos ? <Cargando /> : null}
    {datos && enLinea ? <>
      {seccion === 'monitoreo' ? <>
        <CabeceraMonitoreoMp equipo={datos.equipo} unidad={unidad} cargando={cargando} proximaActualizacion={proximaActualizacion} abrirPdf={esSalaDeControl || demo ? undefined : () => setInforme({ tipo: 'semanal', fecha: fechaCalendarioMp() })} />
        <Boton titulo="Sala de control" variante="secundario" icono="expand-outline" onPress={() => setSala('vertical')} />
        <MonitoreoEquipo equipo={datos.equipo} lecturas={datos.lecturas} unidad={unidad} cambiarUnidad={cambiarUnidad} verCamara={datos.capacidades.ver_camara} rango={rango} setRango={setRango} personalizado={personalizado} setPersonalizado={setPersonalizado} />
      </> : !esSalaDeControl ? (
        <ReporteMp
          key={seccion}
          equipo={datos.equipo}
          unidad={unidad}
          cambiarUnidad={cambiarUnidad}
          tipo={seccion}
          fechaElegida={fechasReporte[seccion]}
          cambiarFecha={(fecha) => setFechasReporte((actual) => ({ ...actual, [seccion]: fecha }))}
          abrirPdf={demo ? undefined : (fecha) => setInforme({ tipo: seccion, fecha })}
        />
      ) : null}
    </> : null}
  </ScrollConIndicador>}
  {informe && !sala && !esSalaDeControl && !demo && enLinea && datos ? (
    <PanelMp titulo="Informes PDF" subtitulo={datos.equipo.nombre} cerrar={() => setInforme(null)}>
      <InformesMp device={device} tipoInicial={informe.tipo} fechaInicial={informe.fecha} />
    </PanelMp>
  ) : null}
  {!sala && datos && enLinea ? <View accessibilityRole="tablist" style={{ flexDirection: 'row', backgroundColor: tema.surface, borderTopWidth: 1, borderTopColor: tema.border, paddingBottom: insets.bottom }}>
    {([['monitoreo', 'Monitoreo en tiempo real'], ...(!esSalaDeControl ? [['semanal', 'Reporte semanal'], ['mensual', 'Reporte mensual']] as const : [])] as const).map(([valor, nombre]) => <Pressable key={valor} accessibilityRole="tab" accessibilityLabel={nombre} accessibilityState={{ selected: seccion === valor }} onPress={() => cambiarSeccion(valor)} style={{ flex: 1, minHeight: 56, justifyContent: 'center', alignItems: 'center', padding: Espacio.xs, borderTopWidth: 3, borderTopColor: seccion === valor ? tema.tint : tema.surface }}>
      <Texto style={{ textAlign: 'center', color: seccion === valor ? tema.tint : tema.textSecondary, fontSize: 12 }}>{nombre}</Texto>
    </Pressable>)}
  </View> : null}
  </View>;
}

function MonitoreoEquipo({ equipo, lecturas, unidad, cambiarUnidad, verCamara, rango, setRango, personalizado, setPersonalizado }: { equipo: EquipoMp; lecturas: LecturaMp[]; unidad: UnidadMp; cambiarUnidad: () => void; verCamara: boolean; rango: string; setRango: (rango: string) => void; personalizado: RangoPersonalizadoMp | null; setPersonalizado: (rango: RangoPersonalizadoMp | null) => void }) {
  const tema = useTheme();
  const [editandoRango, setEditandoRango] = useState(false);
  const [soloActividad, setSoloActividad] = useState(true);
  const [particulaElegida, setParticula] = useState<ParticulaMp | null>(null);
  const referencia = equipo.particula_medida;
  const particula = particulaElegida && equipo.parametros_visibles.includes(particulaElegida) ? particulaElegida : referencia;
  const [seriesVisibles, setSeriesVisibles] = useState<ParticulaMp[]>([referencia]);
  const ruta = `/mp/equipos/${encodeURIComponent(equipo.device_id)}`;
  const { datos, error, cargando, cargar } = useConsultaMp<Resumen>(`${ruta}/resumen`, personalizado ?? { range: rango });
  const historico = useConsultaMp<Record<ParticulaMp, number | null>>(`${ruta}/historico-total`, undefined, 900000);
  const promedioReferencia = datos?.promedios[referencia];
  const eficiencia = eficienciaMp(promedioReferencia, equipo.linea_base);
  const eficienciaHistorica = eficienciaMp(historico.datos?.[referencia], equipo.linea_base);
  const tonoEficiencia = eficiencia == null ? 'neutral' : eficiencia >= 85 ? 'success' : eficiencia >= 80 ? 'warning' : 'danger';
  const maximo = datos?.historial.reduce<number | null>((max, l) => l[particula] == null ? max : max == null ? Number(l[particula]) : Math.max(max, Number(l[particula])), null);
  const promedio = datos?.promedios[particula];
  const umbralUg = equipo.linea_base * 200;
  const margen = promedio == null ? null : umbralUg - promedio;
  const esReferencia = particula === referencia;
  const estado = estadoConcentracionMp(equipo.ultima_lectura?.[particula], esReferencia, equipo.linea_base);
  const medicion = (valor: number | null | undefined) => valor == null ? '—' : `${valorMp(valor, unidad)} ${unidad}`;
  const margenTexto = margen == null ? '—' : `${medicion(Math.abs(margen))} ${margen >= 0 ? 'bajo' : 'sobre'} el umbral`;

  function mostrarParticula(campo: ParticulaMp) {
    setParticula(campo);
    setSeriesVisibles([campo]);
  }

  return <View style={{ gap: Espacio.md }}>
    <Boton titulo={`Unidad: ${unidad}`} variante="secundario" onPress={cambiarUnidad} />
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Espacio.sm }}>
      {equipo.parametros_visibles.map((p) => <Boton key={p} titulo={ETIQUETAS_MP[p]} variante={particula === p ? 'primario' : 'secundario'} tamano="compacto" onPress={() => mostrarParticula(p)} />)}
    </View>
    <Tarjeta><View style={{ gap: Espacio.md }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', flexWrap: 'wrap', justifyContent: 'space-between', gap: Espacio.sm }}>
        <Texto variante="subtitulo">{ETIQUETAS_MP[particula]} en vivo</Texto>
        <Etiqueta texto={estado} tono={estado === 'Normal' ? 'success' : estado === 'En límite' ? 'warning' : estado === 'Sobre umbral' ? 'danger' : 'neutral'} />
      </View>
      <Texto variante="titulo" style={{ fontSize: 34, lineHeight: 44 }}>{valorMp(equipo.ultima_lectura?.[particula], unidad)} <Texto color="secundario">{unidad}</Texto></Texto>
      <MiniGraficoMp lecturas={datos?.historial ?? []} particula={particula} color={tema.info} aspecto={2.8} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Espacio.sm }}>
        <IndicadorMp titulo="Máximo del rango" valor={medicion(maximo)} />
        <IndicadorMp titulo="Promedio del rango" valor={medicion(promedio)} />
      </View>
      <View style={{ flexDirection: 'row' }}>
        <IndicadorMp titulo={esReferencia ? 'Margen al umbral' : 'Umbral del equipo'}
          valor={esReferencia ? margenTexto : `${medicion(umbralUg)} · ${ETIQUETAS_MP[referencia]}`}
          tono={esReferencia && margen != null ? margen >= 0 ? 'success' : 'danger' : 'neutral'} />
      </View>
    </View></Tarjeta>
    <Tarjeta><View style={{ gap: Espacio.md }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', gap: Espacio.sm }}>
        <Texto variante="subtitulo">Eficiencia de supresión</Texto>
        <Texto variante="secundario">(1 − C / LB) × 100</Texto>
      </View>
      <MedidorEficienciaMp valor={eficiencia} color={coloresDeTono(tema, tonoEficiencia).texto} alto={106} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Espacio.sm }}>
        <IndicadorMp titulo={`${ETIQUETAS_MP[referencia]} promedio`} valor={medicion(promedioReferencia)} tono={tonoEficiencia} />
        <IndicadorMp titulo="Umbral máximo" valor={medicion(umbralUg)} />
        <IndicadorMp titulo="Eficiencia histórica total" valor={eficienciaHistorica == null ? '—' : `${eficienciaHistorica.toLocaleString('es-CL', { maximumFractionDigits: 2 })}%`} />
        <IndicadorMp titulo="Lecturas del rango" valor={datos?.promedios.count?.toLocaleString('es-CL') ?? '—'} />
      </View>
      <View style={{ borderTopWidth: 1, borderTopColor: tema.border, paddingTop: Espacio.md }}>
        <BarraDisponibilidadMp titulo="Disponibilidad del rango" datos={datos?.disponibilidad} />
      </View>
    </View></Tarjeta>
    {verCamara ? <Tarjeta><CamaraMp device={equipo.device_id} automatica /></Tarjeta> : null}
    <Texto variante="subtitulo">PM promedio del rango</Texto>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Espacio.sm }}>{equipo.parametros_visibles.map((p) => <Tarjeta key={p} etiqueta={`Mostrar ${ETIQUETAS_MP[p]}`} onPress={() => mostrarParticula(p)} relleno={Espacio.sm} style={{ flexGrow: 1, width: '46%', borderColor: particula === p ? tema.tint : tema.border }}>
      <Texto variante="cuerpoMedio">{ETIQUETAS_MP[p]}{particula === p ? ' · En pantalla' : ''}</Texto>
      <Texto variante="secundario">Actual: {valorMp(equipo.ultima_lectura?.[p], unidad)} {unidad}</Texto>
      <MiniGraficoMp lecturas={datos?.historial ?? []} particula={p} />
      <Texto variante="secundario">Promedio: {valorMp(datos?.promedios[p], unidad)} {unidad}</Texto>
    </Tarjeta>)}</View>
    <Tarjeta><View style={{ gap: Espacio.md }}>
    <Texto variante="subtitulo">Tendencia del rango seleccionado</Texto>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Espacio.xs }}>
      {([['1h', '1 h'], ['6h', '6 h'], ['24h', '24 h'], ['7d', '7 d']] as const).map(([r, texto]) => <Boton key={r} titulo={texto} variante={!personalizado && rango === r ? 'primario' : 'secundario'} tamano="compacto" onPress={() => { setRango(r); setPersonalizado(null); }} />)}
      <Boton titulo="Personalizado" icono="calendar-outline" variante={personalizado ? 'primario' : 'secundario'} tamano="compacto" onPress={() => setEditandoRango(true)} />
    </View>
    {personalizado ? (
      <Texto variante="secundario">{fechaHoraLocalMp(personalizado.from)} al {fechaHoraLocalMp(personalizado.to)}</Texto>
    ) : null}
    {editandoRango ? <PanelRangoPersonalizadoMp aplicado={personalizado} cerrar={() => setEditandoRango(false)} guardar={(nuevo) => {
      setPersonalizado(nuevo);
      setEditandoRango(false);
    }} /> : null}
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><Texto>Solo tramos con actividad</Texto><Switch accessibilityLabel="Solo tramos con actividad" value={soloActividad} onValueChange={setSoloActividad} trackColor={{ true: tema.tint }} /></View>
    {cargando && !datos ? <Cargando /> : null}
    {error ? <Aviso tono="danger" accion={{ titulo: 'Reintentar', onPress: cargar }}>{error}</Aviso> : null}
    {datos ? (
      <GraficoMp
        lecturas={datos.historial}
        particula={particula}
        unidad={unidad}
        particulas={equipo.parametros_visibles}
        umbralUg={umbralUg}
        soloActividad={soloActividad}
        interactivo={{
          altoGrafico: 184,
          referencia,
          visibles: seriesVisibles,
          alternar: (campo) => setSeriesVisibles((actuales) => actuales.includes(campo) ? actuales.filter((p) => p !== campo) : [...actuales, campo]),
        }}
      />
    ) : null}
    </View></Tarjeta>
    <Texto variante="subtitulo">Registro de lecturas · últimas 20</Texto>
    {lecturas.length === 0 ? <Texto variante="secundario">No hay lecturas registradas.</Texto> : (
      <Tarjeta relleno={0} style={{ overflow: 'hidden' }}>
        <Texto variante="rotulo" style={{ padding: Espacio.sm, backgroundColor: tema.surfaceAlt }}>Fecha y concentraciones · {unidad}</Texto>
        {lecturas.map((lectura, indice) => (
          <View key={`${lectura.sensor_timestamp}-${indice}`} style={{ gap: Espacio.xs, padding: Espacio.sm, borderTopWidth: 1, borderTopColor: tema.border }}>
            <Texto variante="secundarioMedio">{fechaHoraLocalMp(lectura.sensor_timestamp, true)}</Texto>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Espacio.md }}>
              {equipo.parametros_visibles.map((p) => (
                <View key={p}>
                  <Texto variante="rotulo">{ETIQUETAS_MP[p]}</Texto>
                  <Texto variante="cuerpoMedio">{valorMp(lectura[p], unidad)}</Texto>
                </View>
              ))}
            </View>
          </View>
        ))}
      </Tarjeta>
    )}
  </View>;
}

function IndicadorMp({ titulo, valor, tono = 'neutral' }: { titulo: string; valor: string; tono?: Tono }) {
  const tema = useTheme();
  const color = coloresDeTono(tema, tono);
  return <View style={{ flex: 1, minWidth: 110, gap: Espacio.xs, backgroundColor: color.fondo, borderRadius: Radio.sm, padding: Espacio.sm }}>
    <Texto variante="secundario">{titulo}</Texto>
    <Texto variante="destacado" style={{ color: tono === 'neutral' ? tema.text : color.texto }}>{valor}</Texto>
  </View>;
}
