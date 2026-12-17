import { Stack, useLocalSearchParams } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { Pressable, RefreshControl, ScrollView, Switch, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CamaraMp } from '@/components/monitoreo-mp/camara';
import { CabeceraMonitoreoMp } from '@/components/monitoreo-mp/cabecera';
import { BarraDisponibilidadMp } from '@/components/monitoreo-mp/disponibilidad';
import { GraficoMp, MiniGraficoMp } from '@/components/monitoreo-mp/grafico';
import { InformesMp } from '@/components/monitoreo-mp/informes';
import { PanelMp } from '@/components/monitoreo-mp/panel';
import { PanelRangoPersonalizadoMp, type RangoPersonalizadoMp } from '@/components/monitoreo-mp/rango-personalizado';
import { ReporteMp } from '@/components/monitoreo-mp/reporte';
import { SalaControlMp } from '@/components/monitoreo-mp/sala-control';
import { AnilloProgreso, Aviso, Cargando, Etiqueta, Tarjeta } from '@/components/ui/basicos';
import { Boton } from '@/components/ui/boton';
import { Texto } from '@/components/ui/texto';
import { Espacio, Radio } from '@/constants/theme';
import { useConsultaMp } from '@/hooks/use-consulta-mp';
import { useTheme } from '@/hooks/use-theme';
import { recursosDemoActivos } from '@/lib/config';
import { eficienciaMp, estadoConcentracionMp, ETIQUETAS_MP, valorMp, type UnidadMp } from '@/lib/monitoreo-mp';
import { useSesion } from '@/lib/sesion';
import type { DisponibilidadMp, EquipoMp, LecturaMp, ParticulaMp } from '@/types';

type Detalle = { equipo: EquipoMp; lecturas: LecturaMp[]; capacidades: { ver_camara: boolean } };
type Resumen = { historial: LecturaMp[]; promedios: Record<ParticulaMp, number | null> & { count: number }; disponibilidad: DisponibilidadMp };
type Seccion = 'monitoreo' | 'semanal' | 'mensual';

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
  const [unidad, setUnidad] = useState<UnidadMp>('µg/m³');
  const [sala, setSala] = useState(false);
  const [rango, setRango] = useState('6h');
  const [personalizado, setPersonalizado] = useState<RangoPersonalizadoMp | null>(null);
  const [informe, setInforme] = useState<{ tipo: 'semanal' | 'mensual'; fecha: Date } | null>(null);
  const [fechasReporte, setFechasReporte] = useState(() => ({ semanal: new Date(), mensual: new Date() }));
  const contenido = useRef<ComponentRef<typeof ScrollView>>(null);

  function cambiarSeccion(destino: Seccion) {
    setSeccion(destino);
    contenido.current?.scrollTo({ y: 0, animated: false });
  }

  return <View style={{ flex: 1, backgroundColor: tema.background }}>
  <Stack.Screen options={{ headerShown: !sala }} />
  {sala && datos && enLinea ? <SalaControlMp equipo={datos.equipo} unidad={unidad} consulta={personalizado ?? { range: rango }} cambiarUnidad={() => setUnidad(unidad === 'µg/m³' ? 'mg/m³' : 'µg/m³')} aplicarConsulta={(consulta) => {
    if ('range' in consulta) {
      setRango(consulta.range);
      setPersonalizado(null);
    } else {
      setPersonalizado(consulta);
    }
  }} verCamara={datos.capacidades.ver_camara} salir={() => setSala(false)} /> : <ScrollView ref={contenido} style={{ flex: 1 }} contentContainerStyle={{ padding: Espacio.lg, paddingBottom: Espacio.xxxl, gap: Espacio.md }} refreshControl={<RefreshControl refreshing={cargando} onRefresh={cargar} tintColor={tema.tint} />}>
    {sala ? <Boton titulo="Salir de sala de control" variante="secundario" onPress={() => setSala(false)} /> : null}
    {demo ? <Aviso titulo="Lecturas de demostración" /> : null}
    {!enLinea ? <Aviso tono="warning" titulo="Sin conexión">El monitoreo requiere conexión a internet.</Aviso> : null}
    {error && enLinea ? <Aviso tono="danger" accion={{ titulo: 'Reintentar', onPress: cargar }}>{error}</Aviso> : null}
    {cargando && !datos ? <Cargando /> : null}
    {datos && enLinea ? <>
      {seccion === 'monitoreo' ? <>
        <CabeceraMonitoreoMp equipo={datos.equipo} cargando={cargando} proximaActualizacion={proximaActualizacion} abrirPdf={esSalaDeControl || demo ? undefined : () => setInforme({ tipo: 'semanal', fecha: new Date() })} />
        <Boton titulo="Sala de control" variante="secundario" icono="expand-outline" onPress={() => setSala(true)} />
        <MonitoreoEquipo equipo={datos.equipo} lecturas={datos.lecturas} unidad={unidad} cambiarUnidad={() => setUnidad(unidad === 'µg/m³' ? 'mg/m³' : 'µg/m³')} verCamara={datos.capacidades.ver_camara} rango={rango} setRango={setRango} personalizado={personalizado} setPersonalizado={setPersonalizado} />
      </> : !esSalaDeControl ? (
        <ReporteMp
          key={seccion}
          equipo={datos.equipo}
          tipo={seccion}
          fechaElegida={fechasReporte[seccion]}
          cambiarFecha={(fecha) => setFechasReporte((actual) => ({ ...actual, [seccion]: fecha }))}
          abrirPdf={demo ? undefined : (fecha) => setInforme({ tipo: seccion, fecha })}
        />
      ) : null}
    </> : null}
  </ScrollView>}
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
  const particula = particulaElegida && equipo.parametros_visibles.includes(particulaElegida) ? particulaElegida : equipo.particula_medida;
  const ruta = `/mp/equipos/${encodeURIComponent(equipo.device_id)}`;
  const { datos, error, cargando, cargar } = useConsultaMp<Resumen>(`${ruta}/resumen`, personalizado ?? { range: rango });
  const historico = useConsultaMp<Record<ParticulaMp, number | null>>(`${ruta}/historico-total`, undefined, 900000);
  const eficiencia = eficienciaMp(datos?.promedios[equipo.particula_medida], equipo.linea_base);
  const eficienciaHistorica = eficienciaMp(historico.datos?.[equipo.particula_medida], equipo.linea_base);
  const textoEficiencia = eficiencia == null ? '—' : `${eficiencia.toLocaleString('es-CL', { maximumFractionDigits: 2 })}%`;
  const tonoEficiencia = eficiencia == null ? 'neutral' : eficiencia >= 85 ? 'success' : eficiencia >= 80 ? 'warning' : 'danger';
  const maximo = datos?.historial.reduce<number | null>((max, l) => l[particula] == null ? max : max == null ? Number(l[particula]) : Math.max(max, Number(l[particula])), null);
  const estado = estadoConcentracionMp(equipo.ultima_lectura?.[particula], particula === equipo.particula_medida, equipo.linea_base);
  return <View style={{ gap: Espacio.md }}>
    <Boton titulo={`Unidad: ${unidad}`} variante="secundario" onPress={cambiarUnidad} />
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Espacio.sm }}>
      {equipo.parametros_visibles.map((p) => <Boton key={p} titulo={ETIQUETAS_MP[p]} variante={particula === p ? 'primario' : 'secundario'} tamano="compacto" onPress={() => setParticula(p)} />)}
    </View>
    <Tarjeta><View style={{ gap: Espacio.md }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', flexWrap: 'wrap', justifyContent: 'space-between', gap: Espacio.sm }}>
        <Texto variante="subtitulo">{ETIQUETAS_MP[particula]} en vivo</Texto>
        <Etiqueta texto={estado} tono={estado === 'Normal' ? 'success' : estado === 'En límite' ? 'warning' : estado === 'Sobre umbral' ? 'danger' : 'neutral'} />
      </View>
      <Texto variante="titulo" style={{ fontSize: 34, lineHeight: 44 }}>{valorMp(equipo.ultima_lectura?.[particula], unidad)} <Texto color="secundario">{unidad}</Texto></Texto>
      <MiniGraficoMp lecturas={datos?.historial ?? []} particula={particula} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Espacio.sm }}>
        <IndicadorMp titulo="Promedio del rango" valor={`${valorMp(datos?.promedios[particula], unidad)} ${unidad}`} />
        <IndicadorMp titulo="Máximo del rango" valor={`${valorMp(maximo, unidad)} ${unidad}`} />
      </View>
      <Texto>Partícula de referencia: {ETIQUETAS_MP[equipo.particula_medida]}</Texto>
      <Texto>Línea base: {equipo.linea_base.toLocaleString('es-CL')} mg/m³</Texto>
      <Texto>Umbral de concentración: {(equipo.linea_base * 0.2).toLocaleString('es-CL', { maximumFractionDigits: 2 })} mg/m³</Texto>
      {particula === equipo.particula_medida && equipo.ultima_lectura?.[particula] != null ? <Texto>Margen al umbral: {(equipo.linea_base * 0.2 - Number(equipo.ultima_lectura[particula]) / 1000).toLocaleString('es-CL', { maximumFractionDigits: 2 })} mg/m³</Texto> : <Texto variante="secundario">El umbral aplica solo a la partícula de referencia.</Texto>}
    </View></Tarjeta>
    <Tarjeta><View style={{ gap: Espacio.md }}>
      <Texto variante="subtitulo">Eficiencia de supresión</Texto>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: Espacio.md }}>
        <View accessible accessibilityRole="image" accessibilityLabel={`Eficiencia del rango: ${textoEficiencia}`}>
          <AnilloProgreso porcentaje={eficiencia ?? 0} tamano={98} grosor={8} tono={tonoEficiencia}>
            <Texto variante="destacado">{textoEficiencia}</Texto>
          </AnilloProgreso>
        </View>
        <View style={{ flexGrow: 1, gap: Espacio.xs }}>
          <Texto variante="cuerpoMedio">Eficiencia del rango · {ETIQUETAS_MP[equipo.particula_medida]}</Texto>
          <Texto variante="secundario">Histórica: {eficienciaHistorica == null ? '—' : `${eficienciaHistorica.toLocaleString('es-CL', { maximumFractionDigits: 2 })}%`}</Texto>
          <Texto variante="secundario">Lecturas en el rango: {datos?.promedios.count ?? '—'}</Texto>
        </View>
      </View>
      <BarraDisponibilidadMp titulo="Disponibilidad del rango" datos={datos?.disponibilidad} />
    </View></Tarjeta>
    {verCamara ? <Tarjeta><CamaraMp device={equipo.device_id} automatica /></Tarjeta> : null}
    <Texto variante="subtitulo">PM promedio del rango</Texto>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Espacio.sm }}>{equipo.parametros_visibles.map((p) => <Tarjeta key={p} etiqueta={`Mostrar ${ETIQUETAS_MP[p]}`} onPress={() => setParticula(p)} relleno={Espacio.sm} style={{ flexGrow: 1, width: '46%', borderColor: particula === p ? tema.tint : tema.border }}>
      <Texto variante="cuerpoMedio">{ETIQUETAS_MP[p]}{particula === p ? ' · En pantalla' : ''}</Texto>
      <Texto variante="secundario">Actual: {valorMp(equipo.ultima_lectura?.[p], unidad)} {unidad}</Texto>
      <MiniGraficoMp lecturas={datos?.historial ?? []} particula={p} />
      <Texto variante="secundario">Promedio: {valorMp(datos?.promedios[p], unidad)} {unidad}</Texto>
    </Tarjeta>)}</View>
    <Texto variante="subtitulo">Tendencia del rango seleccionado</Texto>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Espacio.sm }}>
      {(['1h', '6h', '24h', '7d'] as const).map((r) => <Boton key={r} titulo={r} variante={!personalizado && rango === r ? 'primario' : 'secundario'} tamano="compacto" onPress={() => { setRango(r); setPersonalizado(null); }} />)}
      <Boton titulo="Personalizado" icono="calendar-outline" variante={personalizado ? 'primario' : 'secundario'} tamano="compacto" onPress={() => setEditandoRango(true)} />
    </View>
    {personalizado ? (
      <Texto variante="secundario">{new Date(personalizado.from).toLocaleString('es-CL')} al {new Date(personalizado.to).toLocaleString('es-CL')}</Texto>
    ) : null}
    {editandoRango ? <PanelRangoPersonalizadoMp aplicado={personalizado} cerrar={() => setEditandoRango(false)} guardar={(nuevo) => {
      setPersonalizado(nuevo);
      setEditandoRango(false);
    }} /> : null}
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><Texto>Solo tramos con actividad</Texto><Switch accessibilityLabel="Solo tramos con actividad" value={soloActividad} onValueChange={setSoloActividad} trackColor={{ true: tema.tint }} /></View>
    {cargando && !datos ? <Cargando /> : null}
    {error ? <Aviso tono="danger" accion={{ titulo: 'Reintentar', onPress: cargar }}>{error}</Aviso> : null}
    {datos ? <Tarjeta>
      <GraficoMp
        lecturas={datos.historial}
        particula={particula}
        unidad={unidad}
        umbralUg={particula === equipo.particula_medida ? equipo.linea_base * 0.2 * 1000 : undefined}
        soloActividad={soloActividad}
      />
    </Tarjeta> : null}
    <Texto variante="subtitulo">Registro de lecturas · últimas 20</Texto>
    {lecturas.length === 0 ? <Texto variante="secundario">No hay lecturas registradas.</Texto> : (
      <Tarjeta relleno={0} style={{ overflow: 'hidden' }}>
        <Texto variante="rotulo" style={{ padding: Espacio.sm, backgroundColor: tema.surfaceAlt }}>Fecha y concentraciones · {unidad}</Texto>
        {lecturas.map((lectura, indice) => (
          <View key={`${lectura.sensor_timestamp}-${indice}`} style={{ gap: Espacio.xs, padding: Espacio.sm, borderTopWidth: 1, borderTopColor: tema.border }}>
            <Texto variante="secundarioMedio">{lectura.sensor_timestamp ? new Date(lectura.sensor_timestamp).toLocaleString('es-CL') : '—'}</Texto>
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

function IndicadorMp({ titulo, valor }: { titulo: string; valor: string }) {
  const tema = useTheme();
  return <View style={{ flex: 1, minWidth: 110, gap: Espacio.xs, backgroundColor: tema.surfaceAlt, borderRadius: Radio.sm, padding: Espacio.sm }}>
    <Texto variante="secundario">{titulo}</Texto>
    <Texto variante="cuerpoMedio">{valor}</Texto>
  </View>;
}
