import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '../components/Button';
import { Field } from '../components/Field';
import { requestEstimate } from '../data/estimate';
import { choosePhoto, takePhoto } from '../data/photo';
import { Filling } from '../logic/entryForm';
import { useTheme } from '../theme';

type Photo = { uri: string; base64: string };

const MAX_PHOTOS = 4;

type Props = {
  photos: Photo[];
  note: string;
  startNow: boolean;
  onPhotos: (photos: Photo[]) => void;
  onNote: (note: string) => void;
  onEstimated: (result: { filling: Filling & { name: string }; assumptions: string }) => void;
  onCancel: () => void;
};

const messages = {
  'no-food': 'No food found, change the photo or note',
  'no-connection': 'No connection, type it in',
  'signed-out': 'Sign in on the Week screen to estimate, or type it in',
  failed: 'Could not estimate, type it in',
};

export function EstimateScreen({ photos, note, startNow, onPhotos, onNote, onEstimated, onCancel }: Props) {
  const theme = useTheme();
  const [waiting, setWaiting] = useState(startNow);
  const [picking, setPicking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const controller = useRef<AbortController | null>(null);

  useEffect(() => {
    if (startNow) estimate();
    return () => controller.current?.abort();
  }, []);

  async function pick(source: () => ReturnType<typeof takePhoto>) {
    setPicking(true);
    try {
      const result = await source();
      if (result === 'denied') setError('Allow the camera in Settings, or choose a photo');
      else if (result !== 'canceled') {
        setError(null);
        onPhotos([...photos, result]);
      }
    } catch {
      setError(messages.failed);
    } finally {
      setPicking(false);
    }
  }

  async function estimate() {
    const current = new AbortController();
    controller.current = current;
    setError(null);
    setWaiting(true);
    const result = await requestEstimate({ photos: photos.map((p) => p.base64), note: note.trim() || undefined }, current.signal);
    if (result === 'canceled') return;
    setWaiting(false);
    if (typeof result === 'string') setError(messages[result]);
    else onEstimated(result);
  }

  if (waiting) {
    return (
      <SafeAreaView style={[styles.container, styles.center, { backgroundColor: theme.background }]}>
        <ActivityIndicator size="large" accessibilityLabel="Estimating" />
        <View style={styles.actions}>
          <Button
            title="Cancel"
            variant="secondary"
            onPress={() => {
              controller.current?.abort();
              setWaiting(false);
            }}
          />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
        <Text accessibilityRole="header" style={[styles.title, { color: theme.text }]}>
          Estimate food
        </Text>
        <Field label="What did you eat?" value={note} keyboardType="default" onChangeText={onNote} />
        <Text style={[styles.hint, { color: theme.textMuted }]}>Describe it, add photos, or both.</Text>
        {photos.length > 0 && (
          <View style={styles.photos}>
            {photos.map((photo, index) => (
              <Pressable
                key={photo.uri}
                accessibilityRole="button"
                accessibilityLabel={`Remove photo ${index + 1}`}
                onPress={() => onPhotos(photos.filter((other) => other !== photo))}
              >
                <Image source={{ uri: photo.uri }} style={styles.thumb} />
                <View style={[styles.remove, { backgroundColor: theme.background }]}>
                  <Text style={[styles.removeText, { color: theme.text }]}>✕</Text>
                </View>
              </Pressable>
            ))}
          </View>
        )}
        {photos.length > 0 && (
          <Text style={[styles.hint, { color: theme.textMuted }]}>
            {photos.length === MAX_PHOTOS ? `Up to ${MAX_PHOTOS} photos. ` : ''}Tap a photo to remove it.
          </Text>
        )}
        {photos.length < MAX_PHOTOS && (
          <>
            <Button title={photos.length ? 'Take another photo' : 'Take photo'} variant="secondary" disabled={picking} onPress={() => pick(takePhoto)} />
            <Button title={photos.length ? 'Choose another photo' : 'Choose photo'} variant="secondary" disabled={picking} onPress={() => pick(choosePhoto)} />
          </>
        )}
        {error && <Text style={[styles.error, { color: theme.danger }]}>{error}</Text>}
        <View style={styles.actions}>
          <Button title="Estimate" disabled={picking || (photos.length === 0 && note.trim() === '')} onPress={estimate} />
          <Button title="Cancel" variant="secondary" onPress={onCancel} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center', padding: 24 },
  content: { padding: 24, gap: 12 },
  title: { fontSize: 28, fontWeight: '700', marginBottom: 12 },
  photos: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  thumb: { width: 76, height: 76, borderRadius: 12 },
  remove: { position: 'absolute', top: 4, right: 4, width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  removeText: { fontSize: 13, fontWeight: '700' },
  hint: { fontSize: 15 },
  error: { fontSize: 15 },
  actions: { gap: 12, marginTop: 12, alignSelf: 'stretch' },
});
