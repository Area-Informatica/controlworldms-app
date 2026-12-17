import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { PanelMp } from '@/components/monitoreo-mp/panel';
import { BotonIcono } from '@/components/ui/boton';
import { Texto } from '@/components/ui/texto';
import { Espacio, Radio } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { fechaIsoMp, inicioSemanaMp } from '@/lib/monitoreo-mp';

const DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

export function SelectorPeriodoMp({ tipo, fecha, elegir, cerrar }: {
  tipo: 'semanal' | 'mensual';
  fecha: Date;
  elegir: (fecha: Date) => void;
  cerrar: () => void;
}) {
  const tema = useTheme();
  const [mesVisible, setMesVisible] = useState(() => new Date(fecha.getFullYear(), fecha.getMonth(), 1));
  const semanal = tipo === 'semanal';
  const anio = mesVisible.getFullYear();
  const mes = mesVisible.getMonth();
  const inicioMes = new Date(anio, mes, 1);
  const primerDia = (inicioMes.getDay() + 6) % 7;
  const cantidadDias = new Date(anio, mes + 1, 0).getDate();
  const lunes = fechaIsoMp(inicioSemanaMp(fecha));
  const opciones = semanal
    ? Array.from({ length: primerDia + cantidadDias }, (_, indice) => indice < primerDia ? null : new Date(anio, mes, indice - primerDia + 1))
    : Array.from({ length: 12 }, (_, indice) => new Date(anio, indice, 1));

  function mover(paso: number) {
    setMesVisible((actual) => semanal
      ? new Date(actual.getFullYear(), actual.getMonth() + paso, 1)
      : new Date(actual.getFullYear() + paso, 0, 1));
  }

  return (
    <PanelMp titulo={semanal ? 'Seleccionar fecha' : 'Seleccionar mes'} cerrar={cerrar}>
      <View style={{ gap: Espacio.sm }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Espacio.xs }}>
          <BotonIcono icono="chevron-back" etiqueta={semanal ? 'Mes anterior del calendario' : 'Año anterior'} onPress={() => mover(-1)} />
          <Texto variante="cuerpoMedio" style={{ textAlign: 'center', flex: 1, textTransform: 'capitalize' }}>
            {semanal ? inicioMes.toLocaleDateString('es-CL', { month: 'long', year: 'numeric' }) : anio}
          </Texto>
          <BotonIcono icono="chevron-forward" etiqueta={semanal ? 'Mes siguiente del calendario' : 'Año siguiente'} onPress={() => mover(1)} />
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {semanal ? DIAS.map((dia) => <Texto key={dia} variante="secundario" style={{ width: '14.28%', textAlign: 'center' }}>{dia}</Texto>) : null}
          {opciones.map((opcion, indice) => {
            const ancho = semanal ? '14.28%' : '33.33%';
            if (!opcion) return <View key={indice} style={{ width: ancho }} />;
            const seleccionada = semanal
              ? fechaIsoMp(inicioSemanaMp(opcion)) === lunes
              : opcion.getMonth() === fecha.getMonth() && anio === fecha.getFullYear();
            return (
              <Pressable
                key={fechaIsoMp(opcion)}
                accessibilityRole="button"
                accessibilityLabel={opcion.toLocaleDateString('es-CL', semanal ? { dateStyle: 'long' } : { month: 'long', year: 'numeric' })}
                accessibilityState={{ selected: seleccionada }}
                onPress={() => elegir(opcion)}
                style={({ pressed }) => ({
                  width: ancho,
                  minHeight: 48,
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: Radio.sm,
                  backgroundColor: pressed ? tema.border : seleccionada ? tema.primarySoft : tema.surface,
                })}
              >
                <Texto variante="cuerpoMedio" color={seleccionada ? 'acento' : 'texto'} style={{ textTransform: 'capitalize' }}>
                  {semanal ? opcion.getDate() : opcion.toLocaleDateString('es-CL', { month: 'short' })}
                </Texto>
              </Pressable>
            );
          })}
        </View>
      </View>
    </PanelMp>
  );
}
