import { useFocusEffect, useIsFocused } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { AppState, View } from 'react-native';

import { CamaraDemostracion } from '@/components/camara-demostracion';
import { Aviso, Cargando } from '@/components/ui/basicos';
import { Boton } from '@/components/ui/boton';
import { Texto } from '@/components/ui/texto';
import { VisorCamara } from '@/components/visor-camara';
import { Espacio } from '@/constants/theme';
import { api } from '@/lib/api';
import { urlWebCamara } from '@/lib/camaras';
import { recursosDemoActivos } from '@/lib/config';
import type { TransmisionCamara } from '@/types';

export function CamaraMp({ device, automatica = false, compacta = false }: { device: string; automatica?: boolean; compacta?: boolean }) {
  const [viendo, setViendo] = useState(false);
  const enfocada = useIsFocused();
  const demo = recursosDemoActivos();
  useFocusEffect(useCallback(() => {
    if (automatica) setViendo(true);
    return () => setViendo(false);
  }, [automatica]));
  useEffect(() => {
    const cambio = AppState.addEventListener('change', (estado) => { if (estado !== 'active') setViendo(false); else if (automatica && enfocada) setViendo(true); });
    return () => cambio.remove();
  }, [automatica, enfocada]);
  return <View style={{ gap: compacta ? Espacio.xs : Espacio.md, flex: compacta ? 1 : undefined }}>
    {!compacta ? <Texto variante="subtitulo">{demo ? 'Cámara' : 'Cámara en vivo'}</Texto> : null}
    {!compacta ? <Boton titulo={viendo ? 'Cerrar cámara' : demo ? 'Ver imagen de muestra' : 'Ver cámara en vivo'} variante="secundario" onPress={() => setViendo(!viendo)} /> : null}
    {viendo && enfocada && (demo ? (
      <View style={compacta ? { flex: 1 } : { height: 260 }}><CamaraDemostracion /></View>
    ) : <TransmisionMp device={device} compacta={compacta} />)}
  </View>;
}

function TransmisionMp({ device, compacta }: { device: string; compacta: boolean }) {
  const [datos, setDatos] = useState<{ nombre: string; transmision: TransmisionCamara } | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let vigente = true;
    api<{ nombre: string; transmision: TransmisionCamara }>(`/mp/equipos/${encodeURIComponent(device)}/camara/transmision`, { metodo: 'POST' })
      .then((respuesta) => {
        urlWebCamara(respuesta.transmision.tipo === 'webrtc' ? respuesta.transmision.url : respuesta.transmision.sdk_base_url);
        if (vigente) setDatos(respuesta);
      })
      .catch((e) => { if (vigente) setError(e instanceof Error ? e.message : 'No se pudo abrir la cámara.'); });
    return () => { vigente = false; };
  }, [device]);
  if (error) return <Aviso tono="danger" titulo="Transmisión no disponible">{error}</Aviso>;
  if (!datos) return <Cargando mensaje="Abriendo cámara…" />;
  return <View style={compacta ? { flex: 1, minHeight: 50 } : { height: 260 }}><VisorCamara transmision={datos.transmision} alError={() => setError('No se pudo cargar el visor.')} /></View>;
}
