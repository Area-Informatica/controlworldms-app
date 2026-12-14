import * as Device from "expo-device";
import * as SecureStore from "expo-secure-store";
import Storage from "expo-sqlite/kv-store";
import {
    createContext,
    use,
    useEffect,
    useState,
    type PropsWithChildren,
} from "react";
import { Platform } from "react-native";

import { crearAlmacen, useAlmacen } from "@/lib/almacen";
import {
    alExpirarSesion,
    api,
    ApiError,
    definirToken,
    obtenerToken,
} from "@/lib/api";
import { borrarDatosDeSesion } from "@/lib/limpieza";
import type { Usuario } from "@/types";

const CLAVE_TOKEN = "token";
const CLAVE_USUARIO = "usuario";

/** Usuario con sesión, accesible desde código que no es de React (cola de envío). */
export const almacenSesion = crearAlmacen<{ usuario: Usuario | null }>({
  usuario: null,
});
let revisionUsuario = 0;

export async function refrescarUsuario(): Promise<void> {
  const token = obtenerToken();
  const usuarioId = almacenSesion.get().usuario?.id;
  if (!token || !usuarioId) return;
  const revision = ++revisionUsuario;
  const respuesta = await api<{ usuario: Usuario }>("/me");
  if (
    revision !== revisionUsuario ||
    token !== obtenerToken() ||
    usuarioId !== almacenSesion.get().usuario?.id ||
    respuesta.usuario.id !== usuarioId
  )
    return;
  Storage.setItemSync(CLAVE_USUARIO, JSON.stringify(respuesta.usuario));
  almacenSesion.set({ usuario: respuesta.usuario });
}

type ResultadoIngreso =
  | { ok: true }
  | { ok: false; requiere2fa: boolean; mensaje: string };

type Sesion = {
  usuario: Usuario | null;
  /** true mientras se lee la sesión guardada al abrir la app. */
  cargando: boolean;
  ingresar: (
    email: string,
    password: string,
    codigo2fa?: string,
  ) => Promise<ResultadoIngreso>;
  salir: () => Promise<void>;
};

const Contexto = createContext<Sesion | null>(null);

/**
 * Cierra la sesión en el teléfono: borra el token, el usuario y lo que se descargó con
 * ellos (ver borrarDatosDeSesion). Vale tanto para "Cerrar sesión" como para cuando el
 * servidor rechaza el token.
 */
async function olvidar() {
  definirToken(null);
  almacenSesion.set({ usuario: null });
  await SecureStore.deleteItemAsync(CLAVE_TOKEN).catch(() => {});
  await Storage.removeItem(CLAVE_USUARIO).catch(() => {});
  await borrarDatosDeSesion().catch(() => {});
}

export function useSesion(): Sesion {
  const valor = use(Contexto);

  if (!valor)
    throw new Error("useSesion debe usarse dentro de <ProveedorSesion>");

  return valor;
}

export function ProveedorSesion({ children }: PropsWithChildren) {
  const { usuario } = useAlmacen(almacenSesion);
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    let vigente = true;

    (async () => {
      try {
        // La sesión se restaura sin consultar al servidor para que la app abra sin señal.
        const token = await SecureStore.getItemAsync(CLAVE_TOKEN);
        const guardado = await Storage.getItem(CLAVE_USUARIO);

        if (vigente && token && guardado) {
          definirToken(token);
          almacenSesion.set({ usuario: JSON.parse(guardado) as Usuario });
        }
      } catch {
        // Sin sesión guardada o ilegible: se muestra el ingreso.
      } finally {
        if (vigente) setCargando(false);
      }
    })();

    alExpirarSesion(() => {
      olvidar();
    });

    return () => {
      vigente = false;
      alExpirarSesion(null);
    };
  }, []);

  async function ingresar(
    email: string,
    password: string,
    codigo2fa?: string,
  ): Promise<ResultadoIngreso> {
    try {
      const respuesta = await api<{ token: string; usuario: Usuario }>(
        "/login",
        {
          metodo: "POST",
          sinSesion: true,
          cuerpo: {
            email: email.trim().toLowerCase(),
            password,
            codigo_2fa: codigo2fa || undefined,
            device_name: `${Device.modelName ?? "Dispositivo"} (${Platform.OS})`,
          },
        },
      );

      await SecureStore.setItemAsync(CLAVE_TOKEN, respuesta.token);
      await Storage.setItem(CLAVE_USUARIO, JSON.stringify(respuesta.usuario));
      definirToken(respuesta.token);
      almacenSesion.set({ usuario: respuesta.usuario });

      return { ok: true };
    } catch (error) {
      if (error instanceof ApiError) {
        return {
          ok: false,
          requiere2fa:
            error.status === 403 && error.datos?.requiere_2fa === true,
          mensaje: error.message,
        };
      }

      return {
        ok: false,
        requiere2fa: false,
        mensaje: "No se pudo iniciar sesión.",
      };
    }
  }

  async function salir() {
    // Se avisa al servidor para revocar el token; si no hay señal igual se cierra en el teléfono.
    await api("/logout", { metodo: "POST", espera: 5000 }).catch(() => {});
    await olvidar();
  }

  return (
    <Contexto value={{ usuario, cargando, ingresar, salir }}>
      {children}
    </Contexto>
  );
}
