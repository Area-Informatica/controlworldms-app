import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { useState } from 'react';
import { View } from 'react-native';

import { Aviso, Tarjeta } from '@/components/ui/basicos';
import { Boton } from '@/components/ui/boton';
import { Campo } from '@/components/ui/campo';
import { Texto } from '@/components/ui/texto';
import { Espacio } from '@/constants/theme';
import { cabecerasAuth } from '@/lib/api';
import { urlApi } from '@/lib/config';
import { abrirPdf } from '@/lib/documentos';
import { fechaCalendarioMp, fechaIsoMp, semanaIsoMp } from '@/lib/monitoreo-mp';

type Tipo = 'semanal' | 'mensual';

function periodoDe(tipo: Tipo, fecha: Date): string {
  return tipo === 'mensual' ? fechaIsoMp(fecha).slice(0, 7) : semanaIsoMp(fecha);
}

export function InformesMp({ device, tipoInicial, fechaInicial }: { device: string; tipoInicial: Tipo; fechaInicial: Date }) {
  const [tipo, setTipo] = useState<Tipo>(tipoInicial);
  const [periodos, setPeriodos] = useState<string[]>(() => [periodoDe(tipoInicial, fechaInicial)]);
  const [ocupado, setOcupado] = useState(false);
  const [mensaje, setMensaje] = useState<{ error: boolean; texto: string } | null>(null);
  const ruta = `/mp/equipos/${encodeURIComponent(device)}/informes`;
  const tipoPeriodo = tipo === 'semanal' ? 'AAAA-WSS' : 'AAAA-MM';
  const cambiarTipo = (nuevo: Tipo) => { setTipo(nuevo); setPeriodos([periodoDe(nuevo, fechaInicial)]); setMensaje(null); };

  async function descargar() {
    if (ocupado) return;
    setOcupado(true); setMensaje(null);
    let archivo: File | null = null;
    try {
      const params = [`tipo=${tipo}`, ...periodos.map((p) => `periodos%5B%5D=${encodeURIComponent(p.trim())}`)].join('&');
      const esZip = new Set(periodos.map((p) => p.trim())).size > 1;
      const directorio = new Directory(Paths.document, 'temporal');
      directorio.create({ intermediates: true, idempotent: true });
      const destino = new File(directorio, `informe-mp-${Date.now()}.${esZip ? 'zip' : 'pdf'}`);
      archivo = await File.downloadFileAsync(`${urlApi(ruta)}?${params}`, destino, { headers: cabecerasAuth() });
      const lector = archivo.open();
      const firma = lector.readBytesSync(4);
      lector.close();
      if (firma[0] !== (esZip ? 0x50 : 0x25) || firma[1] !== (esZip ? 0x4b : 0x50)) throw new Error('El servidor no devolvió un informe válido. Revise los períodos seleccionados.');
      if (esZip) {
        if (!(await Sharing.isAvailableAsync())) throw new Error('El dispositivo no permite compartir el archivo ZIP.');
        await Sharing.shareAsync(archivo.uri, { mimeType: 'application/zip', dialogTitle: 'Informes MP' });
      } else await abrirPdf(archivo, 'Informe MP');
    } catch (e) {
      if (archivo?.exists) archivo.delete();
      setMensaje({ error: true, texto: e instanceof Error ? e.message : 'No se pudo descargar el informe.' });
    } finally { setOcupado(false); }
  }

  return <View style={{ gap: Espacio.md }}>
    <Texto variante="secundario">Seleccione hasta seis períodos. La descarga requiere conexión.</Texto>
    <View style={{ flexDirection: 'row', gap: Espacio.sm }}>
      <Boton titulo="Semanal" variante={tipo === 'semanal' ? 'primario' : 'secundario'} onPress={() => cambiarTipo('semanal')} />
      <Boton titulo="Mensual" variante={tipo === 'mensual' ? 'primario' : 'secundario'} onPress={() => cambiarTipo('mensual')} />
    </View>
    {periodos.map((periodo, indice) => <Tarjeta key={indice}><View style={{ gap: Espacio.sm }}>
      <Campo rotulo={`Período ${indice + 1} (${tipoPeriodo})`} autoCapitalize="characters" value={periodo} onChangeText={(texto) => setPeriodos((actual) => actual.map((p, i) => i === indice ? texto : p))} />
      {periodos.length > 1 ? <Boton titulo="Quitar período" variante="texto" onPress={() => setPeriodos((actual) => actual.filter((_, i) => i !== indice))} /> : null}
    </View></Tarjeta>)}
    {periodos.length < 6 ? <Boton titulo="Agregar período" variante="secundario" onPress={() => setPeriodos((actual) => [...actual, periodoDe(tipo, fechaCalendarioMp())])} /> : null}
    {mensaje ? <Aviso tono={mensaje.error ? 'danger' : 'success'}>{mensaje.texto}</Aviso> : null}
    <Boton titulo="Descargar informes" onPress={descargar} cargando={ocupado} />
  </View>;
}
