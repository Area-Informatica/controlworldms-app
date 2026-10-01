import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useRef, useState } from 'react';
import { ActivityIndicator, Linking, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Boton, BotonIcono } from '@/components/ui/boton';
import { Texto } from '@/components/ui/texto';
import { Espacio, Radio } from '@/constants/theme';
import { ApiError } from '@/lib/api';
import { almacenCatalogo, refrescarVehiculo, vehiculoParaChecklist } from '@/lib/catalogo';
import { registrarEscaneo } from '@/lib/escaneo';
import { idDesdeQr } from '@/lib/vehiculos';

/**
 * Lector del QR pegado en el vehículo. Siempre en oscuro: es una vista de cámara.
 */
export default function Escanear() {
  const insets = useSafeAreaInsets();
  const [permiso, pedirPermiso] = useCameraPermissions();
  const [linterna, setLinterna] = useState(false);
  const [buscando, setBuscando] = useState(false);
  const [mensaje, setMensaje] = useState<string | null>(null);
  // El lector dispara varias veces por segundo sobre el mismo código: se atiende una sola.
  const ocupado = useRef(false);

  async function alLeer(contenido: string) {
    if (ocupado.current) return;

    const id = idDesdeQr(contenido);

    if (id === null) {
      setMensaje('Ese código no corresponde a un vehículo.');
      return;
    }

    ocupado.current = true;
    setMensaje(null);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});

    const guardado = almacenCatalogo.get().catalogo?.vehiculos.find((v) => v.id === id);

    if (guardado) {
      // Haber leído el adhesivo es lo que habilita el checklist de este vehículo.
      registrarEscaneo(guardado);
      router.replace(`/vehiculo/${id}`);
      return;
    }

    // No está en los datos descargados: o es nuevo, o es de un proyecto que el usuario no
    // tiene asignado. El servidor lo dice, y en el segundo caso se va directo al checklist
    // porque de ese vehículo no puede ver la ficha ni los documentos.
    setBuscando(true);

    try {
      const { vehiculo, fuera_de_alcance } = await vehiculoParaChecklist(id);

      registrarEscaneo(vehiculo);

      if (fuera_de_alcance) {
        router.replace(`/checklist/nuevo/${id}`);
        return;
      }

      await refrescarVehiculo(id).catch(() => {});
      router.replace(`/vehiculo/${id}`);
    } catch (error) {
      setMensaje(mensajeDeFallo(error));
      setBuscando(false);
      ocupado.current = false;
    }
  }

  function mensajeDeFallo(error: unknown): string {
    if (!(error instanceof ApiError)) return 'No se encontró el vehículo de ese código.';
    if (error.sinConexion) return 'Ese vehículo no está en los datos descargados y no hay conexión para buscarlo.';
    if (error.status === 403) return error.message;

    return 'No se encontró el vehículo de ese código.';
  }

  return (
    <View style={estilos.pantalla}>
      <StatusBar style="light" />
      {permiso?.granted ? (
        <CameraView
          style={StyleSheet.absoluteFill}
          facing="back"
          enableTorch={linterna}
          barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
          onBarcodeScanned={({ data }) => alLeer(data)}
        />
      ) : null}

      <View style={[estilos.barra, { paddingTop: insets.top + Espacio.sm }]}>
        <BotonIcono icono="close" etiqueta="Cerrar" color="#ffffff" fondo="rgba(0,0,0,0.45)" onPress={() => router.back()} />
        {permiso?.granted ? (
          <BotonIcono
            icono={linterna ? 'flash' : 'flash-outline'}
            etiqueta={linterna ? 'Apagar linterna' : 'Encender linterna'}
            color="#ffffff"
            fondo={linterna ? 'rgba(0,148,134,0.9)' : 'rgba(0,0,0,0.45)'}
            onPress={() => setLinterna((v) => !v)}
          />
        ) : null}
      </View>

      {permiso?.granted ? (
        <View style={estilos.centro} pointerEvents="none">
          <View style={estilos.marco}>
            {buscando ? <ActivityIndicator size="large" color="#ffffff" /> : null}
          </View>
        </View>
      ) : (
        <View style={estilos.permiso}>
          <Texto variante="subtitulo" style={estilos.blanco}>
            Acceso a la cámara
          </Texto>
          <Texto style={[estilos.blanco, { textAlign: 'center', opacity: 0.85 }]}>
            Se necesita la cámara para leer el código QR del vehículo.
          </Texto>
          {permiso && !permiso.canAskAgain ? (
            <Boton titulo="Abrir ajustes" onPress={() => Linking.openSettings()} />
          ) : (
            <Boton titulo="Permitir cámara" onPress={() => pedirPermiso()} cargando={!permiso} />
          )}
        </View>
      )}

      <View style={[estilos.pie, { paddingBottom: insets.bottom + Espacio.xl }]}>
        <View style={estilos.mensaje}>
          <Texto style={[estilos.blanco, { textAlign: 'center' }]}>
            {mensaje ?? (buscando ? 'Buscando vehículo…' : 'Apunte al código QR pegado en el vehículo')}
          </Texto>
        </View>
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  pantalla: {
    flex: 1,
    backgroundColor: '#000000',
  },
  blanco: {
    color: '#ffffff',
  },
  barra: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: Espacio.lg,
    zIndex: 2,
  },
  centro: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  marco: {
    width: 248,
    height: 248,
    borderRadius: Radio.xl,
    borderWidth: 3,
    borderColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  permiso: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Espacio.md,
    padding: Espacio.xxxl,
  },
  pie: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    gap: Espacio.lg,
    paddingHorizontal: Espacio.xl,
  },
  mensaje: {
    backgroundColor: 'rgba(0,0,0,0.6)',
    paddingHorizontal: Espacio.lg,
    paddingVertical: Espacio.md,
    borderRadius: Radio.md,
  },
});
