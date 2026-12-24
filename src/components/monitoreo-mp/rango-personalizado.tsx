import { useState } from 'react';
import { View } from 'react-native';

import { PanelMp } from '@/components/monitoreo-mp/panel';
import { Aviso } from '@/components/ui/basicos';
import { Boton } from '@/components/ui/boton';
import { Campo } from '@/components/ui/campo';
import { Texto } from '@/components/ui/texto';
import { Espacio } from '@/constants/theme';
import { fechaHoraMp, fechaParaCampoMp } from '@/lib/monitoreo-mp';

export type RangoPersonalizadoMp = { from: string; to: string };

export function PanelRangoPersonalizadoMp({ aplicado, cerrar, guardar, horizontal = false }: {
  aplicado: RangoPersonalizadoMp | null;
  cerrar: () => void;
  guardar: (rango: RangoPersonalizadoMp) => void;
  horizontal?: boolean;
}) {
  const [desde, setDesde] = useState(() => fechaParaCampoMp(aplicado?.from));
  const [hasta, setHasta] = useState(() => fechaParaCampoMp(aplicado?.to));
  const [error, setError] = useState(false);

  function aplicar() {
    const inicio = fechaHoraMp(desde);
    const fin = fechaHoraMp(hasta);
    if (!inicio || !fin || fin <= inicio) {
      setError(true);
      return;
    }
    guardar({ from: inicio.toISOString(), to: fin.toISOString() });
  }

  return (
    <PanelMp titulo="Rango personalizado" cerrar={cerrar} horizontal={horizontal}>
      <View style={{ gap: Espacio.md }}>
        <Texto variante="secundario">Hora de Chile continental (America/Santiago).</Texto>
        <Campo rotulo="Desde (AAAA-MM-DD HH:mm)" value={desde} onChangeText={setDesde} placeholder="2026-12-01 08:00" />
        <Campo rotulo="Hasta (AAAA-MM-DD HH:mm)" value={hasta} onChangeText={setHasta} placeholder="2026-12-01 20:00" />
        {error ? <Aviso tono="warning">Use AAAA-MM-DD HH:mm y una fecha final posterior a la inicial. Evite las horas inexistentes o repetidas durante el cambio de horario.</Aviso> : null}
        <Boton titulo="Aplicar rango" onPress={aplicar} />
      </View>
    </PanelMp>
  );
}
