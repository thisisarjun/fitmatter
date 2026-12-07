import { useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '../components/Button';
import { saveGoal } from '../data/db';
import { Field } from '../components/Field';
import { Macros, calories } from '../logic/macros';
import { useTheme } from '../theme';
import { nonNegative, parseGoal } from '../logic/validate';

const fields = [
  { key: 'carbs', label: 'Carbs (g)' },
  { key: 'protein', label: 'Protein (g)' },
  { key: 'fat', label: 'Fat (g)' },
] as const;

type Props = { goal: Macros | null; onDone: () => void; onCancel: () => void };

export function GoalScreen({ goal, onDone, onCancel }: Props) {
  const theme = useTheme();
  const [form, setForm] = useState({
    carbs: goal ? String(goal.carbs) : '',
    protein: goal ? String(goal.protein) : '',
    fat: goal ? String(goal.fat) : '',
  });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const inFlight = useRef(false);

  const kcal = Math.round(
    calories({ carbs: nonNegative(form.carbs) ?? 0, protein: nonNegative(form.protein) ?? 0, fat: nonNegative(form.fat) ?? 0 }),
  );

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
        {fields.map(({ key, label }) => (
          <Field key={key} label={label} value={form[key]} keyboardType="decimal-pad" onChangeText={(text) => setForm({ ...form, [key]: text })} />
        ))}
        <Text style={[styles.total, { color: theme.text }]}>{kcal} kcal</Text>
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
  total: { fontSize: 28, fontWeight: '700' },
  error: { fontSize: 15 },
});
