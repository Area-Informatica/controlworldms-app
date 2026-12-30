import type { Usuario } from "@/types";

export type Modulo = "checklist" | "camaras" | "monitoreo_mp" | "permisos";

export function puedeAccederModulo(
  usuario: Usuario | null,
  modulo: Modulo,
): boolean {
  if (!usuario) return false;
  return (usuario.modulos ?? ["checklist"]).includes(modulo);
}
