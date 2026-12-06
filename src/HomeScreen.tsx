import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, SectionList, StyleSheet, Text, View } from 'react-native';
import Swipeable, { SwipeableMethods } from 'react-native-gesture-handler/ReanimatedSwipeable';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from './Button';
import { TodayEntry, deleteEntry, getEntryTimestamps, getTodayEntries } from './db';
import { MacroRing } from './MacroRing';
import { totalMacros } from './macros';
import { MEAL_LABELS, groupByMeal } from './meals';
import { streak } from './streak';
import { useTheme } from './theme';

const MACROS = [
  { key: 'carbs', letter: 'C', label: 'Carbs' },
  { key: 'protein', letter: 'P', label: 'Protein' },
  { key: 'fat', letter: 'F', label: 'Fat' },
] as const;

export function HomeScreen({ onAdd }: { onAdd: () => void }) {
  const theme = useTheme();
  const [entries, setEntries] = useState<TodayEntry[]>([]);
  const [streakDays, setStreakDays] = useState(0);

  const rows = useRef(new Map<number, SwipeableMethods>());
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setEntries(await getTodayEntries());
      setStreakDays(streak(await getEntryTimestamps(), Date.now()));
      setError(null);
    } catch {
      setError('Could not load today, try again');
    }
  }, []);
  useEffect(() => {
    load();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') load();
    });
    return () => sub.remove();
  }, [load]);

  const total = totalMacros(entries.map((e) => e.macros));

  const header = (
    <View>
      <View style={styles.titleRow}>
        <Text style={[styles.title, { color: theme.text }]}>Today</Text>
        <View style={[styles.pill, { backgroundColor: theme.surface }]}>
          <Text style={[styles.pillText, { color: theme.text }]}>{streakDays}-day Streak</Text>
        </View>
      </View>
      <MacroRing total={total} />
      <View style={styles.totals}>
        {MACROS.map(({ key, label }) => (
          <View key={key} style={styles.total}>
            <Text style={[styles.totalValue, { color: theme[key] }]}>{total[key].toFixed(0)}g</Text>
            <Text style={[styles.totalLabel, { color: theme.textMuted }]}>{label}</Text>
          </View>
        ))}
      </View>
      {error && <Text style={[styles.error, { color: theme.danger }]}>{error}</Text>}
    </View>
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
      <SectionList
        stickySectionHeadersEnabled={false}
        style={styles.list}
        contentContainerStyle={styles.listContent}
        sections={groupByMeal(entries)}
        keyExtractor={(e) => String(e.id)}
        ListHeaderComponent={header}
        ListEmptyComponent={
          error ? undefined : <Text style={[styles.empty, { color: theme.textMuted }]}>No entries yet today</Text>
        }
        renderSectionHeader={({ section }) => (
          <Text style={[styles.section, { color: theme.textMuted }]}>
            {MEAL_LABELS[section.meal]} · {section.kcal} kcal
          </Text>
        )}
        renderItem={({ item }) => (
          <Swipeable
            ref={(ref) => {
              if (ref) rows.current.set(item.id, ref);
              else rows.current.delete(item.id);
            }}
            renderRightActions={() => (
              <View style={[styles.deleteAction, { backgroundColor: theme.destructive }]}>
                <Text style={[styles.deleteText, { color: theme.onDestructive }]}>Delete</Text>
              </View>
            )}
            onSwipeableOpen={async () => {
              try {
                await deleteEntry(item.id);
              } catch {
                setError('Could not delete, try again');
                rows.current.get(item.id)?.close();
                return;
              }
              await load();
            }}
          >
            <View style={[styles.row, { backgroundColor: theme.background, borderColor: theme.border }]}>
              <Text style={[styles.name, { color: theme.text }]}>{item.name}</Text>
              <Text style={[styles.grams, { color: theme.textMuted }]}>{item.grams}g</Text>
              <View style={styles.rowMacros}>
                {MACROS.map(({ key, letter }) => (
                  <Text key={key} style={[styles.rowMacro, { color: theme[key] }]}>
                    {letter} {item.macros[key].toFixed(1)}
                  </Text>
                ))}
              </View>
            </View>
          </Swipeable>
        )}
      />
      <View style={styles.footer}>
        <Button title="Add" onPress={onAdd} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  list: { flex: 1 },
  listContent: { paddingHorizontal: 24, paddingTop: 16, paddingBottom: 16 },
  titleRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 24 },
  title: { fontSize: 34, fontWeight: '700' },
  pill: { borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  pillText: { fontSize: 15, fontWeight: '600' },
  totals: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-around', gap: 16, marginTop: 24, marginBottom: 32 },
  total: { alignItems: 'center' },
  totalValue: { fontSize: 28, fontWeight: '700' },
  totalLabel: { fontSize: 15, marginTop: 2 },
  section: { fontSize: 13, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.8, marginTop: 12, marginBottom: 4 },
  error: { fontSize: 15, paddingVertical: 8 },
  empty: { fontSize: 17, paddingVertical: 24 },
  deleteAction: { justifyContent: 'center', paddingHorizontal: 24 },
  deleteText: { fontSize: 17, fontWeight: '600' },
  row: { paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth },
  name: { fontSize: 17, fontWeight: '600' },
  grams: { fontSize: 15, marginTop: 2 },
  rowMacros: { flexDirection: 'row', flexWrap: 'wrap', gap: 16, marginTop: 6 },
  rowMacro: { fontSize: 15, fontWeight: '600' },
  footer: { paddingHorizontal: 24, paddingBottom: 8, paddingTop: 8 },
});
