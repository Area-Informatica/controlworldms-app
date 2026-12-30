import type { CatalogoPermisos, SolicitudPermisoLocal } from "@/types";

export function formatearRut(valor: string): string {
  const limpio = valor.toUpperCase().replace(/[^0-9K]/g, "").slice(0, 9);
  if (limpio.length < 2) return limpio;
  return `${limpio.slice(0, -1).replace(/\B(?=(\d{3})+(?!\d))/g, ".")}-${limpio.slice(-1)}`;
}

export function fechaHoraPermisos(zonaHoraria: string, ahora = new Date()) {
  const partes = new Intl.DateTimeFormat("en-CA", {
    timeZone: zonaHoraria, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(ahora).reduce<Record<string, string>>((valores, parte) => {
    valores[parte.type] = parte.value;
    return valores;
  }, {});
  const hoy = `${partes.year}-${partes.month}-${partes.day}`;
  const siguiente = new Date(`${hoy}T12:00:00Z`);
  siguiente.setUTCDate(siguiente.getUTCDate() + 1);
  return { hoy, manana: siguiente.toISOString().slice(0, 10), hora: `${partes.hour}:${partes.minute}` };
}

function fechaValida(valor: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false;
  const fecha = new Date(`${valor}T00:00:00Z`);
  return Number.isFinite(fecha.getTime()) && fecha.toISOString().slice(0, 10) === valor;
}

export function rutValido(valor: string): boolean {
  const limpio = valor.toUpperCase().replace(/[^0-9K]/g, "");
  const cuerpo = limpio.slice(0, -1);
  const dv = limpio.slice(-1);

  if (!/^\d{1,8}$/.test(cuerpo) || Number(cuerpo) === 0 || !/^[0-9K]$/.test(dv)) {
    return false;
  }

  const suma = [...cuerpo].reverse().reduce(
    (total, digito, indice) => total + Number(digito) * (2 + (indice % 6)),
    0,
  );

  return "0123456789K"[(11 - (suma % 11)) % 11] === dv;
}

export function diasHabilesIncluidos(desde: string, hasta: string): number {
  const inicio = new Date(`${desde}T00:00:00Z`);
  const fin = new Date(`${hasta}T00:00:00Z`);

  if (!Number.isFinite(inicio.getTime()) || !Number.isFinite(fin.getTime()) || fin < inicio) {
    return 0;
  }

  let dias = 0;
  for (let fecha = inicio; fecha <= fin; fecha.setUTCDate(fecha.getUTCDate() + 1)) {
    const dia = fecha.getUTCDay();
    if (dia !== 0 && dia !== 6) dias++;
  }

  return dias;
}

export function minutosSolicitados(inicio: string, fin: string): number {
  const [horaInicio, minutoInicio] = inicio.split(":").map(Number);
  const [horaFin, minutoFin] = fin.split(":").map(Number);

  return (horaFin * 60 + minutoFin) - (horaInicio * 60 + minutoInicio);
}

export function validarSolicitudPermiso(
  solicitud: SolicitudPermisoLocal,
  catalogo: CatalogoPermisos,
): string | null {
  if (!rutValido(solicitud.rut)) return "Ingresa un RUT válido con su dígito verificador.";
  if (!catalogo.cargos.some((cargo) => cargo.id === solicitud.cargo_id)) return "Selecciona un cargo válido.";
  if (!catalogo.ubicaciones.some((ubicacion) => ubicacion.id === solicitud.ubicacion_id)) return "Selecciona una ubicación válida.";
  if (!catalogo.jefes.some((jefe) => jefe.id === solicitud.jefe_directo_id)) return "Selecciona un jefe directo.";
  if (!solicitud.motivo.trim()) return "Escribe el motivo del permiso.";
  if (solicitud.motivo.length > catalogo.reglas.motivo_max_caracteres) {
    return `El motivo admite hasta ${catalogo.reglas.motivo_max_caracteres} caracteres.`;
  }
  if (!fechaValida(solicitud.fecha_inicio)) return "Selecciona la fecha de inicio.";
  const actual = fechaHoraPermisos(catalogo.zona_horaria);

  if (solicitud.unidad === "dias") {
    if (!fechaValida(solicitud.fecha_fin)) return "Selecciona la fecha de término.";
    if (solicitud.fecha_inicio < actual.manana) {
      return "El permiso por días debe comenzar desde mañana.";
    }
    if (diasHabilesIncluidos(solicitud.fecha_inicio, solicitud.fecha_fin) < 1) {
      return "Selecciona al menos un día de lunes a viernes.";
    }
    return null;
  }

  if (solicitud.fecha_inicio < actual.hoy) {
    return "La fecha del permiso no puede estar en el pasado.";
  }
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(solicitud.hora_inicio) || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(solicitud.hora_fin)) {
    return "Selecciona las horas de inicio y término.";
  }
  if (minutosSolicitados(solicitud.hora_inicio, solicitud.hora_fin) <= 0) {
    return "El término debe ser posterior al inicio del permiso.";
  }

  if (solicitud.fecha_inicio === actual.hoy && solicitud.hora_inicio <= actual.hora) {
    return "La hora de inicio debe ser posterior a la hora actual.";
  }

  return null;
}
