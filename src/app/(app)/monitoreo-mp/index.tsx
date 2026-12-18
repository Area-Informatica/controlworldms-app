import { router, useIsFocused } from 'expo-router';
import { useRef, useState } from 'react';
import { FlatList, RefreshControl, View } from 'react-native';

import { Aviso, Cargando, EstadoVacio, Etiqueta, Tarjeta } from '@/components/ui/basicos';
import { MapaMp, type VistaMapaMp } from '@/components/monitoreo-mp/mapa';
import { ObservacionesMp } from '@/components/monitoreo-mp/observaciones';
import { PanelMp } from '@/components/monitoreo-mp/panel';
import { ResumenEquipoMp, type ResumenHoraMp } from '@/components/monitoreo-mp/resumen-equipo';
import { AlertasMp } from '@/components/monitoreo-mp/alertas';
import { Boton } from '@/components/ui/boton';
import { Campo } from '@/components/ui/campo';
import { Texto } from '@/components/ui/texto';
import { renderScrollConIndicador } from '@/components/ui/desplazamiento';
import { Espacio } from '@/constants/theme';
import { useConsultaMp } from '@/hooks/use-consulta-mp';
import { useTheme } from '@/hooks/use-theme';
import { useUnidadMp } from '@/hooks/use-unidad-mp';
import { recursosDemoActivos } from '@/lib/config';
import { estadoEquipoMp, ETIQUETAS_MP, filtrarEquiposMp, valorMp, type UnidadMp } from '@/lib/monitoreo-mp';
import type { EquipoMp } from '@/types';

type PanelTablero = { tipo: 'mapa' } | { tipo: 'resumen' | 'alertas' | 'notas'; equipoId: string };

export default function MonitoreoMp() {
  const tema = useTheme();
  const demo = recursosDemoActivos();
  const enfocada = useIsFocused();
  const { datos, error, cargando, enLinea, cargar } = useConsultaMp<{ equipos: EquipoMp[] }>('/mp/equipos');
  const [busqueda, setBusqueda] = useState('');
  const { unidad, cambiarUnidad } = useUnidadMp();
  const [mapaVisible, setMapaVisible] = useState(true);
  const [mapaInteractivo, setMapaInteractivo] = useState(false);
  const [panel, setPanel] = useState<PanelTablero | null>(null);
  const vistaMapa = useRef<VistaMapaMp | null>(null);
  const equipos = filtrarEquiposMp(datos?.equipos ?? [], busqueda).sort((a, b) => (a.centro_costo ?? '').localeCompare(b.centro_costo ?? '', 'es') || a.nombre.localeCompare(b.nombre, 'es'));
  const conectados = (datos?.equipos ?? []).filter((e) => estadoEquipoMp(e.ultima_lectura?.sensor_timestamp) === 'En línea').length;
  const equipoSeleccionado = panel && panel.tipo !== 'mapa' ? datos?.equipos.find((equipo) => equipo.device_id === panel.equipoId) : undefined;
  const mapaCompleto = enfocada && enLinea && panel?.tipo === 'mapa';
  const cerrarPanel = () => setPanel(null);
  const abrirResumen = (equipoId: string) => setPanel({ tipo: 'resumen', equipoId });
  const memoriaMapa = {
    leer: () => vistaMapa.current,
    guardar: (vista: VistaMapaMp | null) => { vistaMapa.current = vista; },
  };

  return (
    <View style={{ flex: 1, backgroundColor: tema.background }}>
      <FlatList
        renderScrollComponent={renderScrollConIndicador}
        data={equipos}
        keyExtractor={(item) => String(item.id)}
        initialNumToRender={8}
        windowSize={5}
        scrollEnabled={!mapaInteractivo}
        contentContainerStyle={{ padding: Espacio.lg, paddingBottom: Espacio.xxxl, gap: Espacio.md, flexGrow: 1 }}
        refreshControl={<RefreshControl enabled={!mapaInteractivo} refreshing={cargando} onRefresh={cargar} tintColor={tema.tint} />}
        ListHeaderComponent={
          <View style={{ gap: Espacio.md, marginBottom: Espacio.md }}>
            <Texto variante="titulo">Material particulado</Texto>
            {demo ? <Aviso titulo="Lecturas de demostración" /> : null}
            {!enLinea ? <Aviso tono="warning" titulo="Sin conexión">El monitoreo requiere conexión a internet.</Aviso> : null}
            {error ? <Aviso tono="danger" titulo="No se pudo actualizar" accion={{ titulo: 'Reintentar', onPress: cargar }}>{error}</Aviso> : null}
            <Boton titulo={mapaVisible ? 'Ocultar mapa' : 'Ver mapa'} variante="secundario" onPress={() => { setMapaVisible(!mapaVisible); setMapaInteractivo(false); }} />
            {mapaVisible && enLinea && datos && !mapaCompleto ? (
              <MapaMp equipos={equipos} seleccionar={abrirResumen} alInteractuar={setMapaInteractivo} ampliar={() => setPanel({ tipo: 'mapa' })} memoria={memoriaMapa} />
            ) : null}
            <Texto variante="secundario">{conectados} equipos en línea · Actualización cada 60 segundos</Texto>
            <Campo icono="search-outline" placeholder="Buscar equipo, ubicación o centro" accessibilityLabel="Buscar equipo" value={busqueda} onChangeText={setBusqueda} />
            <Boton titulo={`Unidad: ${unidad}`} variante="secundario" onPress={cambiarUnidad} />
          </View>
        }
        ListEmptyComponent={cargando && !datos ? <Cargando /> : enLinea && !error ? <EstadoVacio icono="cloud-outline" titulo={busqueda ? 'Sin resultados' : 'Sin equipos disponibles'} mensaje={busqueda ? 'Pruebe con otra búsqueda.' : 'No hay equipos activos disponibles para su cuenta.'} /> : undefined}
        renderItem={({ item, index }) => (
          <View style={{ gap: Espacio.sm }}>
            {index === 0 || equipos[index - 1].centro_costo !== item.centro_costo ? <Texto variante="subtitulo">{item.centro_costo || 'Sin centro de costo'}</Texto> : null}
            <FichaEquipo equipo={item} unidad={unidad} abrir={() => abrirResumen(item.device_id)} />
          </View>
        )}
      />
      {mapaCompleto && datos ? (
        <PanelMp titulo="Mapa en pantalla completa" cerrar={cerrarPanel} completo>
          <MapaMp equipos={equipos} seleccionar={abrirResumen} completa memoria={memoriaMapa} />
        </PanelMp>
      ) : enfocada && enLinea && equipoSeleccionado && panel && panel.tipo !== 'mapa' ? (
        <PanelMp
          titulo={panel.tipo === 'resumen' ? 'Resumen del equipo' : panel.tipo === 'notas' ? 'Notas del equipo' : 'Historial de alertas'}
          subtitulo={demo && panel.tipo === 'resumen' ? `${equipoSeleccionado.nombre} · Lecturas de demostración` : equipoSeleccionado.nombre}
          cerrar={cerrarPanel}
          volver={panel.tipo === 'resumen' ? undefined : () => abrirResumen(equipoSeleccionado.device_id)}
        >
          {panel.tipo === 'resumen' ? (
            <View style={{ gap: Espacio.md }}>
              <ResumenEquipoMp equipo={equipoSeleccionado} unidad={unidad} abrirNotas={() => setPanel({ tipo: 'notas', equipoId: equipoSeleccionado.device_id })} />
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Espacio.sm }}>
                <Boton titulo="Historial de alertas" variante="secundario" onPress={() => setPanel({ tipo: 'alertas', equipoId: equipoSeleccionado.device_id })} />
                <Boton titulo="Ver detalle" onPress={() => router.push({ pathname: '/monitoreo-mp/[id]', params: { id: equipoSeleccionado.device_id } })} />
              </View>
            </View>
          ) : panel.tipo === 'notas' ? (
            <ObservacionesMp device={equipoSeleccionado.device_id} alGuardar={cargar} />
          ) : (
            <AlertasMp device={equipoSeleccionado.device_id} unidad={unidad} />
          )}
        </PanelMp>
      ) : null}
    </View>
  );
}

function FichaEquipo({ equipo, unidad, abrir }: {
  equipo: EquipoMp; unidad: UnidadMp; abrir: () => void;
}) {
  const resumen = useConsultaMp<ResumenHoraMp>(`/mp/equipos/${encodeURIComponent(equipo.device_id)}/resumen`, { range: '1h' });
  const estado = estadoEquipoMp(equipo.ultima_lectura?.sensor_timestamp);
  return (
    <Tarjeta>
      <View style={{ gap: Espacio.sm }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: Espacio.sm }}>
          <Texto variante="destacado" style={{ flex: 1 }}>{equipo.nombre}</Texto>
          <Etiqueta texto={estado} tono={estado === 'En línea' ? 'success' : estado === 'Desactualizado' ? 'warning' : 'danger'} />
        </View>
        <Texto variante="secundario">{equipo.ubicacion || equipo.device_id}</Texto>
        <View style={{ gap: Espacio.xs }}>
          <Texto variante="secundario">Promedio 1 h · {unidad}</Texto>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Espacio.md }}>
            {equipo.parametros_visibles.map((particula) => (
              <View key={particula}>
                <Texto variante="secundario">{ETIQUETAS_MP[particula]}</Texto>
                <Texto variante="cuerpoMedio">{valorMp(resumen.datos?.promedios[particula], unidad)}</Texto>
              </View>
            ))}
          </View>
          {resumen.error ? <Texto variante="secundario">No se pudo cargar el promedio.</Texto> : null}
        </View>
        <Boton titulo="Ver resumen" variante="secundario" onPress={abrir} />
      </View>
    </Tarjeta>
  );
}
