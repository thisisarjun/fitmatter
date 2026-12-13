import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Button } from '../components/Button';
import { SavedMeal, removeSavedMealFood, renameSavedMeal } from '../data/db';
import { useTheme } from '../theme';

type Props = { saved: SavedMeal; onChanged: () => void; onDone: () => void };

export function SavedMealEdit({ saved, onChanged, onDone }: Props) {
  const theme = useTheme();
  const [name, setName] = useState(saved.name);
  const [error, setError] = useState<string | null>(null);

  async function rename() {
    try {
      await renameSavedMeal(saved.id, name);
      setError(null);
      onChanged();
    } catch {
      setError('Could not rename, use a name not used by another Saved meal');
    }
  }

  async function remove(index: number) {
    try {
      await removeSavedMealFood(saved.id, index);
      onChanged();
      if (saved.foods.length === 1) onDone();
    } catch {
      setError('Could not remove, try again');
    }
  }

  function confirmRemove(index: number) {
    if (saved.foods.length > 1) {
      remove(index);
      return;
    }
    Alert.alert('Delete this Saved meal?', 'It has no other Food. Entries already logged stay.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => remove(index) },
    ]);
  }

  return (
    <View style={[styles.box, { borderColor: theme.border }]}>
      <TextInput
        accessibilityLabel="Saved meal name"
        value={name}
        onChangeText={setName}
        style={[styles.input, { backgroundColor: theme.surface, color: theme.text }]}
      />
      <Button title="Rename" onPress={rename} />
      {saved.foods.map((food, index) => (
        <View key={index} style={styles.food}>
          <Text style={[styles.foodName, { color: theme.text }]}>{food.name}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${food.name} from this Saved meal`} onPress={() => confirmRemove(index)} style={styles.remove}>
            <Text style={[styles.removeText, { color: theme.danger }]}>Remove</Text>
          </Pressable>
        </View>
      ))}
      {error && <Text style={{ color: theme.danger }}>{error}</Text>}
      <Button title="Done" onPress={onDone} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: 8, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  input: { borderRadius: 14, paddingHorizontal: 16, paddingVertical: 14, fontSize: 17 },
  food: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  foodName: { flex: 1, fontSize: 17 },
  remove: { minHeight: 44, minWidth: 44, justifyContent: 'center', alignItems: 'flex-end' },
  removeText: { fontSize: 17, fontWeight: '600' },
});
