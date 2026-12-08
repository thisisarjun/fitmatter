import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

type Photo = { uri: string; base64: string };

const MAX_EDGE = 1024;

async function prepare(result: ImagePicker.ImagePickerResult): Promise<Photo | 'canceled'> {
  if (result.canceled) return 'canceled';
  const { uri, width, height } = result.assets[0];
  const resize = width >= height ? { width: MAX_EDGE } : { height: MAX_EDGE };
  const actions = Math.max(width, height) > MAX_EDGE ? [{ resize }] : [];
  const saved = await ImageManipulator.manipulateAsync(uri, actions, {
    compress: 0.7,
    format: ImageManipulator.SaveFormat.JPEG,
    base64: true,
  });
  if (!saved.base64) throw new Error('Photo has no data');
  return { uri: saved.uri, base64: saved.base64 };
}

export async function takePhoto(): Promise<Photo | 'canceled' | 'denied'> {
  const permission = await ImagePicker.requestCameraPermissionsAsync();
  if (!permission.granted) return 'denied';
  return prepare(await ImagePicker.launchCameraAsync({ mediaTypes: ['images'] }));
}

export async function choosePhoto(): Promise<Photo | 'canceled' | 'denied'> {
  return prepare(await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'] }));
}
