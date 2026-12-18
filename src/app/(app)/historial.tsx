import { router } from "expo-router";
import { useState } from "react";
import {
    ActivityIndicator,
    FlatList,
    Platform,
    RefreshControl,
    View,
} from "react-native";

import { ScrollConIndicador, renderScrollConIndicador } from "@/components/ui/desplazamiento";
import { FilaChecklist, FilaPendiente } from "@/components/filas";
import { Aviso, Cargando, Chip, EstadoVacio } from "@/components/ui/basicos";
import { EncabezadoPestana } from "@/components/ui/pantalla";
import { Texto } from "@/components/ui/texto";
import { Espacio } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { sincronizar, useCola } from "@/lib/cola";
import { useHistorial, useRefrescarAlVolver } from "@/lib/historial";
import { useEnLinea } from "@/lib/red";
import type { EstadoRegistro } from "@/types";

const FILTROS: { valor: EstadoRegistro | null; texto: string }[] = [
  { valor: null, texto: "Todos" },
  { valor: "PENDIENTE", texto: "En revisión" },
  { valor: "APROBADO", texto: "Aprobados" },
  { valor: "RECHAZADO", texto: "Rechazados" },
];

export default function HistorialPestana() {
  const tema = useTheme();
  const enLinea = useEnLinea();
  const cola = useCola();
  const [filtro, setFiltro] = useState<EstadoRegistro | null>(null);
  const historial = useHistorial(filtro);

  useRefrescarAlVolver(historial.refrescar);

  // Un checklist recién enviado ya viene en la lista del servidor: no se muestra dos veces.
  const enServidor = new Set(
    historial.registros.map((r) => r.client_uuid).filter(Boolean),
  );
  const locales =
    filtro === null
      ? cola.porEnviar.filter((i) => !enServidor.has(i.uuid))
      : [];
  const total = historial.totales?.total ?? 0;

  return (
    <View style={{ flex: 1, backgroundColor: tema.background }}>
      <EncabezadoPestana
        bajoBarra
        titulo="Historial"
        subtitulo={
          total > 0
            ? total === 1
              ? "1 checklist realizado"
              : `${total} checklists realizados`
            : "Sus checklists realizados"
        }
      >
        <ScrollConIndicador
          horizontal
          style={{ marginHorizontal: -Espacio.lg }}
          contentContainerStyle={{
            paddingHorizontal: Espacio.lg,
            gap: Espacio.sm,
          }}
        >
          {FILTROS.map((f) => (
            <Chip
              key={f.texto}
              texto={f.texto}
              activo={filtro === f.valor}
              onPress={() => setFiltro(f.valor)}
            />
          ))}
        </ScrollConIndicador>
      </EncabezadoPestana>

      {historial.cargando && locales.length === 0 ? (
        <Cargando />
      ) : (
        <FlatList
          renderScrollComponent={renderScrollConIndicador}
          data={historial.registros}
          keyExtractor={(r) => String(r.id)}
          contentContainerStyle={{
            paddingHorizontal: Espacio.lg,
            paddingBottom: Espacio.xxxl,
            gap: Espacio.md,
            flexGrow: 1,
          }}
          initialNumToRender={8}
          maxToRenderPerBatch={6}
          windowSize={7}
          removeClippedSubviews={Platform.OS === "android"}
          refreshControl={
            <RefreshControl
              refreshing={historial.refrescando}
              tintColor={tema.tint}
              colors={[tema.tint]}
              onRefresh={() => {
                historial.refrescar();
                sincronizar();
              }}
            />
          }
          onEndReachedThreshold={0.4}
          onEndReached={historial.cargarMas}
          ListHeaderComponent={
            <View style={{ gap: Espacio.md }}>
              {!enLinea || historial.desdeCache ? (
                <Aviso tono="warning" icono="cloud-offline-outline">
                  Sin conexión. Se muestra el historial guardado en el teléfono.
                </Aviso>
              ) : null}

              {historial.error ? (
                <Aviso
                  tono="danger"
                  icono="alert-circle"
                  accion={{
                    titulo: "Reintentar",
                    onPress: historial.refrescar,
                  }}
                >
                  {historial.error}
                </Aviso>
              ) : null}

              {locales.length > 0 ? (
                <View style={{ gap: Espacio.sm }}>
                  <Texto variante="rotulo">En este teléfono</Texto>
                  {locales.map((item) => (
                    <FilaPendiente
                      key={item.uuid}
                      item={item}
                      onPress={() =>
                        router.push(`/checklist/resultado/${item.uuid}`)
                      }
                    />
                  ))}
                  {historial.registros.length > 0 ? (
                    <Texto variante="rotulo" style={{ marginTop: Espacio.sm }}>
                      Enviados
                    </Texto>
                  ) : null}
                </View>
              ) : null}
            </View>
          }
          ListEmptyComponent={
            locales.length === 0 && !historial.error ? (
              <EstadoVacio
                icono="clipboard-outline"
                titulo={
                  filtro
                    ? "Sin checklists en este estado"
                    : "Aún no hay checklists"
                }
                mensaje={
                  filtro
                    ? "Pruebe con otro filtro."
                    : "Realice su primer checklist escaneando el código QR de un vehículo."
                }
                accion={
                  filtro
                    ? undefined
                    : {
                        titulo: "Escanear código QR",
                        icono: "qr-code-outline",
                        onPress: () => router.push("/escanear"),
                      }
                }
              />
            ) : undefined
          }
          ListFooterComponent={
            historial.cargandoMas ? (
              <ActivityIndicator
                color={tema.tint}
                style={{ marginVertical: Espacio.lg }}
              />
            ) : undefined
          }
          renderItem={({ item }) => (
            <FilaChecklist
              registro={item}
              onPress={() => router.push(`/checklist/${item.id}`)}
            />
          )}
        />
      )}
    </View>
  );
}
