import { useEffect, useRef, useState } from 'react';
import { AppState, Pressable, SectionList, StyleSheet, Text, View } from 'react-native';
import { DayBar } from '../components/DayBar';
import { Entry, copyMeal, getEntries, getGoal, getLoggedDays } from '../data/db';
import { sync } from '../data/sync';
import { MacroRing } from '../components/MacroRing';
import { Macros, calories, goalShare, totalMacros } from '../logic/macros';
import { MEAL_LABELS, Meal, groupByMeal } from '../logic/meals';
import { streak } from '../logic/streak';
import { useTheme } from '../theme';

const MACROS = [
  { key: 'carbs', letter: 'C', label: 'Carbs' },
  { key: 'protein', letter: 'P', label: 'Protein' },
  { key: 'fat', letter: 'F', label: 'Fat' },
] as const;

type Props = {
  day: string;
  today: string;
  onDay: (day: string) => void;
  onEdit: (entry: Entry) => void;
  onGoal: (goal: Macros | null) => void;
};

export function HomeScreen({ day, today, onDay, onEdit, onGoal }: Props) {
  const theme = useTheme();
  const [loaded, setLoaded] = useState<{ day: string; entries: Entry[] } | null>(null);
  const [streakDays, setStreakDays] = useState(0);
  const [goal, setGoal] = useState<Macros | null>(null);
  const [goalLoaded, setGoalLoaded] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [copyError, setCopyError] = useState(false);
  const inFlight = useRef(false);

  useEffect(() => {
    setCopyError(false);
    let current = true;
    async function load() {
      try {
        const [dayEntries, loggedDays, savedGoal] = await Promise.all([getEntries(day), getLoggedDays(), getGoal()]);
        if (!current) return;
        setLoaded({ day, entries: dayEntries });
        setStreakDays(streak(loggedDays, today));
        setGoal(savedGoal);
        setGoalLoaded(true);
        setError(null);
      } catch {
        if (current) setError('Could not load this day, try again');
      }
    }
    load();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') load();
    });
    return () => {
      current = false;
      sub.remove();
    };
  }, [day, today]);

  async function logAgain(meal: Meal) {
    if (inFlight.current) return;
    inFlight.current = true;
    try {
      await copyMeal(day, meal, today);
      sync();
      setCopyError(false);
      onDay(today);
    } catch {
      setCopyError(true);
    } finally {
      inFlight.current = false;
    }
  }

  const entries = loaded?.day === day ? loaded.entries : [];
  const dayLoaded = loaded?.day === day;
  const total = totalMacros(entries.map((e) => e.macros));

  const header = (
    <View>
      <View style={styles.titleRow}>
        <DayBar day={day} today={today} onChange={onDay} />
        {day === today && (
          <View style={[styles.pill, { backgroundColor: theme.surface }]}>
            <Text style={[styles.pillText, { color: theme.text }]}>{streakDays}-day Streak</Text>
          </View>
        )}
      </View>
      <MacroRing total={total} goal={goal} onPress={() => goalLoaded && onGoal(goal)} />
      {goalLoaded && !goal && (
        <Pressable accessibilityRole="link" style={styles.setGoal} onPress={() => onGoal(null)}>
          <Text style={[styles.setGoalText, { color: theme.text }]}>Set goal</Text>
        </Pressable>
      )}
      <View style={styles.totals}>
        {MACROS.map(({ key, label }) => (
          <View
            key={key}
            style={styles.total}
            accessible={!!goal}
            accessibilityLabel={goal ? `${label}, ${total[key].toFixed(0)} of ${goal[key]} grams` : undefined}
          >
            <Text style={[styles.totalValue, goal && styles.totalValueGoal, { color: theme[key] }]} maxFontSizeMultiplier={1.3}>
              {total[key].toFixed(0)}{goal ? ` / ${goal[key]}` : ''}g
            </Text>
            <Text style={[styles.totalLabel, { color: theme.textMuted }]} maxFontSizeMultiplier={1.3}>
              {label}
            </Text>
            {goal && (
              <View style={[styles.bar, { backgroundColor: theme.surface }]}>
                <View style={[styles.barFill, { backgroundColor: theme[key], width: `${goalShare(total[key], goal[key]) * 100}%` }]} />
              </View>
            )}
          </View>
        ))}
      </View>
      {error && <Text style={[styles.error, { color: theme.danger }]}>{error}</Text>}
      {copyError && <Text style={[styles.error, { color: theme.danger }]}>Could not log again, try again</Text>}
    </View>
  );

  return (
    <View style={styles.container}>
      <SectionList
        stickySectionHeadersEnabled={false}
        style={styles.list}
        contentContainerStyle={styles.listContent}
        sections={groupByMeal(entries)}
        keyExtractor={(e) => String(e.id)}
        ListHeaderComponent={header}
        ListEmptyComponent={
          error || !dayLoaded ? undefined : (
            <Text style={[styles.empty, { color: theme.textMuted }]}>
              {day === today ? 'No entries yet today' : 'No entries this day'}
            </Text>
          )
        }
        renderSectionHeader={({ section }) => (
          <View style={styles.sectionRow}>
            <Text accessibilityRole="header" style={[styles.section, { color: theme.textMuted }]}>
              {MEAL_LABELS[section.meal]} · {section.kcal} kcal
            </Text>
            {day !== today && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Log ${MEAL_LABELS[section.meal]} again today`}
                style={styles.logAgain}
                onPress={() => logAgain(section.meal)}
              >
                <Text style={[styles.logAgainText, { color: theme.text }]}>Log again</Text>
              </Pressable>
            )}
          </View>
        )}
        renderItem={({ item }) => (
          <Pressable accessibilityRole="button" onPress={() => onEdit(item)}>
            <View style={[styles.row, { backgroundColor: theme.background, borderColor: theme.border }]}>
              <Text style={[styles.name, { color: theme.text }]}>{item.name}</Text>
              <Text style={[styles.grams, { color: theme.textMuted }]}>
                {Math.round(calories(item.macros))} kcal{item.grams === null ? '' : ` · ${item.grams}g`}
              </Text>
              <View style={styles.rowMacros}>
                {MACROS.map(({ key, letter }) => (
                  <Text key={key} style={[styles.rowMacro, { color: theme[key] }]}>
                    {letter} {item.macros[key].toFixed(1)}
                  </Text>
                ))}
              </View>
            </View>
          </Pressable>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  list: { flex: 1 },
  listContent: { paddingHorizontal: 24, paddingTop: 16, paddingBottom: 16 },
  titleRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 24 },
  pill: { borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  pillText: { fontSize: 15, fontWeight: '600' },
  totals: { flexDirection: 'row', gap: 16, marginTop: 24, marginBottom: 32 },
  total: { flex: 1, alignItems: 'center' },
  totalValue: { fontSize: 28, fontWeight: '700', textAlign: 'center' },
  totalValueGoal: { fontSize: 17 },
  totalLabel: { fontSize: 15, marginTop: 2 },
  bar: { alignSelf: 'stretch', height: 4, borderRadius: 2, marginTop: 6, overflow: 'hidden' },
  barFill: { height: 4 },
  setGoal: { alignSelf: 'center', minHeight: 44, justifyContent: 'center', marginTop: 8 },
  setGoalText: { fontSize: 17, fontWeight: '600', textDecorationLine: 'underline' },
  sectionRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 12, marginBottom: 4 },
  section: { fontSize: 13, fontWeight: '600', letterSpacing: 0.8 },
  logAgain: { minHeight: 44, justifyContent: 'center' },
  logAgainText: { fontSize: 15, fontWeight: '600', textDecorationLine: 'underline' },
  error: { fontSize: 15, paddingVertical: 8 },
  empty: { fontSize: 17, paddingVertical: 24 },
  row: { paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth },
  name: { fontSize: 17, fontWeight: '600' },
  grams: { fontSize: 15, marginTop: 2 },
  rowMacros: { flexDirection: 'row', flexWrap: 'wrap', gap: 16, marginTop: 6 },
  rowMacro: { fontSize: 15, fontWeight: '600' },
});
