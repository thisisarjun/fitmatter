import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Backup, formatBackup, parseBackup } from '../logic/backup';
import { dayKey } from '../logic/days';

export async function shareBackup(backup: Backup) {
  const file = new File(Paths.cache, `fitmatter-${dayKey(new Date())}.json`);
  file.create({ overwrite: true });
  await file.write(formatBackup(backup));
  await Sharing.shareAsync(file.uri, { mimeType: 'application/json', UTI: 'public.json' });
}

export async function pickBackup(): Promise<Backup | 'canceled' | 'invalid'> {
  const picked = await DocumentPicker.getDocumentAsync({ type: 'application/json' });
  if (picked.canceled) return 'canceled';
  const text = await new File(picked.assets[0].uri).text();
  return parseBackup(text) ?? 'invalid';
}
