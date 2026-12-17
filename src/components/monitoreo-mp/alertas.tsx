import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Aviso, Cargando, EstadoVacio } from '@/components/ui/basicos';
import { Texto } from '@/components/ui/texto';
import { Espacio, Radio, TactilMinimo } from '@/constants/theme';
import { useConsultaMp } from '@/hooks/use-consulta-mp';
import { useTheme } from '@/hooks/use-theme';
import { aFecha, fechaCorta, fechaHora, hora } from '@/lib/formato';

type Alerta = {
  id: number;
  hora_inicio: string | null;
  hora_fin: string | null;
  sent_at: string | null;
  eficiencia_pct: number | null;
  umbral_pct: number | null;
  prom_mg: number | null;
  prom_ug: number | null;
  max_mg: number | null;
  max_at: string | null;
  lecturas_count: number;
};
type Respuesta = { equipo: { particula_label: string; linea_base_mg: number }; alertas: Alerta[] };

const LIMITE_ALERTAS = 50;

function medida(valor: number | null, decimales: number, unidad: string) {
  if (valor == null) return '—';
  return `${valor.toLocaleString('es-CL', { minimumFractionDigits: decimales, maximumFractionDigits: decimales })}${unidad}`;
}

function horaExacta(valor: string | null) {
  return aFecha(valor)?.toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) ?? '—';
}

export function AlertasMp({ device }: { device: string }) {
  const tema = useTheme();
  const { datos, error, cargando, cargar } = useConsultaMp<Respuesta>(`/mp/equipos/${encodeURIComponent(device)}/alertas`, { limit: LIMITE_ALERTAS });
  const particula = datos?.equipo.particula_label ?? 'PM10';
  const lineaBase = medida(datos?.equipo.linea_base_mg ?? null, 1, ' mg/m³');

  return (
    <View style={estilos.contenido}>
      {cargando && !datos ? <Cargando /> : null}
      {error ? <Aviso tono="danger" titulo="No se pudo cargar el historial" accion={{ titulo: 'Reintentar', onPress: cargar }}>{error}</Aviso> : null}
      {datos ? (
        <>
          <View style={[estilos.metadatos, { backgroundColor: tema.surfaceAlt }]}>
            <DatoAlerta titulo="Partícula" valor={particula} style={estilos.metadato} />
            <DatoAlerta titulo="Línea base" valor={lineaBase} style={estilos.metadato} />
            <DatoAlerta titulo="Alertas mostradas" valor={String(datos.alertas.length)} style={estilos.metadato} />
          </View>
          {datos.alertas.length === 0 ? (
            <EstadoVacio icono="checkmark-circle-outline" titulo="No hay alertas registradas." />
          ) : (
            <>
              <View style={[estilos.lista, { backgroundColor: tema.border, borderColor: tema.border }]}>
                {datos.alertas.map((alerta) => (
                  <FilaAlerta key={alerta.id} alerta={alerta} particula={particula} lineaBase={lineaBase} />
                ))}
              </View>
              <Texto variante="secundario">Hasta {LIMITE_ALERTAS} alertas recientes. Cada alerta corresponde a una hora bajo el umbral de eficiencia.</Texto>
            </>
          )}
        </>
      ) : null}
    </View>
  );
}

function FilaAlerta({ alerta, particula, lineaBase }: { alerta: Alerta; particula: string; lineaBase: string }) {
  const tema = useTheme();
  const [abierta, setAbierta] = useState(false);
  const inicio = fechaHora(alerta.hora_inicio);
  const mismoDia = fechaCorta(alerta.hora_inicio) === fechaCorta(alerta.hora_fin);
  const fin = mismoDia ? hora(alerta.hora_fin) : fechaHora(alerta.hora_fin);
  const eficiencia = alerta.eficiencia_pct;
  const colorEficiencia = eficiencia == null ? tema.textSecondary
    : eficiencia >= 60 ? tema.warning : eficiencia >= 30 ? tema.orange : tema.danger;
  const umbral = `Umbral: ${medida(alerta.umbral_pct, 0, '%')}`;
  const tarjeta = [estilos.tarjeta, { backgroundColor: tema.surface, borderColor: tema.border }];

  return (
    <View style={{ backgroundColor: tema.surface }}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: abierta }}
        onPress={() => setAbierta((valor) => !valor)}
        style={({ pressed }) => [estilos.fila, pressed && { backgroundColor: tema.surfaceAlt }]}
      >
        <View style={estilos.encabezadoFila}>
          <View style={[estilos.indicador, { backgroundColor: colorEficiencia }]} />
          <Texto variante="secundarioMedio" style={estilos.rango}>{inicio} → {fin}</Texto>
          <View style={estilos.eficiencia}>
            <Texto variante="destacado" style={{ color: colorEficiencia }}>{medida(eficiencia, 1, '%')}</Texto>
            <Texto variante="rotulo">Eficiencia</Texto>
          </View>
          <Ionicons name={abierta ? 'chevron-up' : 'chevron-down'} size={16} color={tema.textSecondary} accessible={false} />
        </View>
        <View style={estilos.resumenFila}>
          <Texto variante="secundario">{umbral}</Texto>
          <Texto variante="secundario">{particula} prom. {medida(alerta.prom_mg, 2, ' mg/m³')}</Texto>
          <Texto variante="secundario">{alerta.lecturas_count} {alerta.lecturas_count === 1 ? 'lectura' : 'lecturas'}</Texto>
        </View>
      </Pressable>
      {abierta ? (
        <View style={[estilos.detalle, { backgroundColor: tema.surfaceAlt, borderColor: tema.border }]}>
          <DatoAlerta titulo="Bloque evaluado" valor={`${hora(alerta.hora_inicio)} – ${hora(alerta.hora_fin)}`} style={tarjeta} />
          <DatoAlerta titulo={`${particula} promedio`} valor={medida(alerta.prom_mg, 3, ' mg/m³')} nota={medida(alerta.prom_ug, 1, ' µg/m³')} style={tarjeta} />
          <DatoAlerta titulo="Máximo del bloque" valor={medida(alerta.max_mg, 3, ' mg/m³')} nota={horaExacta(alerta.max_at)} style={tarjeta} />
          <DatoAlerta titulo="Eficiencia calculada" valor={medida(eficiencia, 2, '%')} nota={umbral} color={colorEficiencia} style={tarjeta} />
          <DatoAlerta titulo="Enviada" valor={alerta.sent_at ? `${fechaCorta(alerta.sent_at)} ${horaExacta(alerta.sent_at)}` : '—'} style={tarjeta} />
          <View style={tarjeta}>
            <Texto variante="rotulo">Contexto de cálculo</Texto>
            <Texto variante="secundario">C ({particula}) = {medida(alerta.prom_mg, 3, ' mg/m³')}</Texto>
            <Texto variante="secundario">Línea base actual: {lineaBase}</Texto>
            <Texto variante="secundario">(1 − C/LB) × 100</Texto>
          </View>
        </View>
      ) : null}
    </View>
  );
}

function DatoAlerta({ titulo, valor, nota, color, style }: {
  titulo: string;
  valor: string;
  nota?: string;
  color?: string;
  style: StyleProp<ViewStyle>;
}) {
  return (
    <View style={style}>
      <Texto variante="rotulo">{titulo}</Texto>
      <Texto variante="secundarioMedio" style={color ? { color } : undefined}>{valor}</Texto>
      {nota ? <Texto variante="secundario">{nota}</Texto> : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  contenido: { gap: Espacio.md },
  metadatos: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Espacio.sm,
    padding: Espacio.md,
    borderRadius: Radio.md,
  },
  metadato: { flex: 1, minWidth: 72, gap: Espacio.xs },
  lista: {
    gap: StyleSheet.hairlineWidth,
    borderWidth: 1,
    borderRadius: Radio.md,
    overflow: 'hidden',
  },
  fila: { minHeight: TactilMinimo, padding: Espacio.md, gap: Espacio.xs },
  encabezadoFila: { flexDirection: 'row', alignItems: 'center', gap: Espacio.sm },
  indicador: { width: 8, height: 8, borderRadius: Radio.pill },
  rango: { flex: 1 },
  eficiencia: { alignItems: 'flex-end' },
  resumenFila: { flexDirection: 'row', flexWrap: 'wrap', columnGap: Espacio.sm },
  detalle: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Espacio.sm,
    padding: Espacio.sm,
    borderTopWidth: 1,
  },
  tarjeta: {
    flexBasis: '45%',
    flexGrow: 1,
    minWidth: 104,
    gap: Espacio.xs,
    padding: Espacio.sm,
    borderWidth: 1,
    borderRadius: Radio.sm,
  },
});
