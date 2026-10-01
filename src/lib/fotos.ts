import * as ImagePicker from 'expo-image-picker';
import { Alert, Linking } from 'react-native';

import { guardarFoto } from '@/lib/archivos';

/**
 * Toma una foto con la cámara (o la elige de la galería), la reduce y la deja en la
 * carpeta del checklist. Devuelve la URI definitiva, o null si el usuario canceló.
 */
export async function capturarFoto(uuid: string, nombre: string, origen: 'camara' | 'galeria' = 'camara'): Promise<string | null> {
  let resultado: ImagePicker.ImagePickerResult;

  if (origen === 'camara') {
    const permiso = await ImagePicker.requestCameraPermissionsAsync();

    if (!permiso.granted) {
      Alert.alert('Permiso de cámara', 'Para tomar fotos debe permitir el acceso a la cámara en los ajustes del teléfono.', [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Abrir ajustes', onPress: () => Linking.openSettings() },
      ]);

      return null;
    }

    resultado = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.8 });
  } else {
    resultado = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
  }

  if (resultado.canceled || !resultado.assets?.length) return null;

  const foto = resultado.assets[0];

  // El nombre lleva la hora para que una foto repetida no muestre la anterior desde la caché de imágenes.
  return guardarFoto({ uri: foto.uri, width: foto.width, height: foto.height }, uuid, `${nombre}-${Date.now()}`);
}

/** Pregunta de dónde sacar la foto y la captura. */
export function elegirOrigenFoto(): Promise<'camara' | 'galeria' | null> {
  return new Promise((resolver) => {
    Alert.alert(
      'Agregar foto',
      undefined,
      [
        { text: 'Tomar foto', onPress: () => resolver('camara') },
        { text: 'Elegir de la galería', onPress: () => resolver('galeria') },
        { text: 'Cancelar', style: 'cancel', onPress: () => resolver(null) },
      ],
      { cancelable: true, onDismiss: () => resolver(null) }
    );
  });
}
