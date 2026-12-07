import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { Macros, calories, macroSplit } from '../logic/macros';
import { useTheme } from '../theme';

const SIZE = 200;
const STROKE = 18;
const RADIUS = (SIZE - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const KEYS = ['carbs', 'protein', 'fat'] as const;

export function MacroRing({ total, goal, onPress }: { total: Macros; goal: Macros | null; onPress: () => void }) {
  const theme = useTheme();
  const split = macroSplit(total);
  const kcal = Math.round(calories(total));
  const goalKcal = goal ? Math.round(calories(goal)) : null;
  const percent = (key: (typeof KEYS)[number]) => Math.round(split[key] * 100);
  let offset = 0;

  return (
    <Pressable
      style={styles.wrap}
      accessibilityRole="button"
      accessibilityLabel={`Macro split: carbs ${percent('carbs')} percent, protein ${percent('protein')} percent, fat ${percent('fat')} percent. Total ${kcal} calories${goalKcal === null ? '' : ` of ${goalKcal} goal`}.`}
      accessibilityHint="Sets your Daily goal"
      onPress={onPress}
    >
      <Svg width={SIZE} height={SIZE}>
        <Circle cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} stroke={theme.surface} strokeWidth={STROKE} fill="none" />
        {KEYS.map((key) => {
          const length = split[key] * CIRCUMFERENCE;
          const start = offset;
          offset += length;
          if (length === 0) return null;
          return (
            <Circle
              key={key}
              cx={SIZE / 2}
              cy={SIZE / 2}
              r={RADIUS}
              stroke={theme[key]}
              strokeWidth={STROKE}
              fill="none"
              strokeDasharray={`${length} ${Math.max(0, CIRCUMFERENCE - length)}`}
              strokeDashoffset={-start}
              rotation={-90}
              origin={`${SIZE / 2}, ${SIZE / 2}`}
            />
          );
        })}
      </Svg>
      <View style={styles.center} pointerEvents="none">
        <Text style={[styles.calories, { color: theme.text }]} maxFontSizeMultiplier={1.3}>{kcal}</Text>
        <Text style={[styles.caption, { color: theme.textMuted }]} maxFontSizeMultiplier={1.3}>
          {goalKcal === null ? 'kcal' : `/ ${goalKcal} kcal`}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { alignSelf: 'center', width: SIZE, height: SIZE, alignItems: 'center', justifyContent: 'center' },
  center: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, alignItems: 'center', justifyContent: 'center' },
  calories: { fontSize: 36, fontWeight: '700' },
  caption: { fontSize: 15 },
});
