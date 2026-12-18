import { useFocusEffect } from 'expo-router';
import { useCallback, useState, type ReactNode } from 'react';
import { View } from 'react-native';

import { Etiqueta } from '@/components/ui/basicos';
import { Boton } from '@/components/ui/boton';
import { Texto } from '@/components/ui/texto';
import { Espacio, Radio } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { estadoEquipoMp, ETIQUETAS_MP, fechaHoraLocalMp, instanteMp, mgEnUnidadMp, type UnidadMp } from '@/lib/monitoreo-mp';
import type { EquipoMp } from '@/types';

function tiempoDesde(fecha: string | null | undefined, ahora: number): string {
  const ms = instanteMp(fecha)?.getTime() ?? NaN;
  if (!Number.isFinite(ms)) return 'Sin datos';
  const segundos = Math.max(0, Math.floor((ahora - ms) / 1000));
  if (segundos < 60) return `Hace ${segundos} s`;
  if (segundos < 3600) return `Hace ${Math.floor(segundos / 60)} min`;
  if (segundos < 86400) return `Hace ${Math.floor(segundos / 3600)} h ${Math.floor(segundos / 60) % 60} min`;
  return `Hace ${Math.floor(segundos / 86400)} d`;
}

function MarcoCabecera({ titulo, rotulo, abrirPdf, children }: {
  titulo: string;
  rotulo: string;
  abrirPdf?: () => void;
  children: ReactNode;
}) {
  const tema = useTheme();
  return (
    <View style={{ backgroundColor: tema.hero, borderRadius: Radio.lg, padding: Espacio.lg, gap: Espacio.md }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', gap: Espacio.sm }}>
        <View style={{ flex: 1, minWidth: 140, gap: Espacio.xs }}>
          <Texto variante="rotulo" color="sobrePrimario">{rotulo}</Texto>
          <Texto variante="subtitulo" color="sobrePrimario" accessibilityRole="header">{titulo}</Texto>
        </View>
        {abrirPdf ? <Boton titulo="Informes PDF" icono="document-text-outline" variante="secundario" tamano="compacto" onPress={abrirPdf} /> : null}
      </View>
      {children}
    </View>
  );
}

function DatosCabecera({ datos }: { datos: readonly (readonly [string, string | null | undefined])[] }) {
  const tema = useTheme();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Espacio.sm }}>
      {datos.map(([rotulo, valor]) => (
        <View key={rotulo} style={{ flexGrow: 1, flexBasis: '44%', padding: Espacio.sm, borderRadius: Radio.sm, backgroundColor: tema.heroDeep }}>
          <Texto variante="rotulo" color="sobrePrimario">{rotulo}</Texto>
          <Texto variante="cuerpoMedio" color="sobrePrimario">{valor || '—'}</Texto>
        </View>
      ))}
    </View>
  );
}

export function CabeceraMonitoreoMp({ equipo, unidad, abrirPdf, cargando, proximaActualizacion }: {
  equipo: EquipoMp;
  unidad: UnidadMp;
  abrirPdf?: () => void;
  cargando: boolean;
  proximaActualizacion?: number | null;
}) {
  const tema = useTheme();
  const [ahora, setAhora] = useState(Date.now);
  useFocusEffect(useCallback(() => {
    const actualizar = () => setAhora(Date.now());
    actualizar();
    const reloj = setInterval(actualizar, 1000);
    return () => clearInterval(reloj);
  }, []));

  const fecha = equipo.ultima_lectura?.sensor_timestamp;
  const estado = estadoEquipoMp(fecha, ahora);
  const tono = estado === 'En línea' ? 'success' : estado === 'Desactualizado' ? 'warning' : 'danger';
  const progreso = proximaActualizacion ? Math.round(Math.max(0, Math.min(1, 1 - (proximaActualizacion - ahora) / 60000)) * 100) : 0;

  return (
    <MarcoCabecera titulo={equipo.nombre} rotulo="Monitoreo en tiempo real" abrirPdf={abrirPdf}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: Espacio.sm }}>
        <Etiqueta texto={estado === 'Desactualizado' ? 'Señal desactualizada' : estado} tono={tono} />
        <Texto variante="secundario" color="sobrePrimario">{equipo.numero_serie ? `Serie ${equipo.numero_serie} · ` : ''}{equipo.device_id}</Texto>
      </View>
      <DatosCabecera datos={[
        ['Faena', equipo.faena],
        ['Punto', equipo.ubicacion],
        ['Partícula', ETIQUETAS_MP[equipo.particula_medida]],
        ['Línea base', `${mgEnUnidadMp(equipo.linea_base, unidad)?.toLocaleString('es-CL') ?? '—'} ${unidad}`],
        ['Último dato', tiempoDesde(fecha, ahora)],
        ['Hora y fecha', fechaHoraLocalMp(ahora, true)],
      ]} />
      <View style={{ gap: Espacio.xs }} accessible accessibilityLabel={cargando ? 'Actualizando lecturas' : 'Actualización automática cada 60 segundos'}>
        <Texto variante="secundario" color="sobrePrimario">{cargando ? 'Actualizando lecturas…' : 'Actualización automática cada 60 s'}</Texto>
        <View style={{ height: 3, borderRadius: Radio.pill, backgroundColor: tema.heroDeep }}>
          <View style={{ height: '100%', width: `${cargando ? 100 : progreso}%`, backgroundColor: tema.onPrimary, borderRadius: Radio.pill }} />
        </View>
      </View>
    </MarcoCabecera>
  );
}

export function CabeceraReporteMp({ equipo, unidad, tipo, periodo, abrirPdf, children }: {
  equipo: EquipoMp;
  unidad: UnidadMp;
  tipo: 'semanal' | 'mensual';
  periodo: string;
  abrirPdf?: () => void;
  children: ReactNode;
}) {
  const fecha = equipo.ultima_lectura?.sensor_timestamp;
  return (
    <MarcoCabecera titulo={periodo} rotulo={tipo === 'semanal' ? 'Reporte semanal por turnos' : 'Reporte mensual'} abrirPdf={abrirPdf}>
      {equipo.ubicacion ? <Texto variante="secundario" color="sobrePrimario">Comportamiento en {equipo.ubicacion}</Texto> : null}
      {children}
      <DatosCabecera datos={[
        ['Equipo', equipo.nombre],
        ['N.º de serie', equipo.numero_serie],
        ['ID del equipo', equipo.device_id],
        ['Faena', equipo.faena],
        ['Ubicación', equipo.ubicacion],
        ['Línea base', `${mgEnUnidadMp(equipo.linea_base, unidad)?.toLocaleString('es-CL') ?? '—'} ${unidad}`],
      ]} />
      <Texto variante="secundario" color="sobrePrimario">Última lectura: {fecha ? fechaHoraLocalMp(fecha, true) : 'Sin datos'}</Texto>
    </MarcoCabecera>
  );
}
