import { useEffect, useState } from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';
import { Button } from './Button';
import { DayBar } from './DayBar';
import { Field } from './Field';
import { Weight, deleteWeight, getWeight, saveWeight } from '../data/db';
import { dayKey, dayLabel } from '../logic/days';
import { parseWeight } from '../logic/validate';
import { useTheme } from '../theme';

type Props = { latest: Weight | null; onChanged: () => void };

export function WeightCard({ latest, onChanged }: Props) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const [day, setDay] = useState('');
  const [text, setText] = useState('');
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const today = dayKey(new Date());

  useEffect(() => {
    if (!open) return;
    let current = true;
    getWeight(day).then((weight) => {
      if (!current) return;
      setText(weight ? String(weight.kg) : '');
      setSaved(!!weight);
      setError(null);
    });
    return () => {
      current = false;
    };
  }, [open, day]);

  function show() {
    setDay(today);
    setOpen(true);
  }

  async function run(task: () => Promise<void>) {
    try {
      await task();
      setOpen(false);
      onChanged();
    } catch {
      setError('Could not save, try again');
    }
  }

  function save() {
    const parsed = parseWeight(text);
    if ('error' in parsed) setError(parsed.error);
    else run(() => saveWeight(day, parsed.kg));
  }

  return (
    <View style={[styles.card, { backgroundColor: theme.surface }]}>
      <Text accessibilityRole="header" style={[styles.heading, { color: theme.textMuted }]}>
        Weight
      </Text>
      {latest ? (
        <>
          <Text style={[styles.big, { color: theme.text }]}>{latest.kg.toFixed(1)} kg</Text>
          <Text style={[styles.caption, { color: theme.textMuted }]}>{dayLabel(latest.day, today)}</Text>
        </>
      ) : (
        <Text style={[styles.caption, { color: theme.textMuted }]}>No weight logged yet</Text>
      )}
      <View style={styles.action}>
        <Button title="Log weight" variant="secondary" onPress={show} />
      </View>
      <Modal transparent animationType="fade" visible={open} onRequestClose={() => setOpen(false)}>
        <View style={styles.backdrop}>
          <View style={[styles.sheet, { backgroundColor: theme.background }]}>
            <DayBar day={day} today={today} onChange={setDay} />
            <Field label="Weight (kg)" value={text} keyboardType="decimal-pad" onChangeText={setText} />
            {error && <Text style={[styles.error, { color: theme.danger }]}>{error}</Text>}
            <Button title="Save" onPress={save} />
            {saved && <Button title="Delete" variant="destructive" onPress={() => run(() => deleteWeight(day))} />}
            <Button title="Cancel" variant="secondary" onPress={() => setOpen(false)} />
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 18, padding: 16, marginTop: 16, gap: 2 },
  heading: { fontSize: 13, fontWeight: '600' },
  big: { fontSize: 30, fontWeight: '700' },
  caption: { fontSize: 15 },
  action: { marginTop: 12 },
  backdrop: { flex: 1, justifyContent: 'center', padding: 16, backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: { borderRadius: 20, padding: 16, gap: 12 },
  error: { fontSize: 15 },
});
