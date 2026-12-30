import { useRef, useState, type ComponentRef } from "react";
import { Modal, PanResponder, Platform, Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { captureRef } from "react-native-view-shot";

import { Boton, BotonIcono } from "@/components/ui/boton";
import { Texto } from "@/components/ui/texto";
import { Espacio, Paleta, Radio } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";

const PUNTOS_MINIMOS = 12;

export function FirmaPermiso({
  visible,
  guardando,
  onConfirmar,
  onCerrar,
}: {
  visible: boolean;
  guardando: boolean;
  onConfirmar: (uri: string) => void | Promise<void>;
  onCerrar: () => void;
}) {
  const tema = useTheme();
  const insets = useSafeAreaInsets();
  const lienzo = useRef<ComponentRef<typeof View>>(null);
  const capturando = useRef(false);
  const [trazos, setTrazos] = useState<string[]>([]);
  const [puntos, setPuntos] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [gestos] = useState(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderGrant: ({ nativeEvent: { locationX: x, locationY: y } }) => {
      setTrazos((previos) => [...previos, `M${x.toFixed(1)} ${y.toFixed(1)} L${(x + 0.1).toFixed(1)} ${(y + 0.1).toFixed(1)}`]);
      setPuntos((cantidad) => cantidad + 1);
      setError(null);
    },
    onPanResponderMove: ({ nativeEvent: { locationX: x, locationY: y } }) => {
      setTrazos((previos) => {
        if (!previos.length) return previos;
        const copia = [...previos];
        copia[copia.length - 1] += ` L${x.toFixed(1)} ${y.toFixed(1)}`;
        return copia;
      });
      setPuntos((cantidad) => cantidad + 1);
    },
  }));

  function limpiar() {
    setTrazos([]);
    setPuntos(0);
    setError(null);
  }

  async function confirmar() {
    if (guardando || capturando.current) return;
    if (puntos < PUNTOS_MINIMOS) {
      setError("Firme dentro del recuadro para continuar.");
      return;
    }

    capturando.current = true;
    try {
      const uri = await captureRef(lienzo, { format: "png", quality: 1, result: "tmpfile" });
      await onConfirmar(uri.startsWith("file://") ? uri : `file://${uri}`);
    } catch {
      setError("No se pudo capturar la firma. Intente nuevamente.");
    } finally {
      capturando.current = false;
    }
  }

  function cerrar() {
    if (!guardando && !capturando.current) onCerrar();
  }

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={cerrar} onShow={limpiar}>
      <View style={{ flex: 1, backgroundColor: tema.background, paddingTop: insets.top, paddingBottom: insets.bottom + Espacio.lg }}>
        <View style={estilos.barra}>
          <BotonIcono icono="close" etiqueta="Volver al permiso" onPress={cerrar} />
          <Texto variante="destacado" accessibilityRole="header">Firma del trabajador</Texto>
          <View style={{ width: 44 }} />
        </View>
        <View style={{ flex: 1, padding: Espacio.lg, gap: Espacio.md }}>
          <Texto variante="secundario">Al firmar confirma que los datos de la solicitud son correctos.</Texto>
          <View style={[estilos.marco, { borderColor: error ? tema.danger : tema.borderStrong }]}>
            <View
              ref={lienzo}
              collapsable={false}
              accessibilityLabel="Recuadro para firmar con el dedo"
              style={[estilos.lienzo, { backgroundColor: tema.onPrimary }]}
              {...gestos.panHandlers}
            >
              <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
                {trazos.map((trazo, indice) => (
                  <Path key={indice} d={trazo} stroke={Paleta.slate[900]} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" fill="none" />
                ))}
              </Svg>
            </View>
            {!trazos.length ? (
              <Texto pointerEvents="none" style={{ color: Paleta.slate[400] }}>Firme aquí con el dedo</Texto>
            ) : null}
          </View>
          {error ? <Texto variante="secundario" style={{ color: tema.danger }}>{error}</Texto> : null}
          {Platform.OS === "ios" ? (
            <Pressable accessibilityRole="button" onPress={limpiar} style={{ alignSelf: "flex-start", minHeight: 48, justifyContent: "center" }}>
              <Texto variante="secundarioMedio" color="acento">Borrar firma</Texto>
            </Pressable>
          ) : null}
        </View>
        <View style={{ flexDirection: "row", gap: Espacio.md, paddingHorizontal: Espacio.lg }}>
          <Boton titulo="Limpiar" variante="secundario" tamano="grande" onPress={limpiar} deshabilitado={guardando || trazos.length === 0} />
          <Boton titulo="Firmar y guardar" tamano="grande" onPress={confirmar} cargando={guardando} style={{ flex: 1 }} />
        </View>
      </View>
    </Modal>
  );
}

const estilos = StyleSheet.create({
  barra: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: Espacio.sm,
    paddingVertical: Espacio.sm,
  },
  marco: {
    flex: 1,
    minHeight: 220,
    borderRadius: Radio.lg,
    borderWidth: 1.5,
    borderStyle: "dashed",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  lienzo: {
    ...StyleSheet.absoluteFill,
  },
});
