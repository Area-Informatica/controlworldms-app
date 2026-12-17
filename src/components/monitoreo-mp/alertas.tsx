import { View } from 'react-native';
import { Aviso, Cargando, Tarjeta } from '@/components/ui/basicos';
import { Texto } from '@/components/ui/texto';
import { Espacio } from '@/constants/theme';
import { useConsultaMp } from '@/hooks/use-consulta-mp';

type Alerta = { id: number; hora_inicio: string | null; hora_fin: string | null; sent_at: string | null; eficiencia_pct: number | null; umbral_pct: number | null; prom_mg: number | null; max_mg: number | null; max_at: string | null; lecturas_count: number; destinatarios_count: number };
type Respuesta = { equipo: { particula_label: string; linea_base_mg: number }; destinatarios: { id: number; name: string; email: string }[]; alertas: Alerta[] };
const numero = (n: number | null, unidad = '') => n == null ? '—' : `${n.toLocaleString('es-CL', { maximumFractionDigits: 3 })}${unidad}`;
const fecha = (s: string | null) => s ? new Date(s).toLocaleString('es-CL') : '—';

export function AlertasMp({ device }: { device: string }) {
  const { datos, error, cargando, cargar } = useConsultaMp<Respuesta>(`/mp/equipos/${encodeURIComponent(device)}/alertas`, { limit: 50 });
  return <View style={{ gap: Espacio.md }}>
    {cargando && !datos ? <Cargando /> : null}
    {error ? <Aviso tono="danger" accion={{ titulo: 'Reintentar', onPress: cargar }}>{error}</Aviso> : null}
    {datos ? <>
      <Texto variante="secundario">{datos.equipo.particula_label} · Línea base {datos.equipo.linea_base_mg} mg/m³ · Últimas 50 alertas</Texto>
      {datos.destinatarios.length ? <Texto variante="secundario">Destinatarios: {datos.destinatarios.map((d) => `${d.name} (${d.email})`).join(', ')}</Texto> : null}
      {datos.alertas.length === 0 ? <Texto>No hay alertas registradas.</Texto> : null}
      {datos.alertas.map((alerta) => <Tarjeta key={alerta.id}><View style={{ gap: Espacio.xs }}>
        <Texto variante="cuerpoMedio">{fecha(alerta.hora_inicio)} – {fecha(alerta.hora_fin)}</Texto>
        <Texto>Eficiencia: {numero(alerta.eficiencia_pct, '%')} · Umbral: {numero(alerta.umbral_pct, '%')}</Texto>
        <Texto>Promedio: {numero(alerta.prom_mg, ' mg/m³')} · Máximo: {numero(alerta.max_mg, ' mg/m³')}</Texto>
        <Texto variante="secundario">Máximo: {fecha(alerta.max_at)} · {alerta.lecturas_count} lecturas · {alerta.destinatarios_count} destinatarios</Texto>
        <Texto variante="secundario">Enviada: {fecha(alerta.sent_at)}</Texto>
      </View></Tarjeta>)}
    </> : null}
  </View>;
}
