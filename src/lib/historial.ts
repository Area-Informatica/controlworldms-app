import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

import { api, ApiError } from '@/lib/api';
import { guardarCache, leerCache } from '@/lib/db';
import { useSesion } from '@/lib/sesion';
import type { ChecklistDetalle, ChecklistResumen, EstadoRegistro, Historial } from '@/types';

/**
 * Historial de checklists del usuario (los que ya están en el servidor).
 * La primera página y cada detalle abierto se guardan en la base local para poder
 * consultarlos sin conexión.
 */

type EstadoHistorial = {
  registros: ChecklistResumen[];
  totales: Historial['totales'] | null;
  cargando: boolean;
  refrescando: boolean;
  cargandoMas: boolean;
  hayMas: boolean;
  error: string | null;
  /** true cuando lo que se muestra viene de la base local porque no hubo conexión. */
  desdeCache: boolean;
};

const INICIAL: EstadoHistorial = {
  registros: [],
  totales: null,
  cargando: true,
  refrescando: false,
  cargandoMas: false,
  hayMas: false,
  error: null,
  desdeCache: false,
};

export function useHistorial(filtro: EstadoRegistro | null) {
  const { usuario } = useSesion();
  const [estado, setEstado] = useState<EstadoHistorial>(INICIAL);
  const pagina = useRef(1);
  const pedido = useRef(0);
  const clave = `historial:${usuario?.id ?? 0}:${filtro ?? 'todos'}`;

  const cargar = useCallback(
    async (modo: 'inicial' | 'refrescar' | 'mas') => {
      const turno = ++pedido.current;
      const numero = modo === 'mas' ? pagina.current + 1 : 1;

      setEstado((previo) => ({
        ...previo,
        cargando: modo === 'inicial' && previo.registros.length === 0,
        refrescando: modo === 'refrescar',
        cargandoMas: modo === 'mas',
        error: null,
      }));

      if (modo === 'inicial') {
        const guardado = await leerCache<Historial>(clave).catch(() => null);

        if (guardado && turno === pedido.current) {
          setEstado((previo) => ({
            ...previo,
            registros: guardado.valor.data,
            totales: guardado.valor.totales,
            cargando: false,
            desdeCache: true,
          }));
        }
      }

      try {
        const respuesta = await api<Historial>('/checklists', {
          consulta: { page: numero, estado: filtro, por_pagina: 20 },
        });

        if (turno !== pedido.current) return;

        pagina.current = numero;

        if (numero === 1) guardarCache(clave, respuesta).catch(() => {});

        setEstado((previo) => ({
          registros: numero === 1 ? respuesta.data : [...previo.registros, ...respuesta.data],
          totales: respuesta.totales,
          cargando: false,
          refrescando: false,
          cargandoMas: false,
          hayMas: respuesta.meta.pagina < respuesta.meta.ultima_pagina,
          error: null,
          desdeCache: false,
        }));
      } catch (error) {
        if (turno !== pedido.current) return;

        setEstado((previo) => ({
          ...previo,
          cargando: false,
          refrescando: false,
          cargandoMas: false,
          // Sin conexión y con datos guardados no es un error: se avisa con desdeCache.
          error:
            error instanceof ApiError && error.sinConexion && previo.registros.length > 0
              ? null
              : error instanceof ApiError
                ? error.message
                : 'No se pudo cargar el historial.',
        }));
      }
    },
    [clave, filtro]
  );

  useEffect(() => {
    setEstado(INICIAL);
    cargar('inicial');
  }, [cargar]);

  const refrescar = useCallback(() => {
    cargar('refrescar');
  }, [cargar]);

  return {
    ...estado,
    refrescar,
    cargarMas: () => {
      if (estado.hayMas && !estado.cargandoMas && !estado.cargando) cargar('mas');
    },
  };
}

type EstadoDetalle = {
  detalle: ChecklistDetalle | null;
  cargando: boolean;
  error: string | null;
  /** true cuando se muestra la copia guardada porque no hubo conexión. */
  desdeCache: boolean;
};

/** Entrega primero la copia guardada (si hay) y después la versión del servidor. */
async function cargarDetalle(id: number, emitir: (cambios: Partial<EstadoDetalle>) => void): Promise<void> {
  const clave = `checklist:${id}`;
  const guardado = await leerCache<ChecklistDetalle>(clave).catch(() => null);

  if (guardado) emitir({ detalle: guardado.valor, desdeCache: true, cargando: false, error: null });

  try {
    const { checklist } = await api<{ checklist: ChecklistDetalle }>(`/checklists/${id}`);

    emitir({ detalle: checklist, desdeCache: false, cargando: false, error: null });
    guardarCache(clave, checklist).catch(() => {});
  } catch (e) {
    emitir({
      cargando: false,
      error: guardado ? null : e instanceof ApiError ? e.message : 'No se pudo cargar el checklist.',
    });
  }
}

export function useChecklistDetalle(id: number) {
  const [estado, setEstado] = useState<EstadoDetalle>({ detalle: null, cargando: true, error: null, desdeCache: false });

  useEffect(() => {
    let vigente = true;

    cargarDetalle(id, (cambios) => {
      if (vigente) setEstado((previo) => ({ ...previo, ...cambios }));
    });

    return () => {
      vigente = false;
    };
  }, [id]);

  const recargar = useCallback(
    () => cargarDetalle(id, (cambios) => setEstado((previo) => ({ ...previo, ...cambios }))),
    [id]
  );

  return { ...estado, recargar };
}

/** Vuelve a pedir los datos cada vez que la pantalla recupera el foco (no en la primera carga). */
export function useRefrescarAlVolver(refrescar: () => void) {
  const primeraVez = useRef(true);

  useFocusEffect(
    useCallback(() => {
      if (primeraVez.current) {
        primeraVez.current = false;
        return;
      }

      refrescar();
    }, [refrescar])
  );
}
