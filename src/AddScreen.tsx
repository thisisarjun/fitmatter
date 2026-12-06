import { useRef, useState } from 'react';
import { Button, ScrollView, StyleSheet, Text, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Food, getFood, saveEntry } from './db';
import { Product } from './openFoodFacts';
import { AddForm, parseAddForm } from './validate';

const fields: { key: keyof AddForm; label: string; numeric: boolean }[] = [
  { key: 'barcode', label: 'Barcode', numeric: true },
  { key: 'name', label: 'Name', numeric: false },
  { key: 'carbs', label: 'Carbs per 100g', numeric: true },
  { key: 'protein', label: 'Protein per 100g', numeric: true },
  { key: 'fat', label: 'Fat per 100g', numeric: true },
  { key: 'grams', label: 'Grams eaten', numeric: true },
];

type Props = {
  initialBarcode?: string;
  initialProduct?: Product;
  notice?: string;
  onDone: () => void;
  onCancel: () => void;
  onKnownFood: (food: Food) => void;
};

export function AddScreen({ initialBarcode = '', initialProduct, notice, onDone, onCancel, onKnownFood }: Props) {
  const [form, setForm] = useState<AddForm>({
    barcode: initialBarcode,
    name: initialProduct?.name ?? '',
    carbs: initialProduct?.carbs?.toString() ?? '',
    protein: initialProduct?.protein?.toString() ?? '',
    fat: initialProduct?.fat?.toString() ?? '',
    grams: '',
  });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const inFlight = useRef(false);

  async function save() {
    const parsed = parseAddForm(form);
    if ('error' in parsed) {
      setError(parsed.error);
      return;
    }
    if (inFlight.current) return;
    inFlight.current = true;
    setSaving(true);
    try {
      const existing = await getFood(parsed.barcode);
      if (existing) {
        onKnownFood(existing);
        return;
      }
      await saveEntry(parsed.barcode, parsed.name, parsed.macros, parsed.grams);
      onDone();
    } catch {
      setError('Could not save, try again');
      inFlight.current = false;
      setSaving(false);
    }
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView keyboardShouldPersistTaps="handled">
        {fields.map(({ key, label, numeric }) => (
          <TextInput
            key={key}
            style={styles.input}
            placeholder={label}
            value={form[key]}
            keyboardType={key === 'barcode' ? 'number-pad' : numeric ? 'decimal-pad' : 'default'}
            onChangeText={(text) => setForm({ ...form, [key]: text })}
          />
        ))}
        {notice && <Text style={styles.notice}>{notice}</Text>}
        {error && <Text style={styles.error}>{error}</Text>}
        <Button title="Save" disabled={saving} onPress={save} />
        <Button title="Cancel" color="#888" onPress={onCancel} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16 },
  input: { borderWidth: 1, borderColor: '#ccc', borderRadius: 8, padding: 12, marginBottom: 12, fontSize: 16 },
  notice: { color: '#555', marginBottom: 12 },
  error: { color: '#c00', marginBottom: 12 },
});
