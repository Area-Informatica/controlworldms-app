import Ionicons from "@expo/vector-icons/Ionicons";
import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import {
    KeyboardAvoidingView,
    Modal,
    Platform,
    Pressable,
    StyleSheet,
    View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ScrollConIndicador } from "@/components/ui/desplazamiento";
import { Aviso } from "@/components/ui/basicos";
import { Boton, BotonIcono } from "@/components/ui/boton";
import { Campo } from "@/components/ui/campo";
import { Marca } from "@/components/ui/marca";
import { Texto } from "@/components/ui/texto";
import { Espacio, Radio, sombra } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import {
    guardarServidor,
    obtenerServidor,
    SERVIDOR_POR_DEFECTO,
    servidorEditable,
} from "@/lib/config";
import { useSesion } from "@/lib/sesion";

export default function Login() {
  const tema = useTheme();
  const insets = useSafeAreaInsets();
  const { ingresar } = useSesion();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [verClave, setVerClave] = useState(false);
  const [codigo, setCodigo] = useState("");
  const [pide2fa, setPide2fa] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [servidor, setServidor] = useState(obtenerServidor());
  const [editandoServidor, setEditandoServidor] = useState(false);

  async function enviar() {
    if (!email.trim() || !password) {
      setError("Ingrese su correo y contraseña.");
      return;
    }

    setEnviando(true);
    setError(null);

    const resultado = await ingresar(
      email,
      password,
      pide2fa ? codigo : undefined,
    );

    // Con un ingreso correcto la navegación cambia sola: el layout raíz deja de mostrar esta pantalla.
    if (!resultado.ok) {
      setEnviando(false);

      if (resultado.requiere2fa) {
        setPide2fa(true);
        setError(null);
      } else {
        setError(resultado.mensaje);
      }
    }
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      style={{ flex: 1, backgroundColor: tema.hero }}
    >
      <StatusBar style="light" />
      <ScrollConIndicador
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ flexGrow: 1 }}
        bounces={false}
      >
        <View
          style={[estilos.cabecera, { paddingTop: insets.top + Espacio.xxxl }]}
        >
          <Marca />
          <Texto
            variante="titulo"
            color="sobrePrimario"
            style={{ marginTop: Espacio.xl }}
          >
            Control WorldMS
          </Texto>
          <Texto
            style={{ color: "rgba(255,255,255,0.82)", textAlign: "center" }}
          >
            Plataforma de gestión y monitoreo
          </Texto>
        </View>

        <View
          style={[
            estilos.panel,
            {
              backgroundColor: tema.background,
              paddingBottom: insets.bottom + Espacio.xl,
            },
          ]}
        >
          <View
            style={[
              estilos.formulario,
              { backgroundColor: tema.surface, borderColor: tema.border },
              sombra(tema, 2),
            ]}
          >
            <View style={{ gap: 2 }}>
              <Texto variante="subtitulo">
                {pide2fa ? "Verificación en dos pasos" : "Iniciar sesión"}
              </Texto>
              <Texto variante="secundario">
                {pide2fa
                  ? "Ingrese el código de su aplicación de autenticación."
                  : "Use el mismo correo y contraseña de la plataforma web."}
              </Texto>
            </View>

            {error ? (
              <Aviso tono="danger" icono="alert-circle">
                {error}
              </Aviso>
            ) : null}

            {!servidor ? (
              <Aviso
                tono="warning"
                icono="server-outline"
                accion={{
                  titulo: "Configurar",
                  onPress: () => setEditandoServidor(true),
                }}
              >
                Falta configurar la dirección del servidor.
              </Aviso>
            ) : null}

            {pide2fa ? (
              <Campo
                rotulo="Código de verificación"
                icono="shield-checkmark-outline"
                value={codigo}
                onChangeText={setCodigo}
                keyboardType="number-pad"
                autoComplete="one-time-code"
                textContentType="oneTimeCode"
                maxLength={8}
                autoFocus
                returnKeyType="go"
                onSubmitEditing={enviar}
              />
            ) : (
              <>
                <Campo
                  rotulo="Correo"
                  icono="mail-outline"
                  value={email}
                  onChangeText={setEmail}
                  placeholder="nombre@empresa.cl"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="email"
                  textContentType="username"
                  returnKeyType="next"
                />
                <Campo
                  rotulo="Contraseña"
                  icono="lock-closed-outline"
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry={!verClave}
                  autoCapitalize="none"
                  autoComplete="current-password"
                  textContentType="password"
                  returnKeyType="go"
                  onSubmitEditing={enviar}
                  final={
                    <BotonIcono
                      icono={verClave ? "eye-off-outline" : "eye-outline"}
                      etiqueta={
                        verClave ? "Ocultar contraseña" : "Mostrar contraseña"
                      }
                      color={tema.textMuted}
                      tamano={36}
                      onPress={() => setVerClave((v) => !v)}
                    />
                  }
                />
              </>
            )}

            <Boton
              titulo={pide2fa ? "Verificar" : "Ingresar"}
              onPress={enviar}
              cargando={enviando}
              tamano="grande"
              ancho
            />

            {pide2fa ? (
              <Boton
                titulo="Volver"
                variante="texto"
                onPress={() => {
                  setPide2fa(false);
                  setCodigo("");
                  setError(null);
                }}
              />
            ) : null}
          </View>

          {/* En la app publicada el servidor no se puede cambiar (ver servidorEditable). */}
          {servidorEditable() ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Configurar servidor"
              hitSlop={12}
              onPress={() => setEditandoServidor(true)}
              style={estilos.servidor}
            >
              <Ionicons
                name="server-outline"
                size={14}
                color={tema.textMuted}
              />
              <Texto variante="secundario" color="tenue" numberOfLines={1}>
                {servidor
                  ? servidor.replace(/^https?:\/\//, "")
                  : "Servidor sin configurar"}
              </Texto>
            </Pressable>
          ) : null}
        </View>
      </ScrollConIndicador>

      {servidorEditable() ? (
        <ModalServidor
          visible={editandoServidor}
          actual={servidor}
          onCerrar={() => setEditandoServidor(false)}
          onGuardar={(url) => {
            setServidor(guardarServidor(url));
            setEditandoServidor(false);
          }}
        />
      ) : null}
    </KeyboardAvoidingView>
  );
}

function ModalServidor({
  visible,
  actual,
  onCerrar,
  onGuardar,
}: {
  visible: boolean;
  actual: string;
  onCerrar: () => void;
  onGuardar: (url: string) => void;
}) {
  const tema = useTheme();
  const [url, setUrl] = useState(actual);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onCerrar}
      onShow={() => setUrl(actual)}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={[estilos.fondoModal, { backgroundColor: tema.overlay }]}
      >
        <View style={[estilos.modal, { backgroundColor: tema.surface }]}>
          <Texto variante="subtitulo">Servidor</Texto>
          <Texto variante="secundario">
            Dirección de la plataforma Control WorldMS. Solo cámbiela si se lo
            indica el área de informática.
          </Texto>
          <Campo
            value={url}
            onChangeText={setUrl}
            placeholder="https://control.empresa.cl"
            keyboardType="url"
            autoCapitalize="none"
            autoCorrect={false}
            autoFocus
          />
          <View
            style={{
              flexDirection: "row",
              gap: Espacio.sm,
              justifyContent: "flex-end",
            }}
          >
            {SERVIDOR_POR_DEFECTO && url !== SERVIDOR_POR_DEFECTO ? (
              <Boton
                titulo="Restablecer"
                variante="texto"
                onPress={() => setUrl(SERVIDOR_POR_DEFECTO)}
              />
            ) : null}
            <Boton titulo="Cancelar" variante="secundario" onPress={onCerrar} />
            <Boton titulo="Guardar" onPress={() => onGuardar(url)} />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const estilos = StyleSheet.create({
  cabecera: {
    alignItems: "center",
    paddingHorizontal: Espacio.xxl,
    paddingBottom: 72,
    gap: 4,
  },
  panel: {
    flex: 1,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: Espacio.xl,
  },
  formulario: {
    marginTop: -44,
    padding: Espacio.xl,
    borderRadius: Radio.xl,
    borderWidth: StyleSheet.hairlineWidth,
    gap: Espacio.lg,
  },
  servidor: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    marginTop: Espacio.xxl,
  },
  fondoModal: {
    flex: 1,
    justifyContent: "center",
    padding: Espacio.xl,
  },
  modal: {
    borderRadius: Radio.xl,
    padding: Espacio.xl,
    gap: Espacio.md,
  },
});
