import { useRef, useState, type ComponentRef } from "react";
import { Modal, PanResponder, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { captureRef } from "react-native-view-shot";

import { Boton, BotonIcono } from "@/components/ui/boton";
import { Texto } from "@/components/ui/texto";
import { Espacio, Radio } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import type { ResumenLocal } from "@/types";

/** Puntos mínimos para aceptar la firma: evita enviar un toque accidental. */
const PUNTOS_MINIMOS = 12;

type Props = {
  visible: boolean;
  nombre: string;
  resumen: ResumenLocal;
  /** true mientras el checklist se guarda tras confirmar. */
  guardando: boolean;
  /** Recibe la URI de la imagen PNG de la firma. */
  onConfirmar: (uri: string) => void;
  onCerrar: () => void;
};

/**
 * Último paso del checklist: el conductor revisa el resumen y firma con el dedo.
 * La firma se captura como imagen, igual que el lienzo del formulario web.
 */
export function ModalFirma({
  visible,
  nombre,
  resumen,
  guardando,
  onConfirmar,
  onCerrar,
}: Props) {
  const tema = useTheme();
  const insets = useSafeAreaInsets();
  const lienzo = useRef<ComponentRef<typeof View>>(null);
  const [trazos, setTrazos] = useState<string[]>([]);
  const [puntos, setPuntos] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const [gestos] = useState(() =>
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: ({
        nativeEvent: { locationX: x, locationY: y },
      }) => {
        // El segundo punto casi igual al primero hace que un toque suelto deje un punto visible.
        setTrazos((previos) => [
          ...previos,
          `M${x.toFixed(1)} ${y.toFixed(1)} L${(x + 0.1).toFixed(1)} ${(y + 0.1).toFixed(1)}`,
        ]);
        setPuntos((n) => n + 1);
        setError(null);
      },
      onPanResponderMove: ({ nativeEvent: { locationX: x, locationY: y } }) => {
        setTrazos((previos) => {
          if (previos.length === 0) return previos;

          const copia = previos.slice();

          copia[copia.length - 1] += ` L${x.toFixed(1)} ${y.toFixed(1)}`;

          return copia;
        });
        setPuntos((n) => n + 1);
      },
    }),
  );

  function limpiar() {
    setTrazos([]);
    setPuntos(0);
    setError(null);
  }

  async function confirmar() {
    if (puntos < PUNTOS_MINIMOS) {
      setError("Firme dentro del recuadro para continuar.");
      return;
    }

    try {
      const captura = await captureRef(lienzo, {
        format: "png",
        quality: 1,
        result: "tmpfile",
      });

      onConfirmar(
        captura.startsWith("file://") ? captura : `file://${captura}`,
      );
    } catch {
      setError("No se pudo capturar la firma. Intente nuevamente.");
    }
  }

  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={onCerrar}
      onShow={limpiar}
    >
      <View
        style={{
          flex: 1,
          backgroundColor: tema.background,
          paddingTop: insets.top,
          paddingBottom: insets.bottom + Espacio.lg,
        }}
      >
        <View style={estilos.barra}>
          <BotonIcono
            icono="close"
            etiqueta="Volver al checklist"
            onPress={onCerrar}
            color={tema.text}
          />
          <Texto variante="destacado" accessibilityRole="header">
            Firmar y enviar
          </Texto>
          <View style={{ width: 44 }} />
        </View>

        <View
          style={{ flex: 1, paddingHorizontal: Espacio.lg, gap: Espacio.lg }}
        >
          <View
            style={[
              estilos.resumen,
              { backgroundColor: tema.surface, borderColor: tema.border },
            ]}
          >
            <Cifra
              valor={resumen.cumplen}
              rotulo="Cumplen"
              color={tema.success}
            />
            <Cifra
              valor={resumen.no_cumplen}
              rotulo="No cumplen"
              color={tema.danger}
            />
            <Cifra
              valor={resumen.no_aplica}
              rotulo="No aplica"
              color={tema.textSecondary}
            />
            <Cifra
              valor={resumen.incidentes}
              rotulo="Incidentes"
              color={tema.warning}
            />
          </View>

          <View style={{ gap: Espacio.sm }}>
            <Texto variante="secundarioMedio">Firma de {nombre}</Texto>
            {/* Siempre papel blanco y tinta oscura, también en modo oscuro: es lo que queda en el registro. */}
            <View
              style={[
                estilos.marco,
                { borderColor: error ? tema.danger : tema.borderStrong },
              ]}
            >
              {/* Se captura solo este recuadro interior, sin el borde ni el texto de ayuda. */}
              <View
                ref={lienzo}
                collapsable={false}
                accessibilityLabel="Recuadro para firmar con el dedo"
                style={estilos.lienzo}
                {...gestos.panHandlers}
              >
                <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
                  {trazos.map((d, indice) => (
                    <Path
                      key={indice}
                      d={d}
                      stroke="#0f172a"
                      strokeWidth={2.6}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      fill="none"
                    />
                  ))}
                </Svg>
              </View>
              {trazos.length === 0 ? (
                <Texto pointerEvents="none" style={estilos.ayuda}>
                  Firme aquí con el dedo
                </Texto>
              ) : null}
            </View>
            {error ? (
              <Texto variante="secundario" style={{ color: tema.danger }}>
                {error}
              </Texto>
            ) : (
              <Texto variante="secundario" color="tenue">
                Al firmar declara que revisó el vehículo y que la información es
                correcta.
              </Texto>
            )}
          </View>
        </View>

        <View
          style={{
            flexDirection: "row",
            gap: Espacio.md,
            paddingHorizontal: Espacio.lg,
          }}
        >
          <Boton
            titulo="Limpiar"
            variante="secundario"
            tamano="grande"
            onPress={limpiar}
            deshabilitado={guardando || trazos.length === 0}
          />
          <Boton
            titulo="Confirmar y enviar"
            tamano="grande"
            onPress={confirmar}
            cargando={guardando}
            style={{ flex: 1 }}
          />
        </View>
      </View>
    </Modal>
  );
}

function Cifra({
  valor,
  rotulo,
  color,
}: {
  valor: number;
  rotulo: string;
  color: string;
}) {
  return (
    <View style={{ flex: 1, alignItems: "center", gap: 2 }}>
      <Texto variante="subtitulo" style={{ color }}>
        {valor}
      </Texto>
      <Texto variante="secundario" style={{ fontSize: 11 }} numberOfLines={1}>
        {rotulo}
      </Texto>
    </View>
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
  resumen: {
    flexDirection: "row",
    paddingVertical: Espacio.md,
    borderRadius: Radio.lg,
    borderWidth: StyleSheet.hairlineWidth,
  },
  marco: {
    height: 240,
    borderRadius: Radio.lg,
    borderWidth: 1.5,
    borderStyle: "dashed",
    backgroundColor: "#ffffff",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  lienzo: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: "#ffffff",
  },
  ayuda: {
    color: "#94a3b8",
  },
});
