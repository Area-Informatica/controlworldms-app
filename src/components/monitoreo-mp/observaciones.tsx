import { useState } from 'react';
import { View } from 'react-native';

import { Aviso, Cargando, Tarjeta } from '@/components/ui/basicos';
import { Boton } from '@/components/ui/boton';
import { Campo } from '@/components/ui/campo';
import { Texto } from '@/components/ui/texto';
import { Espacio } from '@/constants/theme';
import { useConsultaMp } from '@/hooks/use-consulta-mp';
import { api } from '@/lib/api';
import { fechaHoraLocalMp } from '@/lib/monitoreo-mp';
import type { ObservacionMp } from '@/types';

type Pagina = { data: ObservacionMp[]; page: number; has_more: boolean };

export function ObservacionesMp({ device, alGuardar }: { device: string; alGuardar?: () => void }) {
  const ruta = `/mp/equipos/${encodeURIComponent(device)}/observaciones`;
  const [texto, setTexto] = useState('');
  const [pagina, setPagina] = useState(1);
  const [enviando, setEnviando] = useState(false);
  const [errorEnvio, setErrorEnvio] = useState<string | null>(null);
  const { datos, error, cargando, enLinea, cargar } = useConsultaMp<Pagina>(ruta, { page: pagina });

  async function guardar() {
    if (!texto.trim() || enviando || !enLinea) return;
    setEnviando(true);
    setErrorEnvio(null);
    try {
      await api(ruta, { metodo: 'POST', cuerpo: { observacion: texto.trim() } });
      setTexto('');
      alGuardar?.();
      if (pagina === 1) await cargar(); else setPagina(1);
    } catch (e) {
      setErrorEnvio(e instanceof Error ? `${e.message} Si se perdió la respuesta, compruebe el historial antes de reintentar.` : 'No se pudo confirmar el envío.');
    } finally { setEnviando(false); }
  }

  return <View style={{ gap: Espacio.md }}>
    <Campo rotulo="Nueva observación" value={texto} onChangeText={setTexto} multiline maxLength={2000} placeholder="Escriba una observación" />
    <Boton titulo="Guardar observación" onPress={guardar} cargando={enviando} deshabilitado={!enLinea || !texto.trim()} />
    {errorEnvio ? <Aviso tono="danger">{errorEnvio}</Aviso> : null}
    {error ? <Aviso tono="danger" accion={{ titulo: 'Reintentar', onPress: cargar }}>{error}</Aviso> : null}
    {cargando && !datos ? <Cargando /> : null}
    {datos?.data.length === 0 ? <Texto variante="secundario">No hay observaciones registradas.</Texto> : null}
    {datos?.data.map((nota) => <Tarjeta key={nota.id}><View style={{ gap: Espacio.xs }}>
      <Texto variante="secundario">{nota.registrada_por} · {fechaHoraLocalMp(nota.registrada_at, true)}</Texto>
      <Texto>{nota.observacion}</Texto>
    </View></Tarjeta>)}
    <View style={{ flexDirection: 'row', gap: Espacio.sm, flexWrap: 'wrap' }}>
      {pagina > 1 ? <Boton titulo="Anteriores" variante="secundario" onPress={() => setPagina(pagina - 1)} /> : null}
      {datos?.has_more ? <Boton titulo="Más observaciones" variante="secundario" onPress={() => setPagina(pagina + 1)} /> : null}
    </View>
  </View>;
}
