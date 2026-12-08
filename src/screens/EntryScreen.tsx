import { Fragment, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Keyboard, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { normalizeBarcode } from '../logic/barcode';
import { Button } from '../components/Button';
import { Entry, deleteEntry, getFoods, saveEntry, updateEntry } from '../data/db';
import { EstimateScreen } from './EstimateScreen';
import { changeField, emptyForm, EntryForm, Filling, fillForm, FormField, liveCalories, mergeLookup, parseEntryForm, setBarcode } from '../logic/entryForm';
import { Field } from '../components/Field';
import { findFood } from '../data/findFood';
import { FoodSuggestions } from '../components/FoodSuggestions';
import { Food, suggestFoods } from '../logic/foods';
import { MealPicker } from '../components/MealPicker';
import { Meal } from '../logic/meals';
import { ScanScreen } from './ScanScreen';
import { useTheme } from '../theme';

const fields: { key: FormField; label: string; keyboardType: 'decimal-pad' | 'default' }[] = [
  { key: 'name', label: 'Name', keyboardType: 'default' },
  { key: 'carbs', label: 'Carbs (g)', keyboardType: 'decimal-pad' },
  { key: 'protein', label: 'Protein (g)', keyboardType: 'decimal-pad' },
  { key: 'fat', label: 'Fat (g)', keyboardType: 'decimal-pad' },
  { key: 'grams', label: 'Grams (optional)', keyboardType: 'decimal-pad' },
];

type Props = { day: string; entry?: Entry; onDone: () => void; onCancel: () => void };

export function EntryScreen({ day, entry, onDone, onCancel }: Props) {
  const theme = useTheme();
  const [form, setForm] = useState<EntryForm>(entry ? fillForm(entry) : emptyForm);
  const [meal, setMeal] = useState<Meal | null>(entry?.meal ?? null);
  const [mode, setMode] = useState<'form' | 'scan' | 'lookup' | 'estimate'>('form');
  const [photo, setPhoto] = useState<{ uri: string; base64: string } | null>(null);
  const [note, setNote] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [foods, setFoods] = useState<Food[]>([]);
  const [suggestionsHidden, setSuggestionsHidden] = useState(false);
  const inFlight = useRef(false);

  useEffect(() => {
    if (!entry) getFoods().then(setFoods, () => {});
  }, [entry]);

  const suggestions = entry || suggestionsHidden ? [] : suggestFoods(foods, form.name);

  function pick(food: Food) {
    setForm(fillForm(food, true));
    setNotice(null);
    setError(null);
    setSuggestionsHidden(true);
    Keyboard.dismiss();
  }

  async function onScanned(raw: string) {
    setMode('lookup');
    const barcode = normalizeBarcode(raw);
    const found = await findFood(barcode);
    setError(null);
    if (found === 'not-found') {
      setForm((current) => setBarcode(current, barcode));
      setNotice('Not found, type it in');
    } else if (found === 'unavailable') {
      setForm((current) => setBarcode(current, barcode));
      setNotice('No connection, type it in');
    } else {
      setForm((current) => (found.source === 'lookup' ? mergeLookup(current, found) : fillForm(found)));
      setSuggestionsHidden(true);
      setNotice(found.source === 'lookup' ? 'Filled from barcode: amounts for 100g' : null);
    }
    setMode('form');
  }

  function onEstimated({ filling, assumptions }: { filling: Filling & { name: string }; assumptions: string }) {
    setForm(fillForm(filling));
    setSuggestionsHidden(true);
    setError(null);
    setNotice(assumptions ? `Assumed: ${assumptions}` : null);
    setMode('form');
  }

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
    run(() => (entry ? updateEntry(entry.id, saved) : saveEntry({ ...saved, day })), 'Could not save, try again');
  }

  function confirmDelete() {
    if (!entry) return;
    Alert.alert('Delete this Entry?', entry.name, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => run(() => deleteEntry(entry.id), 'Could not delete, try again'),
      },
    ]);
  }

  if (mode === 'scan') return <ScanScreen onScanned={onScanned} onCancel={() => setMode('form')} />;
  if (mode === 'estimate') {
    return (
      <EstimateScreen
        photo={photo}
        note={note}
        onPhoto={setPhoto}
        onNote={setNote}
        onEstimated={onEstimated}
        onCancel={() => setMode('form')}
      />
    );
  }
  if (mode === 'lookup') {
    return (
      <View style={[styles.center, { backgroundColor: theme.background }]}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
        <Text accessibilityRole="header" style={[styles.title, { color: theme.text }]}>
          {entry ? 'Edit Entry' : 'Add food'}
        </Text>
        {fields.map(({ key, label, keyboardType }) => (
          <Fragment key={key}>
            <Field
              label={label}
              value={form[key]}
              keyboardType={keyboardType}
              onChangeText={(text) => {
                if (key === 'name') setSuggestionsHidden(false);
                setForm((current) => changeField(current, key, text));
              }}
            />
            {key === 'name' && form.name !== '' && <FoodSuggestions foods={suggestions} onPick={pick} />}
          </Fragment>
        ))}
        <Text style={[styles.kcal, { color: theme.text }]}>{liveCalories(form)} kcal</Text>
        <MealPicker value={meal} onChange={setMeal} />
        {notice && <Text style={[styles.notice, { color: theme.textMuted }]}>{notice}</Text>}
        {error && <Text style={[styles.error, { color: theme.danger }]}>{error}</Text>}
        <View style={styles.actions}>
          <Button title="Save" disabled={busy} onPress={save} />
          {!entry && <Button title="Scan barcode" variant="secondary" disabled={busy} onPress={() => setMode('scan')} />}
          {!entry && <Button title="Estimate" variant="secondary" disabled={busy} onPress={() => setMode('estimate')} />}
          {entry && <Button title="Delete" variant="destructive" disabled={busy} onPress={confirmDelete} />}
          <Button title="Cancel" variant="secondary" disabled={busy} onPress={onCancel} />
        </View>
        {form.name === '' && suggestions.length > 0 && (
          <>
            <Text style={[styles.recent, { color: theme.textMuted }]}>Recent</Text>
            <FoodSuggestions foods={suggestions} onPick={pick} />
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { padding: 24, gap: 12 },
  title: { fontSize: 28, fontWeight: '700', marginBottom: 12 },
  kcal: { fontSize: 17, fontWeight: '600' },
  notice: { fontSize: 15 },
  error: { fontSize: 15 },
  recent: { fontSize: 15, marginTop: 12 },
  actions: { gap: 12, marginTop: 12 },
});
