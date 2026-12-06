import { useRef, useState } from 'react';
import { Button, StyleSheet, Text, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Food, saveEntryForFood } from './db';
import { parseGrams } from './validate';

export function LogFoodScreen({ food, onDone, onCancel }: { food: Food; onDone: () => void; onCancel: () => void }) {
  const [grams, setGrams] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const inFlight = useRef(false);

  async function save() {
    const value = parseGrams(grams);
    if (value === null) {
      setError('Grams must be more than 0');
      return;
    }
    if (inFlight.current) return;
    inFlight.current = true;
    setSaving(true);
    try {
      await saveEntryForFood(food.barcode, value);
      onDone();
    } catch {
      setError('Could not save, try again');
      inFlight.current = false;
      setSaving(false);
    }
  }

  return (
    <SafeAreaView style={styles.container}>
      <Text style={styles.name}>{food.name}</Text>
      <Text style={styles.macros}>
        Per 100g: {food.per100g.carbs}g carbs, {food.per100g.protein}g protein, {food.per100g.fat}g fat
      </Text>
      <TextInput
        style={styles.input}
        placeholder="Grams eaten"
        value={grams}
        keyboardType="decimal-pad"
        autoFocus
        onChangeText={setGrams}
      />
      {error && <Text style={styles.error}>{error}</Text>}
      <Button title="Save" disabled={saving} onPress={save} />
      <Button title="Cancel" color="#888" onPress={onCancel} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16 },
  name: { fontSize: 22, fontWeight: '600', marginBottom: 4 },
  macros: { color: '#555', marginBottom: 16 },
  input: { borderWidth: 1, borderColor: '#ccc', borderRadius: 8, padding: 12, marginBottom: 12, fontSize: 16 },
  error: { color: '#c00', marginBottom: 12 },
});
