import { useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '../components/Button';
import { saveGoal } from '../data/db';
import { Field } from '../components/Field';
import { Goal, changeGoal, goalForm, parseGoal } from '../logic/goal';
import { MACROS } from '../logic/macros';
import { useTheme } from '../theme';

type Props = { goal: Goal | null; onDone: () => void; onCancel: () => void };

export function GoalScreen({ goal, onDone, onCancel }: Props) {
  const theme = useTheme();
  const [form, setForm] = useState(() => goalForm(goal));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const inFlight = useRef(false);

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
        <Field label="Calories (kcal)" value={form.calories} keyboardType="decimal-pad" onChangeText={(value) => setForm(changeGoal(form, 'calories', value))} />
        <Text style={[styles.hint, { color: theme.textMuted }]}>Macros fill in from your Calories. Change one and Calories follow.</Text>
        {MACROS.map(({ key, label }) => (
          <Field key={key} label={`${label} (g)`} value={form[key]} keyboardType="decimal-pad" onChangeText={(value) => setForm(changeGoal(form, key, value))} />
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
