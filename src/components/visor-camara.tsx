import { useEffect, useState } from "react";
import { ActivityIndicator, Platform, View } from "react-native";
import { WebView } from "react-native-webview";

import { Aviso } from "@/components/ui/basicos";
import { Texto } from "@/components/ui/texto";
import { Espacio } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { api } from "@/lib/api";
import { htmlImou, urlWebCamara } from "@/lib/camaras";
import type { TransmisionCamara } from "@/types";

export function ReproduccionCamara({ id }: { id: string }) {
  const tema = useTheme();
  const [datos, setDatos] = useState<{
    nombre: string;
    transmision: TransmisionCamara;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const idValido = /^\d+$/.test(id ?? "") && Number(id) > 0;

  useEffect(() => {
    if (!idValido) return;
    let vigente = true;
    api<{ nombre: string; transmision: TransmisionCamara }>(
      `/camaras/${id}/transmision`,
      { metodo: "POST" },
    )
      .then((respuesta) => {
        urlWebCamara(
          respuesta.transmision.tipo === "webrtc"
            ? respuesta.transmision.url
            : respuesta.transmision.sdk_base_url,
        );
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
  }, [id, idValido]);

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
          <VisorCamara
            transmision={datos.transmision}
            alError={() => setError("No se pudo cargar el visor. Reintente.")}
          />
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
