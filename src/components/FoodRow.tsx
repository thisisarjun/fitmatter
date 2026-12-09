import { useRef, useState } from 'react';
import { Pressable, ScrollView, ScrollViewInstance, StyleSheet, Text, View } from 'react-native';
import { Eaten, MACROS, eatenCalories } from '../logic/macros';
import { useTheme } from '../theme';

const DELETE_WIDTH = 88;

type Props = { food: Eaten & { name: string }; onPress: () => void; onDelete?: () => void };

export function FoodRow({ food, onPress, onDelete }: Props) {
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
  name: { fontSize: 17, fontWeight: '600' },
  numbers: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 12 },
  number: { fontSize: 15 },
  dimmed: { opacity: 0.5 },
  delete: { width: DELETE_WIDTH, alignItems: 'center', justifyContent: 'center' },
  deleteText: { fontSize: 17, fontWeight: '600' },
});
