import { View } from 'react-native';

import { Texto } from '@/components/ui/texto';
import { coloresDeTono, Espacio, Radio } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { DisponibilidadMp } from '@/types';

export function BarraDisponibilidadMp({ titulo, datos, inicio, fin }: {
  titulo: string;
  datos?: DisponibilidadMp | null;
  inicio?: string;
  fin?: string;
}) {
  const tema = useTheme();
  const porcentaje = datos?.uptime_percent;
  const texto = porcentaje == null ? '—' : `${porcentaje.toLocaleString('es-CL')}%`;
  const tono = porcentaje == null ? 'neutral' : porcentaje >= 80 ? 'success' : porcentaje >= 40 ? 'warning' : 'danger';
  const bloques = datos?.blocks ?? [];
  return (
    <View style={{ gap: Espacio.xs }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: Espacio.sm }}>
        <Texto variante="cuerpoMedio" style={{ flex: 1 }}>{titulo}</Texto>
        <Texto variante="cuerpoMedio" style={{ color: coloresDeTono(tema, tono).texto }}>{texto}</Texto>
      </View>
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={`${titulo}, ${texto}. ${bloques.length ? `${bloques.filter((b) => b.active).length} de ${bloques.length} intervalos con lecturas.` : 'Sin información por intervalos.'}`}
        style={{ flexDirection: 'row', gap: 1, height: 10, borderRadius: Radio.sm, overflow: 'hidden', backgroundColor: bloques.length ? undefined : tema.border }}
      >
        {bloques.map((bloque, indice) => (
          <View key={indice} style={{ flex: 1, backgroundColor: bloque.active ? tema.success : tema.borderStrong }} />
        ))}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: Espacio.sm }}>
        <Texto variante="secundario">{inicio ?? bloques[0]?.label ?? 'Inicio del rango'}</Texto>
        <Texto variante="secundario">{fin ?? (datos?.to ? new Date(datos.to).toLocaleString('es-CL', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : bloques.at(-1)?.label ?? 'Fin del rango')}</Texto>
      </View>
      <Texto variante="secundario">
        {datos?.expected_minutes ? `${datos.active_minutes} de ${datos.expected_minutes} minutos con lecturas · ` : ''}
        {bloques.length ? 'Verde: con lecturas · Gris: sin lecturas' : 'Sin datos por intervalo'}
      </Texto>
    </View>
  );
}
