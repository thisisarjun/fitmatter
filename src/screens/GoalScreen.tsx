import { useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '../components/Button';
import { saveGoal } from '../data/db';
import { Field } from '../components/Field';
import { Goal, hasMacros, parseGoal } from '../logic/goal';
import { MACROS } from '../logic/macros';
import { useTheme } from '../theme';

type Props = { goal: Goal | null; onDone: () => void; onCancel: () => void };

const text = (amount: number | null | undefined) => (amount == null ? '' : String(Math.round(amount)));

export function GoalScreen({ goal, onDone, onCancel }: Props) {
  const theme = useTheme();
  const [form, setForm] = useState({
    calories: text(goal?.calories),
    carbs: text(goal?.carbs),
    protein: text(goal?.protein),
    fat: text(goal?.fat),
  });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const inFlight = useRef(false);

  const live = parseGoal(form);
  const filled = 'error' in live ? null : live;
  const macrosTyped = MACROS.every(({ key }) => form[key].trim() !== '');

  async function save() {
    const parsed = parseGoal(form);
    if ('error' in parsed) {
      setError(parsed.error);
      return;
    }
    if (inFlight.current) return;
    inFlight.current = true;
    setSaving(true);
    try {
      await saveGoal(parsed);
      onDone();
    } catch {
      setError('Could not save, try again');
      inFlight.current = false;
      setSaving(false);
    }
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
        <Text accessibilityRole="header" style={[styles.title, { color: theme.text }]}>Daily goal</Text>
        <Field
          label="Calories (kcal)"
          value={macrosTyped ? text(filled?.calories) : form.calories}
          editable={!macrosTyped}
          keyboardType="decimal-pad"
          onChangeText={(calories) => setForm({ ...form, calories })}
        />
        <Text style={[styles.hint, { color: theme.textMuted }]}>
          {macrosTyped ? 'Calories follow your Macros. Clear one to set Calories.' : 'Macros are optional. Set one and the rest fill in.'}
        </Text>
        {MACROS.map(({ key, label }) => (
          <Field
            key={key}
            label={`${label} (g)`}
            value={form[key]}
            placeholder={filled && hasMacros(filled) ? text(filled[key]) : undefined}
            keyboardType="decimal-pad"
            onChangeText={(amount) => setForm({ ...form, [key]: amount })}
          />
        ))}
        {error && <Text style={[styles.error, { color: theme.danger }]}>{error}</Text>}
        <Button title="Save" disabled={saving} onPress={save} />
        <Button title="Cancel" variant="secondary" onPress={onCancel} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 24, gap: 12 },
  title: { fontSize: 34, fontWeight: '700', marginBottom: 12 },
  hint: { fontSize: 15 },
  error: { fontSize: 15 },
});
