import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '../components/Button';
import { Field } from '../components/Field';
import { requestEstimate } from '../data/estimate';
import { choosePhoto, takePhoto } from '../data/photo';
import { Filling } from '../logic/entryForm';
import { useTheme } from '../theme';

type Photo = { uri: string; base64: string };

type Props = {
  photo: Photo | null;
  note: string;
  startNow: boolean;
  onPhoto: (photo: Photo | null) => void;
  onNote: (note: string) => void;
  onEstimated: (result: { filling: Filling & { name: string }; assumptions: string }) => void;
  onCancel: () => void;
};

const messages = {
  'no-food': 'No food found, change the photo or note',
  'no-connection': 'No connection, type it in',
  failed: 'Could not estimate, type it in',
};

export function EstimateScreen({ photo, note, startNow, onPhoto, onNote, onEstimated, onCancel }: Props) {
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
        onPhoto(result);
      }
    } catch {
      onPhoto(null);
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
    const result = await requestEstimate({ photo: photo?.base64, note: note.trim() || undefined }, current.signal);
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
        {photo && <Image source={{ uri: photo.uri }} style={styles.preview} accessibilityLabel="Photo of your food" />}
        <Button title="Take photo" variant="secondary" disabled={picking} onPress={() => pick(takePhoto)} />
        <Button title="Choose photo" variant="secondary" disabled={picking} onPress={() => pick(choosePhoto)} />
        {photo && <Button title="Remove photo" variant="secondary" onPress={() => onPhoto(null)} />}
        <Field label="Note (optional)" value={note} keyboardType="default" onChangeText={onNote} />
        {error && <Text style={[styles.error, { color: theme.danger }]}>{error}</Text>}
        <View style={styles.actions}>
          <Button title="Estimate" disabled={picking || (!photo && note.trim() === '')} onPress={estimate} />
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
  preview: { width: '100%', aspectRatio: 4 / 3, borderRadius: 14 },
  error: { fontSize: 15 },
  actions: { gap: 12, marginTop: 12, alignSelf: 'stretch' },
});
