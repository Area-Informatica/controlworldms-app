import { useEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import { WebView, type WebViewProps } from 'react-native-webview';

import { Aviso } from '@/components/ui/basicos';
import { Boton } from '@/components/ui/boton';
import { Texto } from '@/components/ui/texto';
import { Espacio } from '@/constants/theme';
import type { EquipoMp } from '@/types';

export type VistaMapaMp = { equipos: string; centro: [number, number]; zoom: number };
type MemoriaMapa = { leer: () => VistaMapaMp | null; guardar: (vista: VistaMapaMp | null) => void };

/** Mapa de los equipos que la API ya autorizó. */
export function MapaMp({ equipos, seleccionar, alInteractuar, ampliar, completa = false, memoria }: {
  equipos: EquipoMp[];
  seleccionar: (device: string) => void;
  alInteractuar?: (activo: boolean) => void;
  ampliar?: () => void;
  completa?: boolean;
  memoria?: MemoriaMapa;
}) {
  const [error, setError] = useState(false);
  const visor = useRef<WebView<WebViewProps>>(null);
  useEffect(() => () => alInteractuar?.(false), [alInteractuar]);
  const conUbicacion = useMemo(() => equipos.filter((e) => e.lat != null && e.lng != null && Number.isFinite(e.lat) && Number.isFinite(e.lng)), [equipos]);
  const datosMapa = JSON.stringify(conUbicacion.map((e) => ({ id: e.device_id, nombre: e.nombre, lat: e.lat, lng: e.lng }))).replace(/</g, '\\u003c');
  const html = useMemo(() => {
    const datos = datosMapa;
    return `<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1" />
      <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" integrity="sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=" crossorigin="" />
      <style>html,body,#mapa{height:100%;margin:0;overflow:hidden;touch-action:none}</style></head><body><div id="mapa"></div>
      <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js" integrity="sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=" crossorigin=""></script>
      <script>const equipos=${datos}; const map=L.map('mapa',{touchZoom:true,bounceAtZoomLimits:false,maxZoom:19});
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; OpenStreetMap'}).addTo(map);
      const puntos=[]; equipos.forEach(e=>{const p=[e.lat,e.lng]; puntos.push(p); const marker=L.marker(p).addTo(map); const nombre=document.createElement('span'); nombre.textContent=e.nombre; marker.bindTooltip(nombre); marker.on('click',()=>window.ReactNativeWebView.postMessage(e.id));});
      window.restablecerVistaMp=()=>{
        map.stop();
        if(puntos.length===1) map.setView(puntos[0],13,{animate:false});
        else map.fitBounds(puntos,{padding:[20,20],maxZoom:14,animate:false});
      };
      window.abrirVistaMp=(centro,zoom)=>map.setView(centro,zoom,{animate:false});
      window.restablecerVistaMp();
      map.on('moveend',()=>{
        const centro=map.wrapLatLng(map.getCenter());
        window.ReactNativeWebView.postMessage('vista-mp:'+JSON.stringify([centro.lat,centro.lng,map.getZoom()]));
      });</script></body></html>`;
  }, [datosMapa]);
  const fuente = useMemo(() => ({ html }), [html]);
  if (!conUbicacion.length) return <Texto variante="secundario">No hay equipos con ubicación disponible.</Texto>;
  return <View style={{ gap: Espacio.sm, flex: completa ? 1 : undefined }}>
    <Texto variante="secundario" style={completa ? { paddingHorizontal: Espacio.lg } : undefined}>Toque un marcador para ver el resumen. Use dos dedos para acercar o alejar el mapa.</Texto>
    <View style={{ flexDirection: 'row', gap: Espacio.sm }}>
      <Boton
        titulo="Restablecer zoom"
        variante="secundario"
        icono={completa ? 'locate-outline' : undefined}
        style={{ flex: 1, paddingHorizontal: Espacio.xs }}
        onPress={() => {
          memoria?.guardar(null);
          visor.current?.injectJavaScript('window.restablecerVistaMp?.(); true;');
        }}
      />
      {ampliar ? <Boton titulo="Pantalla completa" variante="secundario" style={{ flex: 1, paddingHorizontal: Espacio.xs }} onPress={ampliar} /> : null}
    </View>
    {error ? <Aviso tono="warning">No se pudo cargar el mapa. Puede abrir los equipos desde la lista.</Aviso> : null}
    <View style={{ height: completa ? undefined : 320, flex: completa ? 1 : undefined, overflow: 'hidden' }}>
      <WebView
        ref={visor}
        originWhitelist={['https://*', 'about:blank']}
        source={fuente}
        onError={() => setError(true)}
        onLoadEnd={() => {
          const guardada = memoria?.leer();
          if (guardada?.equipos === datosMapa) {
            visor.current?.injectJavaScript(`window.abrirVistaMp?.(${JSON.stringify(guardada.centro)},${guardada.zoom}); true;`);
          }
        }}
        onMessage={(evento) => {
          const mensaje = evento.nativeEvent.data;
          if (memoria && mensaje.startsWith('vista-mp:')) {
            try {
              const valor: unknown = JSON.parse(mensaje.slice('vista-mp:'.length));
              if (Array.isArray(valor) && valor.length === 3 && valor.every(Number.isFinite)) {
                const [lat, lng, zoom] = valor as [number, number, number];
                if (Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && zoom >= 0 && zoom <= 19) {
                  memoria.guardar({ equipos: datosMapa, centro: [lat, lng], zoom });
                }
              }
            } catch {
              // El visor puede enviar mensajes incompletos al recargar.
            }
            return;
          }
          const equipo = conUbicacion.find((e) => e.device_id === mensaje);
          if (equipo) seleccionar(equipo.device_id);
        }}
        onShouldStartLoadWithRequest={(solicitud) => solicitud.url === 'about:blank'}
        javaScriptEnabled
        nestedScrollEnabled
        onTouchStart={() => alInteractuar?.(true)}
        onTouchEnd={(evento) => { if (!evento.nativeEvent.touches.length) alInteractuar?.(false); }}
        onTouchCancel={() => alInteractuar?.(false)}
      />
    </View>
  </View>;
}
