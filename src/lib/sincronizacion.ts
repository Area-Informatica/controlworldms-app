import { useEffect } from "react";
import { AppState } from "react-native";

import { cargarCatalogoLocal, refrescarCatalogo } from "@/lib/catalogo";
import { almacenCola, prepararCola, sincronizar } from "@/lib/cola";
import { almacenColaPermisos, prepararColaPermisos, sincronizarPermisos } from "@/lib/permisos";
import { escucharRed } from "@/lib/red";
import { refrescarUsuario, useSesion } from "@/lib/sesion";

/** Cada cuánto se reintenta enviar mientras la app está abierta y queda algo en la cola. */
const INTERVALO_REINTENTO_MS = 60000;

/**
 * Mantiene el teléfono al día mientras hay sesión: carga lo guardado, y cada vez que
 * la app se abre, vuelve al frente o recupera conexión, envía los checklists pendientes
 * y actualiza el catálogo.
 */
export function useSincronizacion() {
  const { usuario } = useSesion();
  const usuarioId = usuario?.id ?? null;

  useEffect(() => {
    if (!usuarioId) return;

    let vigente = true;

    const ponerseAlDia = () => {
      refrescarUsuario().catch(() => {});
      sincronizar();
      sincronizarPermisos();
      refrescarCatalogo({ soloSiVencido: true });
    };

    (async () => {
      await cargarCatalogoLocal();
      await prepararCola().catch(() => {});
      await prepararColaPermisos().catch(() => {});

      if (vigente) {
        refrescarUsuario().catch(() => {});
        sincronizar();
        sincronizarPermisos();
        refrescarCatalogo();
      }
    })();

    const dejarDeEscucharRed = escucharRed(ponerseAlDia);

    const alCambiarEstado = AppState.addEventListener("change", (estado) => {
      if (estado === "active") ponerseAlDia();
    });

    const reintento = setInterval(() => {
      if (
        almacenCola.get().items.some((i) => i.estado === "pendiente") ||
        almacenColaPermisos.get().items.some((i) => i.estado === "pendiente")
      ) {
        sincronizar();
        sincronizarPermisos();
      }
    }, INTERVALO_REINTENTO_MS);

    return () => {
      vigente = false;
      dejarDeEscucharRed();
      alCambiarEstado.remove();
      clearInterval(reintento);
    };
  }, [usuarioId]);
}
