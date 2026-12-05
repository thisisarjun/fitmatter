import { useState } from 'react';
import { Button, ScrollView, StyleSheet, Text, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { saveEntry } from './db';
import { AddForm, parseAddForm } from './validate';

const fields: { key: keyof AddForm; label: string; numeric: boolean }[] = [
  { key: 'barcode', label: 'Barcode', numeric: true },
  { key: 'name', label: 'Name', numeric: false },
  { key: 'carbs', label: 'Carbs per 100g', numeric: true },
  { key: 'protein', label: 'Protein per 100g', numeric: true },
  { key: 'fat', label: 'Fat per 100g', numeric: true },
  { key: 'grams', label: 'Grams eaten', numeric: true },
];

export function AddScreen({ onDone, onCancel }: { onDone: () => void; onCancel: () => void }) {
  const [form, setForm] = useState<AddForm>({ barcode: '', name: '', carbs: '', protein: '', fat: '', grams: '' });
  const [error, setError] = useState<string | null>(null);

  async function save() {
    const parsed = parseAddForm(form);
    if ('error' in parsed) {
      setError(parsed.error);
      return;
    }
    await saveEntry(parsed.barcode, parsed.name, parsed.macros, parsed.grams);
    onDone();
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
            keyboardType={numeric ? 'decimal-pad' : 'default'}
            onChangeText={(text) => setForm({ ...form, [key]: text })}
          />
        ))}
        {error && <Text style={styles.error}>{error}</Text>}
        <Button title="Save" onPress={save} />
        <Button title="Cancel" color="#888" onPress={onCancel} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16 },
  input: { borderWidth: 1, borderColor: '#ccc', borderRadius: 8, padding: 12, marginBottom: 12, fontSize: 16 },
  error: { color: '#c00', marginBottom: 12 },
});
