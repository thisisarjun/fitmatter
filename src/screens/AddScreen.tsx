import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '../components/Button';
import { FoodSuggestions } from '../components/FoodSuggestions';
import { MealPicker } from '../components/MealPicker';
import { deleteEntry, getFoods, saveEntry } from '../data/db';
import { findFood } from '../data/findFood';
import { sync } from '../data/sync';
import { normalizeBarcode } from '../logic/barcode';
import { dayLabel } from '../logic/days';
import { emptyForm, EntryForm, Filling, fillForm, isComplete, setBarcode } from '../logic/entryForm';
import { Food, suggestFoods } from '../logic/foods';
import { Meal, MEAL_LABELS, mealAt } from '../logic/meals';
import { useTheme } from '../theme';
import { EntryScreen, SavedEntry } from './EntryScreen';
import { EstimateScreen } from './EstimateScreen';
import { ScanScreen } from './ScanScreen';

type Mode =
  | { name: 'list' | 'scan' | 'lookup' }
  | { name: 'estimate'; startNow: boolean }
  | { name: 'entry'; form: EntryForm; review: boolean; notice: string | null };

type Props = { day: string; today: string; onDone: () => void };

export function AddScreen({ day, today, onDone }: Props) {
  const theme = useTheme();
  const [mode, setMode] = useState<Mode>({ name: 'list' });
  const [meal, setMeal] = useState<Meal | null>(day === today ? mealAt(new Date()) : null);
  const [text, setText] = useState('');
  const [photo, setPhoto] = useState<{ uri: string; base64: string } | null>(null);
  const [foods, setFoods] = useState<Food[]>([]);
  const [added, setAdded] = useState<SavedEntry | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);

  const loadFoods = () => getFoods().then(setFoods, () => {});

  useEffect(() => {
    loadFoods();
  }, []);

  const suggestions = suggestFoods(foods, text);
  const label = dayLabel(day, today);
  const title = `Add to ${label === 'Today' || label === 'Yesterday' ? label.toLowerCase() : label}`;

  function open(next: Mode) {
    setAdded(null);
    setError(null);
    setMode(next);
  }

  async function run(action: () => Promise<void>, failure: string) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError(null);
    try {
      await action();
      sync();
    } catch {
      setError(failure);
    }
    inFlight.current = false;
    setBusy(false);
  }

  function add(food: Food) {
    if (!meal) {
      setAdded(null);
      setError('Pick a Meal');
      return;
    }
    run(async () => {
      const id = await saveEntry({ ...food, meal, day });
      setAdded({ id, name: food.name, meal });
      setText('');
    }, 'Could not save, try again');
  }

  function undo({ id }: SavedEntry) {
    run(async () => {
      await deleteEntry(id);
      setAdded(null);
      loadFoods();
    }, 'Could not undo, try again');
  }

  function onSaved(saved: SavedEntry) {
    setMeal(saved.meal);
    setText('');
    setPhoto(null);
    setAdded(saved);
    setMode({ name: 'list' });
    loadFoods();
    sync();
  }

  async function onScanned(raw: string) {
    open({ name: 'lookup' });
    const barcode = normalizeBarcode(raw);
    const found = await findFood(barcode);
    if (found === 'not-found' || found === 'unavailable') {
      const notice = found === 'not-found' ? 'Not found, type it in' : 'No connection, type it in';
      setMode({ name: 'entry', form: setBarcode({ ...emptyForm, name: text }, barcode), review: false, notice });
      return;
    }
    const filling = { ...found, name: found.name ?? text };
    const notice = found.source === 'lookup' ? 'Filled from barcode: amounts for 100g' : null;
    setMode({ name: 'entry', form: fillForm(filling), review: isComplete(filling), notice });
  }

  function onEstimated({ filling, assumptions }: { filling: Filling & { name: string }; assumptions: string }) {
    setMode({ name: 'entry', form: fillForm(filling), review: true, notice: assumptions ? `Assumed: ${assumptions}` : null });
  }

  const backToList = () => setMode({ name: 'list' });

  if (mode.name === 'scan') return <ScanScreen onScanned={onScanned} onCancel={backToList} />;
  if (mode.name === 'estimate') {
    return (
      <EstimateScreen
        photo={photo}
        note={text}
        startNow={mode.startNow}
        onPhoto={setPhoto}
        onNote={setText}
        onEstimated={onEstimated}
        onCancel={backToList}
      />
    );
  }
  if (mode.name === 'entry') {
    return (
      <EntryScreen
        day={day}
        title={title}
        start={mode.form}
        startMeal={meal}
        review={mode.review}
        notice={mode.notice}
        onDone={onSaved}
        onCancel={backToList}
      />
    );
  }
  if (mode.name === 'lookup') {
    return (
      <View style={[styles.center, { backgroundColor: theme.background }]}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
      <KeyboardAvoidingView behavior="padding" style={styles.content}>
        <View style={styles.titleRow}>
          <Text accessibilityRole="header" style={[styles.title, { color: theme.text }]}>
            {title}
          </Text>
          <Pressable accessibilityRole="button" style={styles.link} onPress={onDone}>
            <Text style={[styles.linkText, { color: theme.text }]}>Done</Text>
          </Pressable>
        </View>
        <MealPicker value={meal} onChange={setMeal} />
        <ScrollView style={styles.list} keyboardShouldPersistTaps="handled">
          {text.trim() !== '' && suggestions.length === 0 && (
            <Text style={[styles.empty, { color: theme.textMuted }]}>No saved Food matches</Text>
          )}
          <FoodSuggestions
            foods={suggestions}
            disabled={busy}
            onAdd={add}
            onPick={(food) => open({ name: 'entry', form: fillForm(food, true), review: true, notice: null })}
          />
        </ScrollView>
        {error && <Text accessibilityLiveRegion="polite" style={[styles.error, { color: theme.danger }]}>{error}</Text>}
        {added && (
          <View style={styles.titleRow}>
            <Text accessibilityLiveRegion="polite" style={[styles.added, { color: theme.text }]} numberOfLines={2}>
              Added {added.name} to {MEAL_LABELS[added.meal]}
            </Text>
            <Pressable accessibilityRole="button" disabled={busy} style={styles.link} onPress={() => undo(added)}>
              <Text style={[styles.linkText, styles.underline, { color: theme.text }]}>Undo</Text>
            </Pressable>
          </View>
        )}
        {text.trim() !== '' && (
          <Button
            title="Estimate this food"
            disabled={busy}
            onPress={() => {
              setPhoto(null);
              open({ name: 'estimate', startNow: true });
            }}
          />
        )}
        <TextInput
          style={[styles.input, { backgroundColor: theme.surface, color: theme.text }]}
          accessibilityLabel="Search or describe food"
          placeholder="Search or describe food"
          placeholderTextColor={theme.textMuted}
          value={text}
          onChangeText={(next) => {
            setAdded(null);
            setText(next);
          }}
        />
        <View style={styles.buttons}>
          <View style={styles.grow}>
            <Button title="Photo" variant="secondary" disabled={busy} onPress={() => open({ name: 'estimate', startNow: false })} />
          </View>
          <View style={styles.grow}>
            <Button title="Scan" variant="secondary" disabled={busy} onPress={() => open({ name: 'scan' })} />
          </View>
          <View style={styles.grow}>
            <Button
              title="Enter macros"
              variant="secondary"
              disabled={busy}
              onPress={() => open({ name: 'entry', form: { ...emptyForm, name: text }, review: false, notice: null })}
            />
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { flex: 1, paddingHorizontal: 24, paddingTop: 16, gap: 12 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  title: { flex: 1, fontSize: 28, fontWeight: '700' },
  link: { minHeight: 44, minWidth: 44, justifyContent: 'center', alignItems: 'flex-end' },
  linkText: { fontSize: 17, fontWeight: '600' },
  underline: { textDecorationLine: 'underline' },
  list: { flex: 1 },
  empty: { fontSize: 17, paddingVertical: 12 },
  error: { fontSize: 15 },
  added: { flex: 1, fontSize: 17 },
  input: { borderRadius: 14, paddingHorizontal: 16, paddingVertical: 14, fontSize: 17 },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingBottom: 8 },
  grow: { flexGrow: 1 },
});
