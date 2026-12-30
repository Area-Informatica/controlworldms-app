/**
 * Formas de los datos que entrega la API móvil del backend
 * (controlworldms: App\Services\Vehiculos\AppMovilPresenter).
 */

export type Usuario = {
  id: number;
  nombre: string;
  email: string;
  foto_url: string | null;
  roles: string[];
  modulos?: ("checklist" | "camaras" | "monitoreo_mp" | "permisos")[];
};

export type ParticulaMp = 'pm1' | 'pm25' | 'pm4' | 'pm10' | 'tsp_average';
export type LecturaMp = Record<ParticulaMp, number | null> & { sensor_timestamp: string | null };
export type DisponibilidadMp = {
  uptime_percent: number;
  active_minutes: number;
  expected_minutes: number;
  blocks: { active: boolean; label: string }[];
  from?: string;
  to?: string;
};
export type EquipoMp = {
  id: number;
  device_id: string;
  nombre: string;
  ubicacion: string | null;
  centro_costo: string | null;
  faena?: string | null;
  numero_serie?: string | null;
  lat: number | null;
  lng: number | null;
  particula_medida: ParticulaMp;
  parametros_visibles: ParticulaMp[];
  linea_base: number;
  alertas_activas: boolean;
  alertas_umbral_pct: number | null;
  ultima_lectura: LecturaMp | null;
  observaciones_count: number;
  ultima_observacion: ObservacionMp | null;
};
export type ObservacionMp = { id: number; observacion: string; registrada_at: string | null; registrada_por: string };

export type EstadoDocumento =
  | "activo"
  | "por_vencer"
  | "vencido"
  | "sin_documento";

export type Camara = {
  id: number;
  nombre: string;
  ubicacion: string | null;
  tipo: "imou" | "ip_direct";
};

export type GrupoCamaras = {
  id: number;
  nombre: string;
  descripcion: string | null;
  camaras: Camara[];
};

export type TransmisionCamara =
  | { tipo: "webrtc"; url: string }
  | {
      tipo: "imou";
      device_id: string;
      canal: string;
      kit_token: string;
      sdk_base_url: string;
    };

export type DocumentoVehiculo = {
  /** null cuando el perfil documental lo exige y el vehículo todavía no lo tiene. */
  id: number | null;
  tipo_documento_id: number;
  nombre: string;
  fecha_inicial: string | null;
  fecha_termino: string | null;
  dias_alerta: number;
  estado: EstadoDocumento;
  tiene_archivo: boolean;
  actualizado_en: string | null;
};

export type Severidad = "BAJA" | "MEDIA" | "ALTA" | "CRITICA";

export type Incidente = {
  id: number;
  tipo: string;
  tipo_label: string;
  severidad: Severidad;
  ubicacion: string | null;
  descripcion: string;
  estado: string;
  estado_label: string;
  fecha_reporte: string | null;
  usuario: string | null;
  foto_url: string | null;
};

export type Vehiculo = {
  id: number;
  patente: string;
  marca: string | null;
  modelo: string | null;
  anio: number | string | null;
  status: string;
  tipo_combustible: string | null;
  tipo_vehiculo_id: number | null;
  tipo_vehiculo: string | null;
  proyecto: string | null;
  centro_costo: string | null;
  kilometraje: number | null;
  kilometraje_proxima_mantencion: number | null;
  fecha_ultima_mantencion: string | null;
  documentos: DocumentoVehiculo[];
  incidentes_pendientes: Incidente[];
};

export type ClaseItem = "SI_NO" | "FOTO" | "DOCUMENTO";

export type ItemPlantilla = {
  id: number;
  nombre: string;
  descripcion: string | null;
  clase: ClaseItem;
  categoria: string | null;
  tipo_documento_id: number | null;
  obligatorio: boolean;
};

export type Plantilla = {
  id: number;
  nombre: string;
  descripcion: string | null;
  tipo_vehiculo_id: number;
  items: ItemPlantilla[];
};

export type Catalogo = {
  generado_en: string;
  /** Por qué el usuario no alcanza ningún vehículo; null cuando sí alcanza alguno. */
  sin_acceso: string | null;
  vehiculos: Vehiculo[];
  plantillas: Plantilla[];
  catalogos: {
    tipos_incidente: Record<string, string>;
    severidades: Record<Severidad, string>;
    ubicaciones: string[];
  };
};

export type EstadoRegistro = "PENDIENTE" | "APROBADO" | "RECHAZADO";

export type ChecklistResumen = {
  id: number;
  client_uuid: string | null;
  vehiculo: {
    id: number;
    patente: string | null;
    marca: string | null;
    modelo: string | null;
  };
  plantilla: string | null;
  estado: EstadoRegistro;
  firma_pendiente: boolean;
  fecha: string | null;
  /** Última modificación en el servidor (firma, aprobación, rechazo). Versiona el PDF guardado. */
  actualizado_en: string | null;
  kilometraje: number | null;
  total_items: number;
  no_aplica: number;
  cumplen: number;
  no_cumplen: number;
  porcentaje: number;
  incidentes: number;
};

export type ItemRegistro = {
  id: number;
  item_id: number;
  nombre: string;
  descripcion: string | null;
  categoria: string | null;
  clase: ClaseItem;
  cumple: boolean;
  no_aplica: boolean;
  observaciones: string | null;
  adjuntos: string[];
};

export type ChecklistDetalle = ChecklistResumen & {
  usuario: string | null;
  supervisor: string | null;
  motivo_rechazo: string | null;
  observaciones: string | null;
  observaciones_supervisor: string | null;
  firma_usuario_url: string | null;
  firma_supervisor_url: string | null;
  foto_vehiculo_supervisor_url: string | null;
  url_firma_supervisor: string | null;
  items: ItemRegistro[];
  incidentes_detalle: Incidente[];
};

export type Historial = {
  data: ChecklistResumen[];
  meta: { pagina: number; ultima_pagina: number; total: number };
  totales: {
    total: number;
    pendientes: number;
    aprobados: number;
    rechazados: number;
  };
};

export type CatalogoPermisos = {
  generado_en: string;
  zona_horaria: string;
  usuario: { id: number; nombre: string };
  cargos: { id: number; nombre: string }[];
  ubicaciones: { id: number; nombre: string }[];
  jefes: { id: number; nombre: string; email: string }[];
  horarios_oficina: { nombre: string; inicio: string; fin: string }[];
  reglas: {
    motivo_max_caracteres: number;
    minutos_con_goce: number;
    fecha_minima_horas: string;
    fecha_minima_dias: string;
    dias_habiles: number[];
    firma_mime: "image/png";
    firma_max_bytes: number;
  };
};

export type SolicitudPermisoLocal = {
  rut: string;
  cargo_id: number;
  ubicacion_id: number;
  motivo: string;
  jefe_directo_id: number;
  unidad: "horas" | "dias";
  fecha_inicio: string;
  fecha_fin: string;
  hora_inicio: string;
  hora_fin: string;
  firma_uri: string;
};

export type PermisoResumen = {
  id: number;
  estado: "pendiente" | "aprobado" | "rechazado";
  solicitante: { id: number; nombre: string };
  jefe_directo: { id: number; nombre: string };
  rut: string;
  cargo: string;
  ubicacion: string;
  motivo: string;
  unidad: "horas" | "dias";
  fecha_inicio: string;
  fecha_fin: string;
  fecha_fin_inclusiva: string;
  dias_habiles: number | null;
  minutos_solicitados: number | null;
  con_goce: boolean;
  creado_en: string;
  firmado_trabajador_en: string;
  resuelto_en: string | null;
  motivo_rechazo: string | null;
  puede_resolver: boolean;
  pdf_url: string | null;
};

export type ListaPermisos = {
  data: PermisoResumen[];
  meta: { pagina: number; ultima_pagina: number; total: number };
};

export type EstadoEnvioPermiso = "pendiente" | "enviando" | "error" | "enviado";

export type PermisoPendiente = {
  uuid: string;
  usuario_id: number;
  solicitud: SolicitudPermisoLocal;
  estado: EstadoEnvioPermiso;
  intentos: number;
  ultimo_error: string | null;
  creado_en: string;
  registro_id: number | null;
  enviado_en: string | null;
};

/* ---------- Checklist en el teléfono (borrador y cola de envío) ---------- */

/** null = todavía sin responder. */
export type Respuesta = "cumple" | "no_cumple" | "no_aplica" | null;

export type RespuestaItem = {
  respuesta: Respuesta;
  observaciones: string;
  /** URI local de la foto (ítems de clase FOTO). */
  foto: string | null;
};

export type IncidenteNuevo = {
  tipo: string;
  severidad: Severidad;
  ubicacion: string;
  descripcion: string;
  foto: string | null;
};

/** Lo que se guarda en la cola: suficiente para armar el envío sin volver a consultar nada. */
export type CargaChecklist = {
  client_uuid: string;
  vehiculo_id: number;
  checklist_base_id: number;
  kilometraje: number;
  realizado_en: string;
  detalles: {
    item_id: number;
    cumple: boolean;
    no_aplica: boolean;
    observaciones: string | null;
  }[];
  fotos: { item_id: number; uri: string }[];
  incidentes: {
    tipo: string;
    severidad: Severidad;
    ubicacion: string | null;
    descripcion: string;
    foto: string | null;
  }[];
  firma: string;
};

export type ResumenLocal = {
  total: number;
  cumplen: number;
  no_cumplen: number;
  no_aplica: number;
  porcentaje: number;
  incidentes: number;
};

export type EstadoEnvio = "pendiente" | "enviando" | "error" | "enviado";

export type ChecklistPendiente = {
  uuid: string;
  usuario_id: number;
  vehiculo_id: number;
  patente: string;
  vehiculo_desc: string;
  plantilla: string;
  carga: CargaChecklist;
  resumen: ResumenLocal;
  estado: EstadoEnvio;
  intentos: number;
  ultimo_error: string | null;
  realizado_en: string;
  registro_id: number | null;
  url_firma_supervisor: string | null;
  enviado_en: string | null;
};
