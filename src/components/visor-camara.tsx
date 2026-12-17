import { useEffect, useState } from "react";
import { ActivityIndicator, Platform, View } from "react-native";
import { WebView } from "react-native-webview";

import { CamaraDemostracion } from "@/components/camara-demostracion";
import { Aviso } from "@/components/ui/basicos";
import { Texto } from "@/components/ui/texto";
import { Espacio } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { api } from "@/lib/api";
import { htmlImou, urlWebCamara } from "@/lib/camaras";
import { recursosDemoActivos } from "@/lib/config";
import type { GrupoCamaras, TransmisionCamara } from "@/types";

type Reproduccion = { nombre: string; transmision: TransmisionCamara | null };

async function abrirCamara(id: string, demo: boolean): Promise<Reproduccion> {
  if (demo) {
    const { grupos } = await api<{ grupos: GrupoCamaras[] }>("/camaras/grupos");
    const camara = grupos.flatMap((grupo) => grupo.camaras).find((item) => item.id === Number(id));
    if (!camara) throw new Error("La cámara no está disponible para su cuenta.");
    return { nombre: camara.nombre, transmision: null };
  }

  const respuesta = await api<{ nombre: string; transmision: TransmisionCamara }>(
    `/camaras/${id}/transmision`,
    { metodo: "POST" },
  );
  const transmision = respuesta.transmision;
  urlWebCamara(transmision.tipo === "webrtc" ? transmision.url : transmision.sdk_base_url);
  return respuesta;
}

export function ReproduccionCamara({ id }: { id: string }) {
  const tema = useTheme();
  const [datos, setDatos] = useState<Reproduccion | null>(null);
  const [error, setError] = useState<string | null>(null);
  const idValido = /^\d+$/.test(id ?? "") && Number(id) > 0;
  const demo = recursosDemoActivos();

  useEffect(() => {
    if (!idValido) return;
    let vigente = true;
    abrirCamara(id, demo)
      .then((respuesta) => {
        if (vigente) setDatos(respuesta);
      })
      .catch((fallo) => {
        if (vigente)
          setError(
            fallo instanceof Error
              ? fallo.message
              : "No se pudo abrir la transmisión.",
          );
      });
    return () => {
      vigente = false;
    };
  }, [demo, id, idValido]);

  if (!idValido) return <Aviso tono="danger" titulo="Cámara no válida" />;

  return (
    <View style={{ flex: 1 }}>
      <View style={{ padding: Espacio.lg, gap: Espacio.md }}>
        <Texto variante="subtitulo">{datos?.nombre ?? "Cámara"}</Texto>
        {error ? (
          <Aviso tono="danger" titulo="Transmisión no disponible">
            {error}
          </Aviso>
        ) : null}
      </View>
      {!datos && !error ? <ActivityIndicator color={tema.tint} /> : null}
      {datos && !error ? (
        <View style={{ flex: 1, minHeight: 220 }}>
          {datos.transmision ? (
            <VisorCamara
              transmision={datos.transmision}
              alError={() => setError("No se pudo cargar el visor. Reintente.")}
            />
          ) : (
            <View style={{ flex: 1, paddingHorizontal: Espacio.lg, paddingBottom: Espacio.lg }}>
              <CamaraDemostracion />
            </View>
          )}
        </View>
      ) : null}
    </View>
  );
}

export function VisorCamara({
  transmision,
  alError,
}: {
  transmision: TransmisionCamara;
  alError: () => void;
}) {
  const tema = useTheme();
  const html =
    transmision.tipo === "imou"
      ? htmlImou(transmision, tema.surface, tema.text)
      : undefined;
  const url =
    transmision.tipo === "webrtc" ? urlWebCamara(transmision.url) : undefined;

  if (Platform.OS === "web") {
    return (
      <iframe
        title="Transmisión de cámara"
        src={url}
        srcDoc={html}
        allow="autoplay; fullscreen"
        allowFullScreen
        style={{ width: "100%", height: "100%", border: 0 }}
      />
    );
  }

  return (
    <WebView
      source={
        html
          ? {
              html,
              baseUrl:
                transmision.tipo === "imou"
                  ? transmision.sdk_base_url
                  : undefined,
            }
          : { uri: url! }
      }
      style={{ flex: 1, backgroundColor: tema.surface }}
      originWhitelist={["https://*", "http://*"]}
      allowsFullscreenVideo
      allowsInlineMediaPlayback
      mediaPlaybackRequiresUserAction={false}
      setSupportMultipleWindows={false}
      onError={alError}
      onHttpError={alError}
      onShouldStartLoadWithRequest={(peticion) =>
        peticion.url === "about:blank" || /^https?:\/\//.test(peticion.url)
      }
    />
  );
}
