import { useRef, useState } from 'react';
import { Pressable, ScrollView, ScrollViewInstance, StyleSheet, Text, View } from 'react-native';
import { Eaten, MACROS, eatenCalories } from '../logic/macros';
import { useTheme } from '../theme';

const DELETE_WIDTH = 88;

type Props = { food: Eaten & { name: string }; onPress: () => void; onDelete?: () => void; starred?: boolean; onToggleStar?: () => void; verified?: boolean };

export function FoodRow({ food, onPress, onDelete, starred = false, onToggleStar, verified = false }: Props) {
  const theme = useTheme();
  const [width, setWidth] = useState(0);
  const scroll = useRef<ScrollViewInstance>(null);
  const open = useRef(false);
  const close = () => scroll.current?.scrollTo({ x: 0 });

  const row = (
    <Pressable
      accessibilityRole="button"
      accessibilityActions={onDelete ? [{ name: 'delete', label: 'Delete' }] : undefined}
      onAccessibilityAction={() => onDelete?.()}
      onPress={() => (open.current ? close() : onPress())}
      style={({ pressed }) => [styles.row, { borderColor: theme.border, backgroundColor: theme.background }, width > 0 && { width }, pressed && styles.dimmed]}
    >
      <View style={styles.title}>
        <Text style={[styles.name, { color: theme.text }]}>{food.name}</Text>
        {verified && (
          <Text accessibilityLabel="Built-in food" style={[styles.check, { color: theme.verified }]}>
            ✓
          </Text>
        )}
      </View>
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

  if (onToggleStar) {
    return (
      <View style={styles.starRow}>
        <View style={styles.grow}>{row}</View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={starred ? `Remove ${food.name} from favorites` : `Add ${food.name} to favorites`}
          accessibilityState={{ selected: starred }}
          onPress={onToggleStar}
          style={styles.star}
        >
          <Text style={[styles.starText, { color: starred ? theme.text : theme.textMuted }]}>{starred ? '★' : '☆'}</Text>
        </Pressable>
      </View>
    );
  }

  if (!onDelete) return row;

  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <ScrollView
        ref={scroll}
        horizontal
        bounces={false}
        showsHorizontalScrollIndicator={false}
        snapToOffsets={[0, DELETE_WIDTH]}
        decelerationRate="fast"
        scrollEventThrottle={16}
        onScroll={(e) => {
          open.current = e.nativeEvent.contentOffset.x > DELETE_WIDTH / 2;
        }}
      >
        {row}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Delete ${food.name}`}
          importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden
          onPress={() => {
            close();
            onDelete();
          }}
          style={[styles.delete, { backgroundColor: theme.destructive }]}
        >
          <Text style={[styles.deleteText, { color: theme.onDestructive }]}>Delete</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { paddingVertical: 12, gap: 4, borderBottomWidth: StyleSheet.hairlineWidth },
  title: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  check: { fontSize: 17, fontWeight: '700' },
  name: { fontSize: 17, fontWeight: '600' },
  numbers: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 12 },
  number: { fontSize: 15 },
  starRow: { flexDirection: 'row', alignItems: 'center' },
  grow: { flex: 1 },
  star: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  starText: { fontSize: 24 },
  dimmed: { opacity: 0.5 },
  delete: { width: DELETE_WIDTH, alignItems: 'center', justifyContent: 'center' },
  deleteText: { fontSize: 17, fontWeight: '600' },
});
