import { useState } from 'react';
import { View } from 'react-native';

import { PanelMp } from '@/components/monitoreo-mp/panel';
import { Aviso } from '@/components/ui/basicos';
import { Boton } from '@/components/ui/boton';
import { Campo } from '@/components/ui/campo';
import { Espacio } from '@/constants/theme';
import { fechaHoraMp, fechaIsoMp } from '@/lib/monitoreo-mp';

export type RangoPersonalizadoMp = { from: string; to: string };

function fechaParaCampo(fecha: Date): string {
  return `${fechaIsoMp(fecha)} ${String(fecha.getHours()).padStart(2, '0')}:${String(fecha.getMinutes()).padStart(2, '0')}`;
}

export function PanelRangoPersonalizadoMp({ aplicado, cerrar, guardar }: {
  aplicado: RangoPersonalizadoMp | null;
  cerrar: () => void;
  guardar: (rango: RangoPersonalizadoMp) => void;
}) {
  const [desde, setDesde] = useState(() => aplicado ? fechaParaCampo(new Date(aplicado.from)) : '');
  const [hasta, setHasta] = useState(() => aplicado ? fechaParaCampo(new Date(aplicado.to)) : '');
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
    <PanelMp titulo="Rango personalizado" cerrar={cerrar}>
      <View style={{ gap: Espacio.md }}>
        <Campo rotulo="Desde (AAAA-MM-DD HH:mm)" value={desde} onChangeText={setDesde} placeholder="2026-12-01 08:00" />
        <Campo rotulo="Hasta (AAAA-MM-DD HH:mm)" value={hasta} onChangeText={setHasta} placeholder="2026-12-01 20:00" />
        {error ? <Aviso tono="warning">Use AAAA-MM-DD HH:mm y una fecha final posterior a la inicial.</Aviso> : null}
        <Boton titulo="Aplicar rango" onPress={aplicar} />
      </View>
    </PanelMp>
  );
}
