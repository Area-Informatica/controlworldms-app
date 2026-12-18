import { View } from 'react-native';

import { Texto } from '@/components/ui/texto';
import { coloresDeTono, Espacio, Radio } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { fechaHoraLocalMp } from '@/lib/monitoreo-mp';
import type { DisponibilidadMp } from '@/types';

export function BarraDisponibilidadMp({ titulo, datos, inicio, fin, sala, soloPorcentaje = false }: {
  titulo: string;
  datos?: DisponibilidadMp | null;
  inicio?: string;
  fin?: string;
  sala?: 'completa' | 'compacta';
  soloPorcentaje?: boolean;
}) {
  const tema = useTheme();
  const porcentaje = datos?.uptime_percent;
  const texto = porcentaje == null ? '—' : `${porcentaje.toLocaleString('es-CL')}%`;
  const tono = porcentaje == null ? 'neutral' : porcentaje >= 80 ? 'success' : porcentaje >= 40 ? 'warning' : 'danger';
  const bloques = datos?.blocks ?? [];
  const salaCompleta = sala === 'completa';
  return (
    <View style={{ gap: Espacio.xs, borderTopWidth: sala ? 1 : 0, borderTopColor: tema.border, paddingTop: sala ? Espacio.xs : 0 }}>
      <View accessible={soloPorcentaje || undefined} accessibilityLabel={soloPorcentaje ? `${titulo}, ${texto}` : undefined} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: Espacio.sm }}>
        <Texto variante={sala ? 'secundarioMedio' : 'cuerpoMedio'} style={{ flex: 1 }}>{titulo}</Texto>
        {salaCompleta ? <Texto variante="secundario">1 lectura/min</Texto> : <Texto variante="cuerpoMedio" style={{ color: coloresDeTono(tema, tono).texto }}>{texto}</Texto>}
      </View>
      {salaCompleta ? <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: Espacio.xs }}>
        <Texto variante="destacado" style={{ color: coloresDeTono(tema, tono).texto }}>{texto}</Texto>
        <Texto variante="secundario">del rango</Texto>
      </View> : null}
      {!soloPorcentaje ? <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={`${titulo}, ${texto}. ${bloques.length ? `${bloques.filter((b) => b.active).length} de ${bloques.length} intervalos con lecturas.` : 'Sin información por intervalos.'}`}
        style={{ flexDirection: 'row', gap: 1, height: 10, borderRadius: Radio.sm, overflow: 'hidden', backgroundColor: bloques.length ? undefined : tema.border }}
      >
        {bloques.map((bloque, indice) => (
          <View key={indice} style={{ flex: 1, backgroundColor: bloque.active ? tema.success : tema.borderStrong }} />
        ))}
      </View> : null}
      {!soloPorcentaje && sala !== 'compacta' ? <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: Espacio.sm }}>
        <Texto variante="secundario">{inicio ?? (datos?.from ? fechaHoraLocalMp(datos.from) : bloques[0]?.label ?? 'Inicio del rango')}</Texto>
        <Texto variante="secundario">{fin ?? (datos?.to ? fechaHoraLocalMp(datos.to) : bloques.at(-1)?.label ?? 'Fin del rango')}</Texto>
      </View> : null}
      {!sala && !soloPorcentaje ? <Texto variante="secundario">
        {datos?.expected_minutes ? `${datos.active_minutes} de ${datos.expected_minutes} minutos con lecturas · ` : ''}
        {bloques.length ? 'Verde: con lecturas · Gris: sin lecturas' : 'Sin datos por intervalo'}
      </Texto> : null}
    </View>
  );
}
