import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Food } from '../logic/foods';
import { MACROS, calories } from '../logic/macros';
import { useTheme } from '../theme';

type Props = { foods: Food[]; disabled: boolean; onPick: (food: Food) => void; onAdd: (food: Food) => void };

export function FoodSuggestions({ foods, disabled, onPick, onAdd }: Props) {
  const theme = useTheme();
  return (
    <View>
      {foods.map((food) => {
        const kcal = Math.round(calories(food.macros));
        return (
          <View key={food.name} style={[styles.row, { borderColor: theme.border }]}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${food.name}, ${kcal} kcal`}
              accessibilityHint="Opens it to check or change first"
              disabled={disabled}
              onPress={() => onPick(food)}
              style={({ pressed }) => [styles.food, pressed && styles.dimmed]}
            >
              <Text style={[styles.name, { color: theme.text }]} numberOfLines={1}>
                {food.name}
              </Text>
              <View style={styles.numbers}>
                <Text style={[styles.number, { color: theme.textMuted }]}>{kcal} kcal</Text>
                {MACROS.map(({ key, letter }) => (
                  <Text key={key} style={[styles.number, { color: theme[key] }]}>
                    {letter} {Math.round(food.macros[key])}
                  </Text>
                ))}
              </View>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Add ${food.name}`}
              disabled={disabled}
              onPress={() => onAdd(food)}
              style={({ pressed }) => [styles.add, { backgroundColor: theme.surface }, pressed && styles.dimmed]}
            >
              <Text style={[styles.plus, { color: theme.text }]} maxFontSizeMultiplier={1.3}>
                +
              </Text>
            </Pressable>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  food: { flex: 1, paddingVertical: 12, gap: 4 },
  name: { fontSize: 17, fontWeight: '600' },
  numbers: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 12 },
  number: { fontSize: 15 },
  add: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  plus: { fontSize: 24 },
  dimmed: { opacity: 0.5 },
});
