import { useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from './Button';
import { TodayEntry, deleteEntry, updateEntry } from './db';
import { MealPicker } from './MealPicker';
import { Meal } from './meals';
import { useTheme } from './theme';
import { parseGrams } from './validate';

type Props = { entry: TodayEntry; onDone: () => void; onCancel: () => void };

export function EditEntryScreen({ entry, onDone, onCancel }: Props) {
  const theme = useTheme();
  const [grams, setGrams] = useState(String(entry.grams));
  const [meal, setMeal] = useState<Meal>(entry.meal);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);

  async function run(action: () => Promise<void>, failure: string) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    try {
      await action();
      onDone();
    } catch {
      setError(failure);
      inFlight.current = false;
      setBusy(false);
    }
  }

  function save() {
    const value = parseGrams(grams);
    if (value === null) {
      setError('Grams must be more than 0');
      return;
    }
    run(() => updateEntry(entry.id, value, meal), 'Could not save, try again');
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
        <Text accessibilityRole="header" style={[styles.name, { color: theme.text }]}>{entry.name}</Text>
        <TextInput
          style={[styles.input, { backgroundColor: theme.surface, color: theme.text }]}
          placeholder="Grams eaten"
          placeholderTextColor={theme.textMuted}
          accessibilityLabel="Grams eaten"
          value={grams}
          keyboardType="decimal-pad"
          onChangeText={setGrams}
        />
        <MealPicker value={meal} onChange={setMeal} />
        {error && <Text style={[styles.error, { color: theme.danger }]}>{error}</Text>}
        <View style={styles.actions}>
          <Button title="Save" disabled={busy} onPress={save} />
          <Button title="Delete" variant="destructive" disabled={busy} onPress={() => run(() => deleteEntry(entry.id), 'Could not delete, try again')} />
          <Button title="Cancel" variant="secondary" onPress={onCancel} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 24 },
  name: { fontSize: 28, fontWeight: '700', marginBottom: 24 },
  input: { borderRadius: 14, paddingHorizontal: 16, paddingVertical: 14, fontSize: 17, marginBottom: 12 },
  error: { fontSize: 15, marginTop: 12 },
  actions: { gap: 12, marginTop: 12 },
});
