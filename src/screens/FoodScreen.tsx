import { useRef, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TextInput, TextInputProps, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '../components/Button';
import { deleteEntry, saveEntry, updateEntry } from '../data/db';
import { sync } from '../data/sync';
import { caloriesFollowMacros, changeField, EntryForm, FormField, liveCalories, parseEntryForm } from '../logic/entryForm';
import { MACROS } from '../logic/macros';
import { Meal, MEAL_LABELS } from '../logic/meals';
import { useTheme } from '../theme';

type Props = {
  day: string;
  meal: Meal;
  entryId?: number;
  start: EntryForm;
  startEditing?: boolean;
  notice?: string | null;
  onDone: () => void;
  onBack: () => void;
};

export function FoodScreen({ day, meal, entryId, start, startEditing = false, notice, onDone, onBack }: Props) {
  const theme = useTheme();
  const [food, setFood] = useState<EntryForm | null>(startEditing || entryId === undefined ? null : start);
  const [draft, setDraft] = useState<EntryForm | null>(startEditing || entryId === undefined ? start : null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);

  const form = draft ?? food ?? start;
  const logged = entryId !== undefined;
  const addLabel = `Add to ${MEAL_LABELS[meal]}`;

  async function run(action: () => Promise<void>, failure: string) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch {
      setError(failure);
    }
    inFlight.current = false;
    setBusy(false);
  }

  function saveChanges() {
    const parsed = parseEntryForm(form);
    if ('error' in parsed) {
      setError(parsed.error);
      return;
    }
    run(async () => {
      if (logged) {
        await updateEntry(entryId, { ...parsed, meal });
        sync();
      }
      setFood(form);
      setDraft(null);
    }, 'Could not save, try again');
  }

  function add() {
    const parsed = parseEntryForm(form);
    if ('error' in parsed) {
      setError(parsed.error);
      return;
    }
    run(async () => {
      await saveEntry({ ...parsed, meal, day });
      onDone();
    }, 'Could not save, try again');
  }

  function confirmDelete(id: number) {
    Alert.alert('Delete this Entry?', form.name, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () =>
          run(async () => {
            await deleteEntry(id);
            onDone();
          }, 'Could not delete, try again'),
      },
    ]);
  }

  function cancelEdit() {
    setError(null);
    if (food) setDraft(null);
    else onBack();
  }

  function input(field: FormField, label: string, size: object, placeholder = '0', keyboardType: TextInputProps['keyboardType'] = 'decimal-pad') {
    const calculated = field === 'calories' && form.calories === null ? liveCalories(form) : 0;
    return (
      <TextInput
        style={[styles.input, { backgroundColor: theme.surface, color: theme.text }, size]}
        accessibilityLabel={label}
        placeholder={placeholder}
        placeholderTextColor={theme.textMuted}
        value={form[field] ?? (calculated ? String(calculated) : '')}
        keyboardType={keyboardType}
        maxFontSizeMultiplier={1.3}
        editable={!busy}
        onChangeText={(text) => {
          setError(null);
          setDraft((current) => current && changeField(current, field, text));
        }}
      />
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
        <Text style={[styles.muted, { color: theme.textMuted }]}>{logged ? `In ${MEAL_LABELS[meal]}` : addLabel}</Text>
        {draft ? (
          <>
            {input('name', 'Name', styles.name, 'Name', 'default')}
            <View style={styles.amount}>
              {input('calories', 'Calories', styles.kcalInput, String(liveCalories({ ...form, calories: null })))}
              <Text style={[styles.kcal, { color: theme.text }]} maxFontSizeMultiplier={1.3}>kcal</Text>
            </View>
            <View style={styles.amount}>
              {input('grams', 'Grams', styles.gramsInput)}
              <Text style={[styles.muted, { color: theme.textMuted }]}>g</Text>
            </View>
            <View style={styles.macros}>
              {MACROS.map(({ key, label }) => (
                <View key={key} style={styles.macro}>
                  <View style={styles.amount}>
                    {input(key, `${label} in grams`, [styles.macroInput, { color: theme[key] }])}
                    <Text style={[styles.muted, { color: theme[key] }]}>g</Text>
                  </View>
                  <Text style={[styles.muted, { color: theme[key] }]} maxFontSizeMultiplier={1.3}>{label}</Text>
                </View>
              ))}
            </View>
            <Text style={[styles.small, { color: theme.textMuted }]}>
              {caloriesFollowMacros(form) ? 'Change Calories and the Macros scale with them.' : 'Only know the calories? Leave the rest empty.'}
            </Text>
          </>
        ) : (
          <>
            <Text accessibilityRole="header" style={[styles.name, { color: theme.text }]}>{form.name}</Text>
            <Text style={[styles.kcal, { color: theme.text }]}>{liveCalories(form)} kcal</Text>
            {form.grams !== '' && <Text style={[styles.muted, { color: theme.textMuted }]}>{form.grams} g</Text>}
            <View style={styles.macros}>
              {MACROS.map(({ key, label }) => (
                <View key={key} accessible style={styles.macro}>
                  <Text style={[styles.macroValue, { color: theme[key] }]} maxFontSizeMultiplier={1.3}>
                    {form[key].trim() === '' ? '–' : `${form[key]} g`}
                  </Text>
                  <Text style={[styles.muted, { color: theme[key] }]} maxFontSizeMultiplier={1.3}>{label}</Text>
                </View>
              ))}
            </View>
          </>
        )}
        {notice && <Text style={[styles.small, { color: theme.textMuted }]}>{notice}</Text>}
        {error && <Text accessibilityLiveRegion="polite" style={[styles.small, { color: theme.danger }]}>{error}</Text>}
        <View style={styles.actions}>
          {!logged ? (
            <>
              <Button title={addLabel} disabled={busy} onPress={add} />
              <Button title="Back" variant="secondary" disabled={busy} onPress={onBack} />
            </>
          ) : draft ? (
            <>
              <Button title="Save changes" disabled={busy} onPress={saveChanges} />
              <Button title="Cancel" variant="secondary" disabled={busy} onPress={cancelEdit} />
            </>
          ) : (
            <>
              <Button title="Edit" variant="secondary" disabled={busy} onPress={() => setDraft(form)} />
              <Button title="Delete" variant="destructive" disabled={busy} onPress={() => confirmDelete(entryId)} />
              <Button title="Back" variant="secondary" disabled={busy} onPress={onBack} />
            </>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { flexGrow: 1, padding: 24, gap: 16 },
  muted: { fontSize: 17 },
  small: { fontSize: 15 },
  name: { fontSize: 28, fontWeight: '700' },
  kcal: { fontSize: 36, fontWeight: '700' },
  amount: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  macros: { flexDirection: 'row', gap: 8 },
  macro: { flex: 1, gap: 4 },
  macroValue: { fontSize: 22, fontWeight: '700' },
  input: { minHeight: 52, borderRadius: 14, paddingHorizontal: 12 },
  kcalInput: { width: 150, fontSize: 36, fontWeight: '700' },
  gramsInput: { width: 110, fontSize: 17 },
  macroInput: { flex: 1, fontSize: 22, fontWeight: '700' },
  actions: { gap: 12, marginTop: 'auto' },
});
