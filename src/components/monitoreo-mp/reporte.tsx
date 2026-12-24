import { useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';

import { CabeceraReporteMp } from '@/components/monitoreo-mp/cabecera';
import { GraficoReporteMp } from '@/components/monitoreo-mp/grafico-reporte';
import { useArrastreGraficoMp } from '@/components/monitoreo-mp/seleccion-grafico';
import { SelectorPeriodoMp } from '@/components/monitoreo-mp/selector-periodo';
import { Aviso, Cargando, Tarjeta } from '@/components/ui/basicos';
import { Boton, BotonIcono } from '@/components/ui/boton';
import { Texto } from '@/components/ui/texto';
import { coloresDeTono, Espacio, Radio, TactilMinimo, type Tono } from '@/constants/theme';
import { useConsultaMp } from '@/hooks/use-consulta-mp';
import { useTheme } from '@/hooks/use-theme';
import { ETIQUETAS_MP, fechaCalendarioMp, fechaIsoMp, inicioSemanaMp, mgEnUnidadMp, semanaIsoMp, type UnidadMp } from '@/lib/monitoreo-mp';
import type { EquipoMp } from '@/types';

type Turno = {
  pm10_mg: number | null;
  mit_pct: number | null;
  uptime_pct: number | null;
  count: number;
  active_minutes?: number;
  expected_minutes?: number;
};
type Dia = {
  fecha: string;
  label: string;
  label_corto?: string;
  label_corto_noche?: string;
  dia?: Turno;
  noche?: Turno;
  conc_mg?: number | null;
  conc_max_mg?: number | null;
  mit_pct?: number | null;
  uptime_pct?: number | null;
  count?: number;
};
type Reporte = {
  equipo?: { particula_label?: string };
  objetivo_mit_pct?: number;
  dias: Dia[];
  resumen: Partial<Record<string, number | null>>;
};

const TURNOS = [
  { clave: 'dia', nombre: 'Día', titulo: 'Turno día', horario: '08:00–19:59', tono: 'success', sufijo: 'D' },
  { clave: 'noche', nombre: 'Noche', titulo: 'Turno noche', horario: '20:00–07:59', tono: 'warning', sufijo: 'N' },
] as const;

function numero(n: number | null | undefined, sufijo = '', decimales = 2) {
  return n == null ? '—' : `${Number(n).toLocaleString('es-CL', { maximumFractionDigits: decimales })}${sufijo}`;
}

function tonoDisponibilidad(valor?: number | null) {
  if (valor == null) return 'neutral';
  return valor >= 80 ? 'success' : valor >= 40 ? 'warning' : 'danger';
}

function minutos(activos?: number | null, esperados?: number | null) {
  return activos == null || esperados == null ? undefined : `${numero(activos, '', 0)} / ${numero(esperados, '', 0)} min`;
}

export function ReporteMp({ equipo, unidad, cambiarUnidad, tipo, fechaElegida, cambiarFecha, abrirPdf }: {
  equipo: EquipoMp;
  unidad: UnidadMp;
  cambiarUnidad: () => void;
  tipo: 'semanal' | 'mensual';
  fechaElegida: Date;
  cambiarFecha: (fecha: Date) => void;
  abrirPdf?: (fecha: Date) => void;
}) {
  const tema = useTheme();
  const fecha = inicioPeriodo(tipo, fechaElegida);
  const [selectorAbierto, setSelectorAbierto] = useState(false);
  const [barras, setBarras] = useState(true);
  const [maximos, setMaximos] = useState(false);
  const semanal = tipo === 'semanal';
  const consulta = semanal ? { week_start: fechaIsoMp(fecha) } : { month: fechaIsoMp(fecha).slice(0, 7) };
  const { datos, error, cargando, cargar } = useConsultaMp<Reporte>(`/mp/equipos/${encodeURIComponent(equipo.device_id)}/${semanal ? 'weekly-report' : 'monthly-report'}`, consulta, 900000);
  const particula = datos?.equipo?.particula_label ?? ETIQUETAS_MP[equipo.particula_medida];
  const concentracion = (valor: number | null | undefined, sufijo = ` ${unidad}`) => numero(mgEnUnidadMp(valor, unidad), sufijo, unidad === 'mg/m³' ? 4 : 2);
  const hayMaximos = datos?.dias.some((dia) => dia.conc_max_mg != null);
  const mostrarMaximos = maximos && hayMaximos;
  const anterior = moverPeriodo(tipo, fecha, -1);
  const siguiente = moverPeriodo(tipo, fecha, 1);
  const finSemana = new Date(Date.UTC(fecha.getUTCFullYear(), fecha.getUTCMonth(), fecha.getUTCDate() + 6));
  const periodo = semanal
    ? `Semana ${semanaIsoMp(fecha).slice(-2)} · ${formatoPeriodo(fecha, true)} al ${finSemana.toLocaleDateString('es-CL', { timeZone: 'UTC' })}`
    : formatoPeriodo(fecha, false, true);
  const fechaVisible = semanal
    ? fecha.toLocaleDateString('es-CL', { timeZone: 'UTC', day: '2-digit', month: '2-digit', year: 'numeric' })
    : formatoPeriodo(fecha, false);

  return (
    <View style={{ gap: Espacio.md }}>
      <CabeceraReporteMp equipo={equipo} unidad={unidad} tipo={tipo} periodo={periodo} abrirPdf={abrirPdf ? () => abrirPdf(fecha) : undefined}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: Espacio.xs, backgroundColor: tema.heroDeep, borderRadius: Radio.md, padding: Espacio.xs }}>
          <BotonIcono icono="arrow-back" etiqueta={semanal ? 'Semana anterior' : 'Mes anterior'} color={tema.onPrimary} tamano={TactilMinimo} onPress={() => cambiarFecha(anterior)} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={semanal ? 'Seleccionar fecha' : 'Seleccionar mes'}
            accessibilityValue={{ text: fechaVisible }}
            onPress={() => setSelectorAbierto(true)}
            style={({ pressed }) => ({
              flex: 1,
              minWidth: 0,
              minHeight: TactilMinimo,
              alignItems: 'center',
              justifyContent: 'center',
              paddingHorizontal: Espacio.xs,
              borderRadius: Radio.sm,
              backgroundColor: pressed ? tema.surfaceAlt : tema.surface,
            })}
          >
            <Texto variante="secundarioMedio" numberOfLines={1} adjustsFontSizeToFit>{fechaVisible}</Texto>
          </Pressable>
          <BotonIcono icono="arrow-forward" etiqueta={semanal ? 'Semana siguiente' : 'Mes siguiente'} color={tema.onPrimary} tamano={TactilMinimo} onPress={() => cambiarFecha(siguiente)} />
          <Boton titulo="Hoy" variante="secundario" tamano="compacto" style={{ minWidth: TactilMinimo, minHeight: TactilMinimo, paddingHorizontal: Espacio.xs }} onPress={() => cambiarFecha(fechaCalendarioMp())} />
        </View>
      </CabeceraReporteMp>
      <Boton titulo={`Unidad: ${unidad}`} variante="secundario" onPress={cambiarUnidad} />
      {selectorAbierto ? <SelectorPeriodoMp tipo={tipo} fecha={fecha} cerrar={() => setSelectorAbierto(false)} elegir={(elegida) => {
        cambiarFecha(elegida);
        setSelectorAbierto(false);
      }} /> : null}
      {cargando && !datos ? <Cargando /> : null}
      {error ? <Aviso tono="danger" accion={{ titulo: 'Reintentar', onPress: cargar }}>{error}</Aviso> : null}
      {datos ? <>
        <Tarjeta>
          <View style={{ gap: Espacio.sm }}>
            <Texto variante="cuerpoMedio">Indicadores del período</Texto>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Espacio.sm }}>
              {(tipo === 'semanal' ? [
                ['Concentración día', concentracion(datos.resumen.conc_dia_mg)],
                ['Concentración noche', concentracion(datos.resumen.conc_noche_mg)],
                ['Eficiencia día', numero(datos.resumen.mit_dia_pct, '%')],
                ['Eficiencia noche', numero(datos.resumen.mit_noche_pct, '%')],
              ] as const : [
                ['Concentración promedio', concentracion(datos.resumen.conc_prom_mg)],
              ] as const).map(([titulo, valor]) => (
                <DatoReporte key={titulo} titulo={titulo} valor={valor} />
              ))}
              <DatoReporte titulo="Eficiencia promedio" valor={numero(datos.resumen.mit_promedio, '%')} />
              {tipo === 'mensual' ? <DatoReporte titulo="Disponibilidad" valor={numero(datos.resumen.uptime_total_pct, '%')} /> : null}
              <DatoReporte titulo="Línea base" valor={concentracion(datos.resumen.linea_base_mg)} />
            </View>
          </View>
        </Tarjeta>
        <Texto variante="subtitulo">Tendencia {tipo === 'semanal' ? 'por turno' : 'mensual'}</Texto>
        {tipo === 'mensual' ? (
          <View style={{ flexDirection: 'row', alignSelf: 'flex-start', borderWidth: 1, borderColor: tema.borderStrong, borderRadius: Radio.sm, overflow: 'hidden' }}>
            {([[true, 'Barras'], [false, 'Líneas']] as const).map(([tipoGrafico, rotulo]) => (
              <Pressable key={rotulo} accessibilityRole="button" accessibilityState={{ selected: barras === tipoGrafico }}
                onPress={() => setBarras(tipoGrafico)}
                style={{ minHeight: TactilMinimo, justifyContent: 'center', paddingHorizontal: Espacio.lg, backgroundColor: barras === tipoGrafico ? tema.primarySoft : tema.surface }}>
                <Texto variante="cuerpoMedio" color={barras === tipoGrafico ? 'acento' : 'texto'}>{rotulo}</Texto>
              </Pressable>
            ))}
          </View>
        ) : null}
        {tipo === 'semanal' ? <>
          {TURNOS.map((turno) => (
            <Tarjeta key={turno.clave}><View style={{ gap: Espacio.sm }}>
              <Texto variante="cuerpoMedio">{turno.titulo} · {turno.horario}</Texto>
              <GraficoReporteMp barras unidad={unidad} periodo={turno.clave === 'dia' ? 'día' : 'noche'} particula={particula} puntos={datos.dias.map((dia) => ({
                fecha: dia.fecha,
                etiqueta: (turno.clave === 'dia' ? dia.label_corto : dia.label_corto_noche) ?? `${dia.fecha.slice(-2)}${turno.sufijo}`,
                concentracion: dia[turno.clave]?.pm10_mg,
                eficiencia: dia[turno.clave]?.mit_pct,
              }))} />
            </View></Tarjeta>
          ))}
          <Texto variante="subtitulo">Disponibilidad del equipo</Texto>
          <DisponibilidadSemanalMp datos={datos} />
        </> : <>
          <Tarjeta><GraficoReporteMp barras={barras} unidad={unidad} periodo="mensual" particula={particula} puntos={datos.dias.map((dia) => ({
            fecha: dia.fecha, etiqueta: dia.label_corto ?? dia.fecha.slice(-2), concentracion: dia.conc_mg, eficiencia: dia.mit_pct,
          }))} /></Tarjeta>
          <Texto variante="subtitulo">Calendario de eficiencia y disponibilidad</Texto>
          {hayMaximos ? (
            <Boton titulo={maximos ? 'Ocultar máximos diarios' : 'Mostrar máximos diarios'} variante="secundario" tamano="compacto" onPress={() => setMaximos(!maximos)} />
          ) : null}
          <Tarjeta><View style={{ gap: Espacio.md }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Espacio.sm }}>
              <DatoReporte titulo="Línea base" valor={concentracion(datos.resumen.linea_base_mg ?? equipo.linea_base)} tono="primary" compacto />
              <DatoReporte titulo="Eficiencia promedio" valor={numero(datos.resumen.mit_promedio, '%')} detalle={`Objetivo ≥ ${datos.objetivo_mit_pct ?? 80}%`} tono="success" compacto />
              <DatoReporte titulo="Disp. mensual" valor={numero(datos.resumen.uptime_total_pct, '%')} detalle={minutos(datos.resumen.active_minutes_total, datos.resumen.expected_minutes_total)} tono="info" compacto />
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            {['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((dia, indice) => <View key={`semana-${indice}`} style={{ width: '14.28%', padding: Espacio.xs }}><Texto variante="secundario">{dia}</Texto></View>)}
            {datos.dias.length ? Array.from({ length: (new Date(`${datos.dias[0].fecha}T00:00:00Z`).getUTCDay() + 6) % 7 }, (_, i) => <View key={`vacio-${i}`} style={{ width: '14.28%' }} />) : null}
            {datos.dias.map((dia) => {
              const colores = coloresDeTono(tema, tonoDisponibilidad(dia.uptime_pct));
              const maximo = concentracion(dia.conc_max_mg, '');
              const etiqueta = `${dia.label}: eficiencia ${numero(dia.mit_pct, '%')}, disponibilidad ${numero(dia.uptime_pct, '%')}`;
              return <View key={dia.fecha} accessible accessibilityLabel={mostrarMaximos ? `${etiqueta}, máximo ${concentracion(dia.conc_max_mg)}` : etiqueta} style={{ width: '14.28%', alignItems: 'center', paddingVertical: Espacio.xs, borderWidth: 0.5, borderColor: colores.borde, backgroundColor: colores.fondo }}>
                <Texto variante="secundarioMedio">{dia.fecha.slice(-2)}</Texto>
                <Texto variante="secundario" style={{ fontSize: 11 }}>{numero(dia.mit_pct == null ? null : Math.round(dia.mit_pct), '%')}</Texto>
                <Texto variante="secundarioMedio" style={{ color: colores.texto, fontSize: 11 }}>{numero(dia.uptime_pct == null ? null : Math.round(dia.uptime_pct), '%')}</Texto>
                {mostrarMaximos ? <Texto variante="secundario" style={{ fontSize: 10 }}>{maximo}</Texto> : null}
              </View>;
            })}
            </View>
            <Texto variante="secundario">Cada día: eficiencia y disponibilidad{mostrarMaximos ? ` y máximo en ${unidad}` : ''}.</Texto>
          </View></Tarjeta>
        </>}
        <Texto variante="subtitulo">Detalle por día</Texto>
        {datos.dias.map((dia) => <Tarjeta key={dia.fecha}><View style={{ gap: Espacio.xs }}>
          <Texto variante="cuerpoMedio">{dia.label}</Texto>
          {dia.dia && dia.noche ? <>
            <Texto>Día: {concentracion(dia.dia.pm10_mg)} · Eficiencia {numero(dia.dia.mit_pct, '%')} · Disponibilidad {numero(dia.dia.uptime_pct, '%')} · {dia.dia.count} lecturas</Texto>
            <Texto>Noche: {concentracion(dia.noche.pm10_mg)} · Eficiencia {numero(dia.noche.mit_pct, '%')} · Disponibilidad {numero(dia.noche.uptime_pct, '%')} · {dia.noche.count} lecturas</Texto>
          </> : (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Espacio.sm }}>
              <DatoReporte titulo="Concentración" valor={concentracion(dia.conc_mg)} />
              <DatoReporte titulo="Eficiencia" valor={numero(dia.mit_pct, '%')} />
              <DatoReporte titulo="Disponibilidad" valor={numero(dia.uptime_pct, '%')} />
              <DatoReporte titulo="Lecturas" valor={numero(dia.count, '', 0)} />
            </View>
          )}
        </View></Tarjeta>)}
      </> : null}
    </View>
  );
}

function DisponibilidadSemanalMp({ datos }: { datos: Reporte }) {
  const tema = useTheme();
  const [seleccion, setSeleccion] = useState<{ turno: 'dia' | 'noche'; fecha: string } | null>(null);
  const diaActivo = datos.dias.find((dia) => dia.fecha === seleccion?.fecha);
  const turnoActivo = TURNOS.find((turno) => turno.clave === seleccion?.turno);
  const valorActivo = diaActivo && turnoActivo ? diaActivo[turnoActivo.clave] : undefined;

  return <Tarjeta><View style={{ gap: Espacio.md }}>
    <Texto variante="secundario">1 lectura por minuto. Cada turno dura 12 h (720 min). Día 08:00–19:59 · Noche 20:00–07:59.</Texto>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Espacio.sm }}>
      {([...TURNOS.map(({ clave, titulo, tono }) => ({ clave, titulo, tono })), { clave: 'total', titulo: 'Total semanal', tono: 'info' }] as const)
        .map(({ clave, titulo, tono }) => <DatoReporte key={clave} titulo={titulo} valor={numero(datos.resumen[`uptime_${clave}_pct`], '%', 1)}
          detalle={minutos(datos.resumen[`active_minutes_${clave}`], datos.resumen[`expected_minutes_${clave}`])} tono={tono} compacto />)}
    </View>
    {TURNOS.map(({ clave, titulo }) => (
      <FilaDisponibilidadMp key={clave} dias={datos.dias} turno={clave} titulo={titulo}
        fechaActiva={seleccion?.turno === clave ? seleccion.fecha : undefined}
        seleccionar={(fecha) => setSeleccion(fecha ? { turno: clave, fecha } : null)} />
    ))}
    {diaActivo && turnoActivo ? <Texto variante="secundarioMedio" accessibilityLiveRegion="polite">
      {diaActivo.label} · {turnoActivo.titulo} · {numero(valorActivo?.uptime_pct, '%', 1)}{minutos(valorActivo?.active_minutes, valorActivo?.expected_minutes) ? ` · ${minutos(valorActivo?.active_minutes, valorActivo?.expected_minutes)}` : ''}
    </Texto> : null}
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Espacio.sm }}>
      {([['≥ 80%', 'success'], ['40 a < 80%', 'warning'], ['< 40%', 'danger'], ['Sin dato', 'neutral']] as const).map(([texto, tono]) => (
        <Texto key={tono} variante="secundario" style={{ color: coloresDeTono(tema, tono).texto }}>● {texto}</Texto>
      ))}
    </View>
  </View></Tarjeta>;
}

function FilaDisponibilidadMp({ dias, turno, titulo, fechaActiva, seleccionar }: {
  dias: Dia[]; turno: 'dia' | 'noche'; titulo: string; fechaActiva?: string; seleccionar: (fecha: string | null) => void;
}) {
  const tema = useTheme();
  const [ancho, setAncho] = useState(0);
  const fechaAlPresionar = useRef<string | undefined>(undefined);
  const arrastre = useArrastreGraficoMp((x) => {
    if (ancho <= 0 || !dias.length || !Number.isFinite(x)) return;
    const indice = Math.max(0, Math.min(dias.length - 1, Math.floor(x / ancho * dias.length)));
    seleccionar(dias[indice].fecha);
  });

  return <View style={{ gap: Espacio.xs }}>
    <Texto variante="cuerpoMedio">{titulo}</Texto>
    <GestureDetector gesture={arrastre} touchAction="pan-y">
      <View testID={`disponibilidad-${turno}`} style={{ flexDirection: 'row', gap: 3 }} onLayout={(evento) => setAncho(evento.nativeEvent.layout.width)}>
        {dias.map((dia) => {
          const valor = dia[turno];
          const pct = numero(valor?.uptime_pct, '%', 0);
          const color = coloresDeTono(tema, tonoDisponibilidad(valor?.uptime_pct));
          const activa = fechaActiva === dia.fecha;
          const tiempo = minutos(valor?.active_minutes, valor?.expected_minutes);
          return <Pressable key={dia.fecha} accessibilityRole="button" accessibilityState={{ selected: activa }}
            accessibilityLabel={`${dia.label}, ${titulo}, ${pct}${tiempo ? `, ${tiempo}` : ''}`}
            onPressIn={() => {
              fechaAlPresionar.current = fechaActiva;
              seleccionar(dia.fecha);
            }}
            onPress={() => seleccionar(fechaAlPresionar.current === dia.fecha ? null : dia.fecha)}
            style={{ flex: 1, minWidth: 0, minHeight: TactilMinimo, paddingVertical: Espacio.xs, alignItems: 'center', justifyContent: 'center', gap: 2, borderRadius: Radio.sm, borderWidth: 1, backgroundColor: color.fondo, borderColor: activa ? tema.tint : color.borde }}>
            <Texto variante="secundarioMedio" numberOfLines={1} adjustsFontSizeToFit style={{ color: color.texto, fontSize: 11 }}>{pct}</Texto>
            <Texto variante="secundario" style={{ fontSize: 10 }}>{dia.fecha.slice(-2)}</Texto>
          </Pressable>;
        })}
      </View>
    </GestureDetector>
  </View>;
}

function inicioPeriodo(tipo: 'semanal' | 'mensual', fecha: Date): Date {
  return tipo === 'semanal' ? inicioSemanaMp(fecha) : new Date(Date.UTC(fecha.getUTCFullYear(), fecha.getUTCMonth(), 1));
}

function moverPeriodo(tipo: 'semanal' | 'mensual', fecha: Date, paso: number): Date {
  const anio = fecha.getUTCFullYear();
  const mes = fecha.getUTCMonth();
  return tipo === 'semanal'
    ? new Date(Date.UTC(anio, mes, fecha.getUTCDate() + paso * 7))
    : new Date(Date.UTC(anio, mes + paso, 1));
}

function formatoPeriodo(fecha: Date, semanal: boolean, largo = false): string {
  if (semanal) return fecha.toLocaleDateString('es-CL', { timeZone: 'UTC', day: '2-digit', month: '2-digit' });
  const periodo = fecha.toLocaleDateString('es-CL', { timeZone: 'UTC', month: largo ? 'long' : 'short', year: 'numeric' });
  return periodo.charAt(0).toUpperCase() + periodo.slice(1);
}

function DatoReporte({ titulo, valor, detalle, tono = 'neutral', compacto = false }: {
  titulo: string; valor: string; detalle?: string; tono?: Tono; compacto?: boolean;
}) {
  const tema = useTheme();
  const color = coloresDeTono(tema, tono);
  return <View style={{ flexGrow: 1, flexBasis: compacto ? '28%' : '44%', padding: Espacio.sm, gap: Espacio.xs, backgroundColor: tono === 'neutral' ? tema.surfaceAlt : color.fondo, borderRadius: Radio.sm }}>
    <Texto variante="secundario">{titulo}</Texto>
    <Texto variante="destacado" style={{ color: tono === 'neutral' ? tema.text : color.texto }}>{valor}</Texto>
    {detalle ? <Texto variante="secundario">{detalle}</Texto> : null}
  </View>;
}
