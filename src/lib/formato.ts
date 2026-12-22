const dos = (n: number) => String(n).padStart(2, '0');

/** Las fechas sin hora (YYYY-MM-DD) se leen como día local, no como medianoche UTC. */
export function aFecha(valor: string | number | Date | null | undefined): Date | null {
  if (valor === null || valor === undefined || valor === '') return null;
  if (valor instanceof Date) return valor;

  if (typeof valor === 'string') {
    const soloDia = /^(\d{4})-(\d{2})-(\d{2})$/.exec(valor);
    if (soloDia) return new Date(Number(soloDia[1]), Number(soloDia[2]) - 1, Number(soloDia[3]));
  }

  const fecha = new Date(valor);

  return Number.isNaN(fecha.getTime()) ? null : fecha;
}

export function fechaCorta(valor: string | number | Date | null | undefined): string {
  const f = aFecha(valor);

  return f ? `${dos(f.getDate())}/${dos(f.getMonth() + 1)}/${f.getFullYear()}` : '—';
}

export function hora(valor: string | number | Date | null | undefined): string {
  const f = aFecha(valor);

  return f ? `${dos(f.getHours())}:${dos(f.getMinutes())}` : '—';
}

export function fechaHora(valor: string | number | Date | null | undefined): string {
  const f = aFecha(valor);

  return f ? `${fechaCorta(f)} ${hora(f)}` : '—';
}

/** "Hoy 08:15", "Ayer 17:40" o la fecha completa. */
export function fechaAmigable(valor: string | number | Date | null | undefined): string {
  const f = aFecha(valor);

  if (!f) return '—';

  const dias = diasEntre(f, new Date());

  if (dias === 0) return `Hoy ${hora(f)}`;
  if (dias === 1) return `Ayer ${hora(f)}`;

  return fechaHora(f);
}

/** "hace 5 min", "hace 3 h", "hace 2 días". */
export function haceCuanto(valor: string | number | Date | null | undefined): string {
  const f = aFecha(valor);

  if (!f) return 'nunca';

  const minutos = Math.max(0, Math.round((Date.now() - f.getTime()) / 60000));

  if (minutos < 1) return 'recién';
  if (minutos < 60) return `hace ${minutos} min`;

  const horas = Math.round(minutos / 60);

  if (horas < 24) return `hace ${horas} h`;

  const dias = Math.round(horas / 24);

  return dias === 1 ? 'hace 1 día' : `hace ${dias} días`;
}

/** Días calendario desde `desde` hasta `hasta` (negativo si `hasta` es anterior). */
export function diasEntre(desde: Date, hasta: Date): number {
  const a = new Date(desde.getFullYear(), desde.getMonth(), desde.getDate()).getTime();
  const b = new Date(hasta.getFullYear(), hasta.getMonth(), hasta.getDate()).getTime();

  return Math.round((b - a) / 86400000);
}

export function miles(valor: number | null | undefined): string {
  if (valor === null || valor === undefined) return '—';

  return Math.round(valor)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

export function km(valor: number | null | undefined): string {
  return valor === null || valor === undefined ? 'Sin registro' : `${miles(valor)} km`;
}

export function tamano(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;

  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function iniciales(nombre: string): string {
  const partes = nombre.trim().split(/\s+/).filter(Boolean);

  return ((partes[0]?.[0] ?? '') + (partes.length > 1 ? partes[partes.length - 1][0] : '')).toUpperCase() || '?';
}

export function primerNombre(nombre: string): string {
  const primero = nombre.trim().split(/\s+/)[0] ?? '';

  return primero ? primero[0].toUpperCase() + primero.slice(1).toLowerCase() : '';
}

export function saludoPorHora(ahora = new Date()): string {
  const horaLocal = ahora.getHours();

  if (horaLocal >= 6 && horaLocal < 12) return 'Buenos días';
  if (horaLocal >= 12 && horaLocal < 19) return 'Buenas tardes';
  return 'Buenas noches';
}
