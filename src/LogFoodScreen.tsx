import { useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from './Button';
import { Food, saveEntryForFood } from './db';
import { MealPicker } from './MealPicker';
import { Meal } from './meals';
import { useTheme } from './theme';
import { parseGrams } from './validate';

type Props = { food: Food; initialGrams?: string; initialMeal?: Meal; notice?: string; onDone: () => void; onCancel: () => void };

export function LogFoodScreen({ food, initialGrams = '', initialMeal, notice, onDone, onCancel }: Props) {
  const theme = useTheme();
  const [grams, setGrams] = useState(initialGrams);
  const [meal, setMeal] = useState<Meal | null>(initialMeal ?? null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const inFlight = useRef(false);

  async function save() {
    const value = parseGrams(grams);
    if (value === null) {
      setError('Grams must be more than 0');
      return;
    }
    if (!meal) {
      setError('Pick a Meal');
      return;
    }
    if (inFlight.current) return;
    inFlight.current = true;
    setSaving(true);
    try {
      await saveEntryForFood(food.id, value, meal);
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
        <Text style={[styles.name, { color: theme.text }]}>{food.name}</Text>
        <Text style={[styles.per, { color: theme.textMuted }]}>Per 100g</Text>
        <View style={styles.macros}>
          <Text style={[styles.macro, { color: theme.carbs }]}>C {food.per100g.carbs}g</Text>
          <Text style={[styles.macro, { color: theme.protein }]}>P {food.per100g.protein}g</Text>
          <Text style={[styles.macro, { color: theme.fat }]}>F {food.per100g.fat}g</Text>
        </View>
        {notice && <Text style={[styles.notice, { color: theme.textMuted }]}>{notice}</Text>}
        <TextInput
          style={[styles.input, { backgroundColor: theme.surface, color: theme.text }]}
          placeholder="Grams eaten"
          placeholderTextColor={theme.textMuted}
          accessibilityLabel="Grams eaten"
          value={grams}
          keyboardType="decimal-pad"
          autoFocus
          onChangeText={setGrams}
        />
        <MealPicker value={meal} onChange={setMeal} />
        {error && <Text style={[styles.error, { color: theme.danger }]}>{error}</Text>}
        <View style={styles.actions}>
          <Button title="Save" disabled={saving} onPress={save} />
          <Button title="Cancel" variant="secondary" onPress={onCancel} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 24 },
  name: { fontSize: 28, fontWeight: '700', marginBottom: 8 },
  per: { fontSize: 13, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.8 },
  macros: { flexDirection: 'row', flexWrap: 'wrap', gap: 16, marginTop: 4, marginBottom: 24 },
  macro: { fontSize: 17, fontWeight: '600' },
  input: { borderRadius: 14, paddingHorizontal: 16, paddingVertical: 14, fontSize: 17, marginBottom: 12 },
  notice: { fontSize: 15, marginBottom: 12 },
  error: { fontSize: 15, marginBottom: 12 },
  actions: { gap: 12, marginTop: 12 },
});
