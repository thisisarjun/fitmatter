import { useRef, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '../components/Button';
import { Field } from '../components/Field';
import { MealPicker } from '../components/MealPicker';
import { Entry, deleteEntry, saveEntry, updateEntry } from '../data/db';
import { changeField, EntryForm, FormField, liveCalories, parseEntryForm } from '../logic/entryForm';
import { MACROS } from '../logic/macros';
import { Meal } from '../logic/meals';
import { useTheme } from '../theme';

const fields: { key: FormField; label: string; keyboardType: 'decimal-pad' | 'default' }[] = [
  { key: 'name', label: 'Name', keyboardType: 'default' },
  { key: 'carbs', label: 'Carbs (g)', keyboardType: 'decimal-pad' },
  { key: 'protein', label: 'Protein (g)', keyboardType: 'decimal-pad' },
  { key: 'fat', label: 'Fat (g)', keyboardType: 'decimal-pad' },
  { key: 'grams', label: 'Grams (optional)', keyboardType: 'decimal-pad' },
];

export type SavedEntry = { id: number; name: string; meal: Meal };

type Props = {
  day: string;
  title: string;
  entry?: Entry;
  start: EntryForm;
  startMeal: Meal | null;
  review?: boolean;
  notice?: string | null;
  onDone: (saved: SavedEntry) => void;
  onDeleted?: () => void;
  onCancel: () => void;
};

export function EntryScreen({ day, title, entry, start, startMeal, review = false, notice, onDone, onDeleted, onCancel }: Props) {
  const theme = useTheme();
  const [form, setForm] = useState(start);
  const [meal, setMeal] = useState(startMeal);
  const [reviewing, setReviewing] = useState(review);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);

  async function run(action: () => Promise<void>, failure: string) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    try {
      await action();
    } catch {
      setError(failure);
      inFlight.current = false;
      setBusy(false);
    }
  }

  function save() {
    const parsed = parseEntryForm(form);
    if ('error' in parsed) {
      setError(parsed.error);
      return;
    }
    if (!meal) {
      setError('Pick a Meal');
      return;
    }
    const saved = { ...parsed, meal };
    run(async () => {
      let id = entry?.id;
      if (id === undefined) id = await saveEntry({ ...saved, day });
      else await updateEntry(id, saved);
      onDone({ id, name: saved.name, meal });
    }, 'Could not save, try again');
  }

  function confirmDelete() {
    if (!entry) return;
    Alert.alert('Delete this Entry?', entry.name, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () =>
          run(async () => {
            await deleteEntry(entry.id);
            onDeleted?.();
          }, 'Could not delete, try again'),
      },
    ]);
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
        <Text accessibilityRole="header" style={[styles.title, { color: theme.text }]}>
          {title}
        </Text>
        {reviewing ? (
          <>
            <Text style={[styles.name, { color: theme.text }]}>{form.name}</Text>
            <Text style={[styles.total, { color: theme.text }]}>{liveCalories(form)} kcal</Text>
            {form.grams !== '' && <Text style={[styles.grams, { color: theme.textMuted }]}>{form.grams} g</Text>}
            <View style={styles.macros}>
              {MACROS.map(({ key, label }) => (
                <View key={key} accessible style={styles.macro}>
                  <Text style={[styles.macroValue, { color: theme[key] }]}>{form[key]} g</Text>
                  <Text style={[styles.grams, { color: theme.textMuted }]}>{label}</Text>
                </View>
              ))}
            </View>
          </>
        ) : (
          <>
            {fields.map(({ key, label, keyboardType }) => (
              <Field
                key={key}
                label={label}
                value={form[key]}
                keyboardType={keyboardType}
                onChangeText={(text) => setForm((current) => changeField(current, key, text))}
              />
            ))}
            <Text style={[styles.kcal, { color: theme.text }]}>{liveCalories(form)} kcal</Text>
          </>
        )}
        <MealPicker value={meal} onChange={setMeal} />
        {notice && <Text style={[styles.notice, { color: theme.textMuted }]}>{notice}</Text>}
        {error && <Text style={[styles.error, { color: theme.danger }]}>{error}</Text>}
        <View style={styles.actions}>
          <Button title="Save" disabled={busy} onPress={save} />
          {reviewing && <Button title="Edit" variant="secondary" disabled={busy} onPress={() => setReviewing(false)} />}
          {entry && <Button title="Delete" variant="destructive" disabled={busy} onPress={confirmDelete} />}
          <Button title={entry ? 'Cancel' : 'Back'} variant="secondary" disabled={busy} onPress={onCancel} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 24, gap: 12 },
  title: { fontSize: 28, fontWeight: '700', marginBottom: 12 },
  name: { fontSize: 22, fontWeight: '600' },
  total: { fontSize: 36, fontWeight: '700' },
  grams: { fontSize: 15 },
  macros: { flexDirection: 'row', flexWrap: 'wrap', gap: 24, marginVertical: 12 },
  macro: { gap: 2 },
  macroValue: { fontSize: 22, fontWeight: '700' },
  kcal: { fontSize: 17, fontWeight: '600' },
  notice: { fontSize: 15 },
  error: { fontSize: 15 },
  actions: { gap: 12, marginTop: 12 },
});
