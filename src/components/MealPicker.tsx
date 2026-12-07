import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MEALS, MEAL_LABELS, Meal } from '../logic/meals';
import { useTheme } from '../theme';

type Props = { value: Meal | null; onChange: (meal: Meal) => void };

export function MealPicker({ value, onChange }: Props) {
  const theme = useTheme();
  return (
    <View accessibilityRole="radiogroup" style={styles.row}>
      {MEALS.map((meal) => {
        const checked = value === meal;
        return (
          <Pressable
            key={meal}
            accessibilityRole="radio"
            accessibilityState={{ checked }}
            onPress={() => onChange(meal)}
            style={[styles.pill, { backgroundColor: checked ? theme.accent : theme.surface }]}
          >
            <Text style={[styles.text, { color: checked ? theme.onAccent : theme.text }]}>{MEAL_LABELS[meal]}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: { borderRadius: 999, paddingHorizontal: 16, minHeight: 44, justifyContent: 'center' },
  text: { fontSize: 15, fontWeight: '600' },
});
