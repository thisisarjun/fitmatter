import { useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from './Button';
import { TodayEntry, deleteEntry, updateEntry } from './db';
import { MealPicker } from './MealPicker';
import { Meal } from './meals';
import { useTheme } from './theme';
import { parseFood, parseGrams } from './validate';

const foodFields = [
  { key: 'name', label: 'Name', keyboardType: 'default' },
  { key: 'carbs', label: 'Carbs per 100g', keyboardType: 'decimal-pad' },
  { key: 'protein', label: 'Protein per 100g', keyboardType: 'decimal-pad' },
  { key: 'fat', label: 'Fat per 100g', keyboardType: 'decimal-pad' },
] as const;

type Props = { entry: TodayEntry; onDone: () => void; onCancel: () => void };

export function EditEntryScreen({ entry, onDone, onCancel }: Props) {
  const theme = useTheme();
  const [grams, setGrams] = useState(String(entry.grams));
  const [food, setFood] = useState({
    name: entry.name,
    carbs: String(entry.per100g.carbs),
    protein: String(entry.per100g.protein),
    fat: String(entry.per100g.fat),
  });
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
    const parsed = parseFood(food);
    if ('error' in parsed) {
      setError(parsed.error);
      return;
    }
    run(() => updateEntry(entry.id, value, meal, { id: entry.foodId, name: parsed.name, per100g: parsed.macros }), 'Could not save, try again');
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
        <Text accessibilityRole="header" style={[styles.name, { color: theme.text }]}>Edit Entry</Text>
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
        <Text style={[styles.note, { color: theme.textMuted }]}>Changes here apply to every Entry of this Food</Text>
        {foodFields.map(({ key, label, keyboardType }) => (
          <View key={key} style={styles.field}>
            <Text style={[styles.label, { color: theme.textMuted }]}>{label}</Text>
            <TextInput
              style={[styles.fieldInput, { backgroundColor: theme.surface, color: theme.text }]}
              accessibilityLabel={label}
              value={food[key]}
              keyboardType={keyboardType}
              onChangeText={(text) => setFood({ ...food, [key]: text })}
            />
          </View>
        ))}
        {error && <Text style={[styles.error, { color: theme.danger }]}>{error}</Text>}
        <View style={styles.actions}>
          <Button title="Save" disabled={busy} onPress={save} />
          <Button title="Delete" variant="destructive" disabled={busy} onPress={() => run(() => deleteEntry(entry.id), 'Could not delete, try again')} />
          <Button title="Cancel" variant="secondary" disabled={busy} onPress={onCancel} />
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
  note: { fontSize: 15, marginTop: 24, marginBottom: 12 },
  field: { gap: 6, marginBottom: 12 },
  label: { fontSize: 15 },
  fieldInput: { borderRadius: 14, paddingHorizontal: 16, paddingVertical: 14, fontSize: 17 },
  error: { fontSize: 15, marginTop: 12 },
  actions: { gap: 12, marginTop: 12 },
});
