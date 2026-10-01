import Ionicons from '@expo/vector-icons/Ionicons';
import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { Boton, type NombreIcono } from '@/components/ui/boton';
import { Texto } from '@/components/ui/texto';
import { coloresDeTono, Espacio, Fuentes, Radio, sombra, type Tono } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** Superficie elevada. Con onPress se comporta como botón. */
export function Tarjeta({
  children,
  onPress,
  style,
  relleno = Espacio.lg,
  etiqueta,
}: {
  children: ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  relleno?: number;
  /** Texto para lectores de pantalla cuando la tarjeta es presionable. */
  etiqueta?: string;
}) {
  const tema = useTheme();
  const base = [
    estilos.tarjeta,
    { backgroundColor: tema.surface, borderColor: tema.border, padding: relleno },
    sombra(tema),
    style,
  ];

  if (!onPress) return <View style={base}>{children}</View>;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={etiqueta}
      onPress={onPress}
      style={({ pressed }) => [...base, pressed && { backgroundColor: tema.surfaceAlt }]}>
      {children}
    </Pressable>
  );
}

/** Píldora de estado. */
export function Etiqueta({ texto, tono = 'neutral', icono }: { texto: string; tono?: Tono; icono?: NombreIcono }) {
  const tema = useTheme();
  const c = coloresDeTono(tema, tono);

  return (
    <View style={[estilos.etiqueta, { backgroundColor: c.fondo, borderColor: c.borde }]}>
      {icono ? <Ionicons name={icono} size={12} color={c.texto} /> : null}
      <Texto style={{ color: c.texto, fontSize: 12, lineHeight: 16, fontFamily: Fuentes.semibold }}>{texto}</Texto>
    </View>
  );
}

/** Patente con aspecto de placa: es el dato por el que el conductor reconoce el vehículo. */
export function Patente({ valor, tamano = 'normal' }: { valor: string; tamano?: 'normal' | 'grande' }) {
  const tema = useTheme();
  const grande = tamano === 'grande';

  return (
    <View
      style={[
        estilos.patente,
        {
          borderColor: tema.borderStrong,
          backgroundColor: tema.surfaceAlt,
          paddingHorizontal: grande ? 14 : 10,
          paddingVertical: grande ? 6 : 3,
        },
      ]}>
      <Texto
        style={{
          fontFamily: Fuentes.bold,
          fontSize: grande ? 22 : 15,
          lineHeight: grande ? 28 : 20,
          letterSpacing: grande ? 2 : 1.2,
        }}>
        {valor}
      </Texto>
    </View>
  );
}

/** Mensaje destacado dentro de una pantalla (sin conexión, datos guardados, advertencias). */
export function Aviso({
  tono = 'info',
  icono,
  titulo,
  children,
  accion,
}: {
  tono?: Tono;
  icono?: NombreIcono;
  titulo?: string;
  children?: ReactNode;
  accion?: { titulo: string; onPress: () => void; cargando?: boolean };
}) {
  const tema = useTheme();
  const c = coloresDeTono(tema, tono);

  return (
    <View style={[estilos.aviso, { backgroundColor: c.fondo, borderColor: c.borde }]}>
      {icono ? <Ionicons name={icono} size={20} color={c.texto} style={{ marginTop: 1 }} /> : null}
      <View style={{ flex: 1, gap: 2 }}>
        {titulo ? <Texto variante="cuerpoMedio">{titulo}</Texto> : null}
        {typeof children === 'string' ? <Texto variante="secundario">{children}</Texto> : children}
        {accion ? (
          <Boton
            titulo={accion.titulo}
            onPress={accion.onPress}
            cargando={accion.cargando}
            variante="secundario"
            tamano="compacto"
            style={{ alignSelf: 'flex-start', marginTop: Espacio.sm }}
          />
        ) : null}
      </View>
    </View>
  );
}

export function EstadoVacio({
  icono,
  titulo,
  mensaje,
  accion,
}: {
  icono: NombreIcono;
  titulo: string;
  mensaje?: string;
  accion?: { titulo: string; onPress: () => void; icono?: NombreIcono };
}) {
  const tema = useTheme();

  return (
    <View style={estilos.vacio}>
      <View style={[estilos.vacioIcono, { backgroundColor: tema.primarySoft }]}>
        <Ionicons name={icono} size={30} color={tema.tint} />
      </View>
      <Texto variante="destacado" style={{ textAlign: 'center' }}>
        {titulo}
      </Texto>
      {mensaje ? (
        <Texto variante="secundario" style={{ textAlign: 'center' }}>
          {mensaje}
        </Texto>
      ) : null}
      {accion ? (
        <Boton titulo={accion.titulo} icono={accion.icono} onPress={accion.onPress} style={{ marginTop: Espacio.sm }} />
      ) : null}
    </View>
  );
}

export function Cargando({ mensaje }: { mensaje?: string }) {
  const tema = useTheme();

  return (
    <View style={estilos.vacio}>
      <ActivityIndicator size="large" color={tema.tint} />
      {mensaje ? <Texto variante="secundario">{mensaje}</Texto> : null}
    </View>
  );
}

/** Rótulo de sección con acción opcional a la derecha. */
export function TituloSeccion({
  titulo,
  accion,
  style,
}: {
  titulo: string;
  accion?: { titulo: string; onPress: () => void };
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[estilos.seccion, style]}>
      <Texto variante="subtitulo" accessibilityRole="header">
        {titulo}
      </Texto>
      {accion ? (
        <Pressable accessibilityRole="button" hitSlop={10} onPress={accion.onPress}>
          <Texto variante="secundarioMedio" color="acento">
            {accion.titulo}
          </Texto>
        </Pressable>
      ) : null}
    </View>
  );
}

/** Opción seleccionable dentro de un grupo (filtros, tipo de incidente, ubicación). */
export function Chip({
  texto,
  activo,
  onPress,
  tono = 'primary',
}: {
  texto: string;
  activo: boolean;
  onPress: () => void;
  tono?: Tono;
}) {
  const tema = useTheme();
  const c = coloresDeTono(tema, tono);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: activo }}
      onPress={onPress}
      style={[
        estilos.chip,
        {
          backgroundColor: activo ? c.fondo : tema.surface,
          borderColor: activo ? c.texto : tema.borderStrong,
        },
      ]}>
      <Texto variante="secundarioMedio" style={{ color: activo ? c.texto : tema.textSecondary }}>
        {texto}
      </Texto>
    </Pressable>
  );
}

/** Anillo de avance con el porcentaje al centro. */
export function AnilloProgreso({
  porcentaje,
  tamano = 56,
  grosor = 6,
  tono = 'primary',
  children,
}: {
  porcentaje: number;
  tamano?: number;
  grosor?: number;
  tono?: Tono;
  children?: ReactNode;
}) {
  const tema = useTheme();
  const radio = (tamano - grosor) / 2;
  const perimetro = 2 * Math.PI * radio;
  const avance = Math.min(100, Math.max(0, porcentaje));

  return (
    <View style={{ width: tamano, height: tamano, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={tamano} height={tamano} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={tamano / 2} cy={tamano / 2} r={radio} stroke={tema.border} strokeWidth={grosor} fill="none" />
        <Circle
          cx={tamano / 2}
          cy={tamano / 2}
          r={radio}
          stroke={coloresDeTono(tema, tono).texto}
          strokeWidth={grosor}
          strokeLinecap="round"
          strokeDasharray={`${perimetro} ${perimetro}`}
          strokeDashoffset={perimetro * (1 - avance / 100)}
          fill="none"
        />
      </Svg>
      {children ?? (
        <Texto style={{ fontFamily: Fuentes.bold, fontSize: tamano * 0.26, lineHeight: tamano * 0.34 }}>
          {Math.round(avance)}%
        </Texto>
      )}
    </View>
  );
}

/** Dato con su rótulo, para fichas. */
export function Dato({ rotulo, valor, style }: { rotulo: string; valor: string; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ gap: 2 }, style]}>
      <Texto variante="rotulo" color="tenue">
        {rotulo}
      </Texto>
      <Texto variante="cuerpoMedio">{valor}</Texto>
    </View>
  );
}

export function Separador() {
  const tema = useTheme();

  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: tema.border }} />;
}

const estilos = StyleSheet.create({
  tarjeta: {
    borderRadius: Radio.lg,
    borderWidth: StyleSheet.hairlineWidth,
  },
  etiqueta: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radio.pill,
    borderWidth: 1,
  },
  patente: {
    alignSelf: 'flex-start',
    borderWidth: 1.5,
    borderRadius: Radio.sm,
  },
  aviso: {
    flexDirection: 'row',
    gap: Espacio.md,
    padding: Espacio.md,
    borderRadius: Radio.md,
    borderWidth: 1,
  },
  vacio: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Espacio.sm,
    padding: Espacio.xxxl,
  },
  vacioIcono: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Espacio.xs,
  },
  seccion: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  chip: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: Radio.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
