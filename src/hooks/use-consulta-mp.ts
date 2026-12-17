import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { api } from '@/lib/api';
import { recursosDemoActivos } from '@/lib/config';
import { mostrarLecturasDemo } from '@/lib/demo-monitoreo-mp';
import { useEnLinea } from '@/lib/red';

/** Consulta efímera: no conserva mediciones cuando cambia el permiso o se pierde la señal. */
export function useConsultaMp<T>(ruta: string, consulta?: Record<string, string | number | null | undefined>, intervalo = 60000) {
  const enLinea = useEnLinea();
  const [datos, setDatos] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);
  const [proximaActualizacion, setProximaActualizacion] = useState<number | null>(null);
  const generacion = useRef(0);
  const consultaSerializada = JSON.stringify(consulta ?? {});

  const cargar = useCallback(async () => {
    const turno = ++generacion.current;
    if (!enLinea || AppState.currentState !== 'active') {
      setDatos(null);
      setCargando(false);
      return;
    }
    setCargando(true);
    try {
      const parametros = JSON.parse(consultaSerializada);
      const respuesta = await api<T>(ruta, { consulta: parametros });
      if (turno === generacion.current) {
        setDatos(recursosDemoActivos() ? mostrarLecturasDemo(ruta, parametros, respuesta) : respuesta);
        setError(null);
      }
    } catch (e) {
      if (turno === generacion.current) {
        setDatos(null);
        setError(e instanceof Error ? e.message : 'No se pudo consultar el monitoreo.');
      }
    } finally {
      if (turno === generacion.current) setCargando(false);
    }
  }, [ruta, consultaSerializada, enLinea]);

  useFocusEffect(useCallback(() => {
    setDatos(null);
    setError(null);
    const actualizar = () => {
      setProximaActualizacion(Date.now() + intervalo);
      void cargar();
    };
    actualizar();
    const reloj = setInterval(actualizar, intervalo);
    const cambio = AppState.addEventListener('change', (estado) => {
      if (estado === 'active') cargar();
      else { generacion.current++; setDatos(null); setCargando(false); }
    });
    return () => { generacion.current++; clearInterval(reloj); cambio.remove(); };
  }, [cargar, intervalo]));

  return { datos, error, cargando, enLinea, cargar, proximaActualizacion };
}
