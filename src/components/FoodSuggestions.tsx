import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Food } from '../logic/foods';
import { calories } from '../logic/macros';
import { useTheme } from '../theme';

type Props = { foods: Food[]; onPick: (food: Food) => void };

export function FoodSuggestions({ foods, onPick }: Props) {
  const theme = useTheme();
  return (
    <View style={styles.list}>
      {foods.map((food) => (
        <Pressable
          key={food.name}
          accessibilityRole="button"
          accessibilityLabel={`${food.name}, ${Math.round(calories(food.macros))} kcal`}
          onPress={() => onPick(food)}
          style={({ pressed }) => [styles.row, { backgroundColor: theme.surface }, pressed && styles.dimmed]}
        >
          <Text style={[styles.name, { color: theme.text }]} numberOfLines={1}>
            {food.name}
          </Text>
          <Text style={[styles.kcal, { color: theme.textMuted }]}>{Math.round(calories(food.macros))} kcal</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 8 },
  row: { minHeight: 44, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 12 },
  name: { flex: 1, fontSize: 17 },
  kcal: { fontSize: 15 },
  dimmed: { opacity: 0.5 },
});
