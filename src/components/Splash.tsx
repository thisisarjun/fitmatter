import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useTheme } from '../theme';

const AnimatedPath = Animated.createAnimatedComponent(Path);

const ARCS = [
  { key: 'carbs', d: 'M59.94 17.49A34 34 0 0 1 79.39 67.10' },
  { key: 'protein', d: 'M64.80 80.61A34 34 0 0 1 23.35 71.12' },
  { key: 'fat', d: 'M16.10 52.61A34 34 0 0 1 40.06 17.49' },
] as const;

export function Splash({ onDone }: { onDone: () => void }) {
  const theme = useTheme();
  const draws = useRef(ARCS.map(() => new Animated.Value(100))).current;
  const letter = useRef(new Animated.Value(0)).current;
  const fade = useRef(new Animated.Value(100)).current;
  const [ready, setReady] = useState(false);

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (reduce) onDone();
      else setReady(true);
    });
  }, []);

  useEffect(() => {
    if (!ready) return;
    const draw = draws.map((value, i) =>
      Animated.timing(value, { toValue: 0, duration: 450, delay: i * 350, easing: Easing.out(Easing.cubic), useNativeDriver: false }),
    );
    Animated.sequence([
      Animated.parallel([...draw, Animated.timing(letter, { toValue: 1, duration: 400, delay: 1000, useNativeDriver: false })]),
      Animated.timing(fade, { toValue: 0, duration: 400, delay: 200, useNativeDriver: true }),
    ]).start(onDone);
  }, [ready]);

  return (
    <Animated.View pointerEvents="none" style={[styles.cover, { backgroundColor: theme.background, opacity: fade }]}>
      <Svg width={120} height={120} viewBox="0 0 100 100">
        {ARCS.map(({ key, d }, i) => (
          <AnimatedPath
            key={key}
            d={d}
            stroke={theme[key]}
            strokeWidth={14}
            strokeLinecap="round"
            fill="none"
            strokeDasharray="100 100"
            strokeDashoffset={draws[i]}
          />
        ))}
        <AnimatedPath d="M45 68V44c0-7 4-11 11-11" stroke={theme.text} strokeWidth={7} strokeLinecap="round" fill="none" opacity={letter} />
        <AnimatedPath d="M38 50h16" stroke={theme.text} strokeWidth={7} strokeLinecap="round" opacity={letter} />
      </Svg>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  cover: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
});
