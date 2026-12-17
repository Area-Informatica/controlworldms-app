import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { CabeceraReporteMp } from '@/components/monitoreo-mp/cabecera';
import { GraficoReporteMp } from '@/components/monitoreo-mp/grafico-reporte';
import { SelectorPeriodoMp } from '@/components/monitoreo-mp/selector-periodo';
import { Aviso, Cargando, Tarjeta } from '@/components/ui/basicos';
import { Boton, BotonIcono } from '@/components/ui/boton';
import { Texto } from '@/components/ui/texto';
import { coloresDeTono, Espacio, Radio, TactilMinimo } from '@/constants/theme';
import { useConsultaMp } from '@/hooks/use-consulta-mp';
import { useTheme } from '@/hooks/use-theme';
import { fechaIsoMp, inicioSemanaMp, semanaIsoMp } from '@/lib/monitoreo-mp';
import type { EquipoMp } from '@/types';

type Turno = { pm10_mg: number | null; mit_pct: number | null; uptime_pct: number | null; count: number };
type Dia = { fecha: string; label: string; dia?: Turno; noche?: Turno; conc_mg?: number | null; conc_max_mg?: number | null; mit_pct?: number | null; uptime_pct?: number | null; count?: number };
type Reporte = { dias: Dia[]; resumen: Record<string, number | null> };

function numero(n: number | null | undefined, sufijo = '', decimales = 2) {
  return n == null ? '—' : `${Number(n).toLocaleString('es-CL', { maximumFractionDigits: decimales })}${sufijo}`;
}

function tonoDisponibilidad(valor?: number | null) {
  if (valor == null) return 'neutral';
  return valor >= 80 ? 'success' : valor >= 40 ? 'warning' : 'danger';
}

export function ReporteMp({ equipo, tipo, fechaElegida, cambiarFecha, abrirPdf }: {
  equipo: EquipoMp;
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
  const hayMaximos = datos?.dias.some((dia) => dia.conc_max_mg != null);
  const mostrarMaximos = maximos && hayMaximos;
  const anterior = moverPeriodo(tipo, fecha, -1);
  const siguiente = moverPeriodo(tipo, fecha, 1);
  const finSemana = new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate() + 6);
  const periodo = semanal
    ? `Semana ${semanaIsoMp(fecha).slice(-2)} · ${formatoPeriodo(fecha, true)} al ${finSemana.toLocaleDateString('es-CL')}`
    : formatoPeriodo(fecha, false, true);
  const fechaVisible = semanal
    ? fecha.toLocaleDateString('es-CL', { day: '2-digit', month: '2-digit', year: 'numeric' })
    : formatoPeriodo(fecha, false);

  return (
    <View style={{ gap: Espacio.md }}>
      <CabeceraReporteMp equipo={equipo} tipo={tipo} periodo={periodo} abrirPdf={abrirPdf ? () => abrirPdf(fecha) : undefined}>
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
          <Boton titulo="Hoy" variante="secundario" tamano="compacto" style={{ minWidth: TactilMinimo, minHeight: TactilMinimo, paddingHorizontal: Espacio.xs }} onPress={() => cambiarFecha(new Date())} />
        </View>
      </CabeceraReporteMp>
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
                ['Concentración día', datos.resumen.conc_dia_mg, ' mg/m³'],
                ['Concentración noche', datos.resumen.conc_noche_mg, ' mg/m³'],
                ['Eficiencia día', datos.resumen.mit_dia_pct, '%'],
                ['Eficiencia noche', datos.resumen.mit_noche_pct, '%'],
              ] as const : [
                ['Concentración promedio', datos.resumen.conc_prom_mg, ' mg/m³'],
              ] as const).map(([titulo, valor, unidad]) => (
                <DatoReporte key={titulo} titulo={titulo} valor={numero(valor, unidad)} />
              ))}
              <DatoReporte titulo="Eficiencia promedio" valor={numero(datos.resumen.mit_promedio, '%')} />
              {tipo === 'mensual' ? <DatoReporte titulo="Disponibilidad" valor={numero(datos.resumen.uptime_total_pct, '%')} /> : null}
              <DatoReporte titulo="Línea base" valor={numero(datos.resumen.linea_base_mg, ' mg/m³')} />
            </View>
          </View>
        </Tarjeta>
        <Texto variante="subtitulo">Tendencia {tipo === 'semanal' ? 'por turno' : 'mensual'}</Texto>
        {tipo === 'mensual' ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Espacio.sm }}>
          <Boton titulo={barras ? 'Ver líneas' : 'Ver barras'} variante="secundario" tamano="compacto" onPress={() => setBarras(!barras)} />
        </View> : null}
        {tipo === 'semanal' ? <>
          <Tarjeta><Texto variante="cuerpoMedio">Turno día · 08:00–19:59</Texto><GraficoReporteMp barras puntos={datos.dias.map((dia) => ({ fecha: dia.fecha, concentracion: dia.dia?.pm10_mg, eficiencia: dia.dia?.mit_pct }))} /></Tarjeta>
          <Tarjeta><Texto variante="cuerpoMedio">Turno noche · 20:00–07:59</Texto><GraficoReporteMp barras puntos={datos.dias.map((dia) => ({ fecha: dia.fecha, concentracion: dia.noche?.pm10_mg, eficiencia: dia.noche?.mit_pct }))} /></Tarjeta>
          <Texto variante="subtitulo">Disponibilidad del equipo</Texto>
          <Tarjeta><View style={{ gap: Espacio.sm }}>
            {([['dia', 'Turno día', datos.resumen.uptime_dia_pct], ['noche', 'Turno noche', datos.resumen.uptime_noche_pct]] as const).map(([turno, titulo, total]) => (
              <View key={turno} style={{ gap: Espacio.xs }}>
                <Texto variante="cuerpoMedio">{titulo} · {numero(total, '%')}</Texto>
                <View style={{ flexDirection: 'row', gap: 2 }}>
                  {datos.dias.map((dia) => {
                    const valor = dia[turno]?.uptime_pct;
                    const colores = coloresDeTono(tema, tonoDisponibilidad(valor));
                    return <View key={dia.fecha} accessible accessibilityLabel={`${dia.label}, ${titulo}, ${numero(valor, '%')}`} style={{ flex: 1, alignItems: 'center', gap: Espacio.xs }}>
                      <View style={{ alignSelf: 'stretch', height: 9, borderRadius: Radio.sm, backgroundColor: colores.texto }} />
                      <Texto variante="secundario">{dia.fecha.slice(-2)}</Texto>
                    </View>;
                  })}
                </View>
              </View>
            ))}
            <Texto variante="cuerpoMedio">Total semanal · {numero(datos.resumen.uptime_total_pct, '%')}</Texto>
            <Texto variante="secundario">Se espera una lectura por minuto.</Texto>
          </View></Tarjeta>
        </> : <>
          <Tarjeta><GraficoReporteMp barras={barras} puntos={datos.dias.map((dia) => ({ fecha: dia.fecha, concentracion: dia.conc_mg, eficiencia: dia.mit_pct }))} /></Tarjeta>
          <Texto variante="subtitulo">Calendario de eficiencia y disponibilidad</Texto>
          {hayMaximos ? (
            <Boton titulo={maximos ? 'Ocultar máximos diarios' : 'Mostrar máximos diarios'} variante="secundario" tamano="compacto" onPress={() => setMaximos(!maximos)} />
          ) : null}
          <Tarjeta><View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            {['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((dia, indice) => <View key={`semana-${indice}`} style={{ width: '14.28%', padding: Espacio.xs }}><Texto variante="secundario">{dia}</Texto></View>)}
            {datos.dias.length ? Array.from({ length: (new Date(`${datos.dias[0].fecha}T00:00:00`).getDay() + 6) % 7 }, (_, i) => <View key={`vacio-${i}`} style={{ width: '14.28%' }} />) : null}
            {datos.dias.map((dia) => {
              const colores = coloresDeTono(tema, tonoDisponibilidad(dia.uptime_pct));
              const maximo = numero(dia.conc_max_mg, '', 4);
              const etiqueta = `${dia.label}: eficiencia ${numero(dia.mit_pct, '%')}, disponibilidad ${numero(dia.uptime_pct, '%')}`;
              return <View key={dia.fecha} accessible accessibilityLabel={mostrarMaximos ? `${etiqueta}, máximo ${maximo} mg/m³` : etiqueta} style={{ width: '14.28%', alignItems: 'center', paddingVertical: Espacio.xs, borderWidth: 0.5, borderColor: colores.borde, backgroundColor: colores.fondo }}>
                <Texto variante="secundarioMedio">{dia.fecha.slice(-2)}</Texto>
                <Texto variante="secundario" style={{ fontSize: 11 }}>{numero(dia.mit_pct == null ? null : Math.round(dia.mit_pct), '%')}</Texto>
                <Texto variante="secundarioMedio" style={{ color: colores.texto, fontSize: 11 }}>{numero(dia.uptime_pct == null ? null : Math.round(dia.uptime_pct), '%')}</Texto>
                {mostrarMaximos ? <Texto variante="secundario" style={{ fontSize: 10 }}>{maximo}</Texto> : null}
              </View>;
            })}
          </View><Texto variante="secundario">Cada día: eficiencia y disponibilidad{mostrarMaximos ? ' y máximo en mg/m³' : ''}.</Texto></Tarjeta>
        </>}
        <Texto variante="subtitulo">Detalle por día</Texto>
        {datos.dias.map((dia) => <Tarjeta key={dia.fecha}><View style={{ gap: Espacio.xs }}>
          <Texto variante="cuerpoMedio">{dia.label}</Texto>
          {dia.dia && dia.noche ? <>
            <Texto>Día: {numero(dia.dia.pm10_mg, ' mg/m³')} · Eficiencia {numero(dia.dia.mit_pct, '%')} · Disponibilidad {numero(dia.dia.uptime_pct, '%')} · {dia.dia.count} lecturas</Texto>
            <Texto>Noche: {numero(dia.noche.pm10_mg, ' mg/m³')} · Eficiencia {numero(dia.noche.mit_pct, '%')} · Disponibilidad {numero(dia.noche.uptime_pct, '%')} · {dia.noche.count} lecturas</Texto>
          </> : <>
            <Texto>Promedio: {numero(dia.conc_mg, ' mg/m³')}</Texto>
            <Texto>Eficiencia: {numero(dia.mit_pct, '%')} · Disponibilidad: {numero(dia.uptime_pct, '%')}</Texto>
          </>}
        </View></Tarjeta>)}
      </> : null}
    </View>
  );
}

function inicioPeriodo(tipo: 'semanal' | 'mensual', fecha: Date): Date {
  return tipo === 'semanal' ? inicioSemanaMp(fecha) : new Date(fecha.getFullYear(), fecha.getMonth(), 1);
}

function moverPeriodo(tipo: 'semanal' | 'mensual', fecha: Date, paso: number): Date {
  const anio = fecha.getFullYear();
  const mes = fecha.getMonth();
  return tipo === 'semanal'
    ? new Date(anio, mes, fecha.getDate() + paso * 7)
    : new Date(anio, mes + paso, 1);
}

function formatoPeriodo(fecha: Date, semanal: boolean, largo = false): string {
  if (semanal) return fecha.toLocaleDateString('es-CL', { day: '2-digit', month: '2-digit' });
  const periodo = fecha.toLocaleDateString('es-CL', { month: largo ? 'long' : 'short', year: 'numeric' });
  return periodo.charAt(0).toUpperCase() + periodo.slice(1);
}

function DatoReporte({ titulo, valor }: { titulo: string; valor: string }) {
  const tema = useTheme();
  return <View style={{ flexGrow: 1, flexBasis: '44%', padding: Espacio.sm, gap: Espacio.xs, backgroundColor: tema.surfaceAlt, borderRadius: Radio.sm }}>
    <Texto variante="secundario">{titulo}</Texto>
    <Texto variante="destacado">{valor}</Texto>
  </View>;
}
