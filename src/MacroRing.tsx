import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { Macros, macroSplit } from './macros';
import { useTheme } from './theme';

const SIZE = 200;
const STROKE = 18;
const RADIUS = (SIZE - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const KEYS = ['carbs', 'protein', 'fat'] as const;

export function MacroRing({ total }: { total: Macros }) {
  const theme = useTheme();
  const split = macroSplit(total);
  const grams = total.carbs + total.protein + total.fat;
  const percent = (key: (typeof KEYS)[number]) => Math.round(split[key] * 100);
  let offset = 0;

  return (
    <View
      style={styles.wrap}
      accessible
      accessibilityLabel={`Macro split: carbs ${percent('carbs')} percent, protein ${percent('protein')} percent, fat ${percent('fat')} percent. Total ${Math.round(grams)} grams.`}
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
        <Text style={[styles.grams, { color: theme.text }]} maxFontSizeMultiplier={1.3}>{Math.round(grams)}g</Text>
        <Text style={[styles.caption, { color: theme.textMuted }]} maxFontSizeMultiplier={1.3}>today</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignSelf: 'center', width: SIZE, height: SIZE, alignItems: 'center', justifyContent: 'center' },
  center: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, alignItems: 'center', justifyContent: 'center' },
  grams: { fontSize: 36, fontWeight: '700' },
  caption: { fontSize: 15 },
});
