import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Eaten, MACROS, eatenCalories } from '../logic/macros';
import { useTheme } from '../theme';

type Props = { food: Eaten & { name: string }; onPress: () => void };

export function FoodRow({ food, onPress }: Props) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.row, { borderColor: theme.border }, pressed && styles.dimmed]}
    >
      <Text style={[styles.name, { color: theme.text }]}>{food.name}</Text>
      <View style={styles.numbers}>
        <Text style={[styles.number, { color: theme.textMuted }]}>{Math.round(eatenCalories(food))} kcal</Text>
        {MACROS.map(({ key, letter, label }) => {
          const grams = food.macros[key];
          if (grams === null) return null;
          return (
            <Text key={key} accessibilityLabel={`${label} ${Math.round(grams)} grams`} style={[styles.number, { color: theme[key] }]}>
              {letter} {Math.round(grams)}
            </Text>
          );
        })}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { paddingVertical: 12, gap: 4, borderBottomWidth: StyleSheet.hairlineWidth },
  name: { fontSize: 17, fontWeight: '600' },
  numbers: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 12 },
  number: { fontSize: 15 },
  dimmed: { opacity: 0.5 },
});
