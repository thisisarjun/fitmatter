import { useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from './Button';
import { Food, getFood, saveEntry } from './db';
import { MealPicker } from './MealPicker';
import { Meal } from './meals';
import { Product } from './openFoodFacts';
import { useTheme } from './theme';
import { AddForm, parseAddForm } from './validate';

const fields: { key: keyof AddForm; label: string; keyboardType: 'number-pad' | 'decimal-pad' | 'default' }[] = [
  { key: 'barcode', label: 'Barcode (optional)', keyboardType: 'number-pad' },
  { key: 'name', label: 'Name', keyboardType: 'default' },
  { key: 'carbs', label: 'Carbs per 100g', keyboardType: 'decimal-pad' },
  { key: 'protein', label: 'Protein per 100g', keyboardType: 'decimal-pad' },
  { key: 'fat', label: 'Fat per 100g', keyboardType: 'decimal-pad' },
  { key: 'grams', label: 'Grams eaten', keyboardType: 'decimal-pad' },
];

type Props = {
  initialBarcode?: string;
  initialProduct?: Product;
  notice?: string;
  onDone: () => void;
  onCancel: () => void;
  onKnownFood: (food: Food, grams: string, meal: Meal) => void;
};

export function AddScreen({ initialBarcode = '', initialProduct, notice, onDone, onCancel, onKnownFood }: Props) {
  const theme = useTheme();
  const [form, setForm] = useState<AddForm>({
    barcode: initialBarcode,
    name: initialProduct?.name ?? '',
    carbs: initialProduct?.carbs?.toString() ?? '',
    protein: initialProduct?.protein?.toString() ?? '',
    fat: initialProduct?.fat?.toString() ?? '',
    grams: '',
  });
  const [meal, setMeal] = useState<Meal | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const inFlight = useRef(false);

  async function save() {
    const parsed = parseAddForm(form);
    if ('error' in parsed) {
      setError(parsed.error);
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
      const existing = parsed.barcode ? await getFood(parsed.barcode) : null;
      if (existing) {
        onKnownFood(existing, form.grams, meal);
        return;
      }
      await saveEntry(parsed.barcode, parsed.name, parsed.macros, parsed.grams, meal);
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
        <Text style={[styles.title, { color: theme.text }]}>New Food</Text>
        {fields.map(({ key, label, keyboardType }) => (
          <View key={key} style={styles.field}>
            <Text style={[styles.label, { color: theme.textMuted }]}>{label}</Text>
            <TextInput
              style={[styles.input, { backgroundColor: theme.surface, color: theme.text }]}
              accessibilityLabel={label}
              value={form[key]}
              keyboardType={keyboardType}
              onChangeText={(text) => setForm({ ...form, [key]: text })}
            />
          </View>
        ))}
        <MealPicker value={meal} onChange={setMeal} />
        {notice && <Text style={[styles.notice, { color: theme.textMuted }]}>{notice}</Text>}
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
  content: { padding: 24, gap: 12 },
  title: { fontSize: 34, fontWeight: '700', marginBottom: 12 },
  field: { gap: 6 },
  label: { fontSize: 15 },
  input: { borderRadius: 14, paddingHorizontal: 16, paddingVertical: 14, fontSize: 17 },
  notice: { fontSize: 15 },
  error: { fontSize: 15 },
  actions: { gap: 12, marginTop: 12 },
});
