import { Image } from 'expo-image';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Modal, Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ScrollConIndicador } from '@/components/ui/desplazamiento';
import { Chip } from '@/components/ui/basicos';
import { Boton } from '@/components/ui/boton';
import { Campo } from '@/components/ui/campo';
import { Texto } from '@/components/ui/texto';
import { Espacio, Radio } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { capturarFoto, elegirOrigenFoto } from '@/lib/fotos';
import { ETIQUETA_SEVERIDAD, TONO_SEVERIDAD } from '@/lib/vehiculos';
import type { Catalogo, IncidenteNuevo, Severidad } from '@/types';

const SEVERIDADES: Severidad[] = ['BAJA', 'MEDIA', 'ALTA', 'CRITICA'];
const VACIO: IncidenteNuevo = { tipo: '', severidad: 'MEDIA', ubicacion: '', descripcion: '', foto: null };
const MINIMO_DESCRIPCION = 10;

type Props = {
  visible: boolean;
  /** Incidente a editar; null para uno nuevo. */
  inicial: IncidenteNuevo | null;
  catalogos: Catalogo['catalogos'];
  /** Identificador del checklist: la foto se guarda en su carpeta. */
  uuid: string;
  onGuardar: (incidente: IncidenteNuevo) => void;
  onCerrar: () => void;
};

/**
 * Formulario para reportar un daño o falla del vehículo durante el checklist.
 * Mismos campos y reglas que el formulario web: tipo, descripción y foto son obligatorios.
 */
export function ModalIncidente({ visible, inicial, catalogos, uuid, onGuardar, onCerrar }: Props) {
  const tema = useTheme();
  const insets = useSafeAreaInsets();
  const [datos, setDatos] = useState<IncidenteNuevo>(VACIO);
  const [errores, setErrores] = useState<Partial<Record<'tipo' | 'descripcion' | 'foto', string>>>({});
  const [procesandoFoto, setProcesandoFoto] = useState(false);

  function cambiar(parcial: Partial<IncidenteNuevo>) {
    setDatos((previo) => ({ ...previo, ...parcial }));
  }

  async function agregarFoto() {
    const origen = await elegirOrigenFoto();

    if (!origen) return;

    setProcesandoFoto(true);

    try {
      const uri = await capturarFoto(uuid, 'incidente', origen);

      if (uri) {
        cambiar({ foto: uri });
        setErrores((e) => ({ ...e, foto: undefined }));
      }
    } catch {
      Alert.alert('No se pudo guardar la foto', 'Intente nuevamente.');
    } finally {
      setProcesandoFoto(false);
    }
  }

  function guardar() {
    const nuevos: typeof errores = {};

    if (!datos.tipo) nuevos.tipo = 'Seleccione el tipo de incidente.';
    if (datos.descripcion.trim().length < MINIMO_DESCRIPCION) {
      nuevos.descripcion = `Describa el incidente (mínimo ${MINIMO_DESCRIPCION} caracteres).`;
    }
    if (!datos.foto) nuevos.foto = 'La foto es obligatoria para reportar un incidente.';

    setErrores(nuevos);

    if (Object.keys(nuevos).length === 0) {
      onGuardar({ ...datos, descripcion: datos.descripcion.trim() });
    }
  }

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onCerrar}
      onShow={() => {
        setDatos(inicial ?? VACIO);
        setErrores({});
      }}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1, backgroundColor: tema.background }}>
        {/* En iOS la hoja ya deja libre la barra de estado; en Android el modal ocupa toda la pantalla. */}
        <View
          style={[
            estilos.barra,
            { backgroundColor: tema.surface, borderBottomColor: tema.border, paddingTop: Platform.OS === 'android' ? insets.top : Espacio.sm },
          ]}>
          <Boton titulo="Cancelar" variante="texto" tamano="compacto" onPress={onCerrar} />
          <Texto variante="destacado" accessibilityRole="header">
            {inicial ? 'Editar incidente' : 'Reportar incidente'}
          </Texto>
          <Boton titulo="Guardar" variante="texto" tamano="compacto" onPress={guardar} />
        </View>

        <ScrollConIndicador
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ padding: Espacio.lg, paddingBottom: insets.bottom + Espacio.xxxl, gap: Espacio.xl }}>
          <Grupo titulo="Tipo de incidente" error={errores.tipo}>
            <View style={estilos.chips}>
              {Object.entries(catalogos.tipos_incidente).map(([valor, texto]) => (
                <Chip
                  key={valor}
                  texto={texto}
                  activo={datos.tipo === valor}
                  onPress={() => {
                    cambiar({ tipo: valor });
                    setErrores((e) => ({ ...e, tipo: undefined }));
                  }}
                />
              ))}
            </View>
          </Grupo>

          <Grupo titulo="Severidad">
            <View style={estilos.chips}>
              {SEVERIDADES.map((severidad) => (
                <Chip
                  key={severidad}
                  texto={ETIQUETA_SEVERIDAD[severidad]}
                  tono={TONO_SEVERIDAD[severidad]}
                  activo={datos.severidad === severidad}
                  onPress={() => cambiar({ severidad })}
                />
              ))}
            </View>
          </Grupo>

          <Grupo titulo="Ubicación en el vehículo (opcional)">
            <View style={estilos.chips}>
              {catalogos.ubicaciones.map((ubicacion) => (
                <Chip
                  key={ubicacion}
                  texto={ubicacion}
                  activo={datos.ubicacion === ubicacion}
                  onPress={() => cambiar({ ubicacion: datos.ubicacion === ubicacion ? '' : ubicacion })}
                />
              ))}
            </View>
          </Grupo>

          <Campo
            rotulo="Descripción"
            value={datos.descripcion}
            onChangeText={(descripcion) => cambiar({ descripcion })}
            placeholder="Qué ocurrió y qué se observa"
            multiline
            maxLength={2000}
            error={errores.descripcion}
          />

          <Grupo titulo="Foto" error={errores.foto}>
            {datos.foto ? (
              <Image source={{ uri: datos.foto }} style={[estilos.foto, { backgroundColor: tema.neutralSoft }]} contentFit="cover" />
            ) : null}
            <Boton
              titulo={datos.foto ? 'Cambiar foto' : 'Agregar foto'}
              icono="camera-outline"
              variante="secundario"
              onPress={agregarFoto}
              cargando={procesandoFoto}
              ancho
            />
          </Grupo>

          <Boton titulo="Guardar incidente" onPress={guardar} tamano="grande" ancho />
        </ScrollConIndicador>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function Grupo({ titulo, error, children }: { titulo: string; error?: string; children: React.ReactNode }) {
  const tema = useTheme();

  return (
    <View style={{ gap: Espacio.sm }}>
      <Texto variante="secundarioMedio">{titulo}</Texto>
      {children}
      {error ? (
        <Texto variante="secundario" style={{ color: tema.danger }}>
          {error}
        </Texto>
      ) : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  barra: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Espacio.sm,
    paddingBottom: Espacio.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Espacio.sm,
  },
  foto: {
    width: '100%',
    aspectRatio: 4 / 3,
    borderRadius: Radio.md,
  },
});
