import { useCallback, useEffect, useState } from 'react';
import { AppState, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { dayKey } from '../logic/days';
import { WeightCard } from '../components/WeightCard';
import { Weight, getEntriesSince, getGoal, getLatestWeight } from '../data/db';
import { Goal } from '../logic/goal';
import { MACROS } from '../logic/macros';
import { useTheme } from '../theme';
import { weekBack, weekDays, weekRange, weekSummary } from '../logic/week';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const KCAL_PER_GRAM = { carbs: 4, protein: 4, fat: 9 };
const BAR_AREA = 150;

type Summary = ReturnType<typeof weekSummary>;

export function WeekScreen() {
  const theme = useTheme();
  const [weeksBack, setWeeksBack] = useState(0);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [goal, setGoal] = useState<Goal | null>(null);
  const [latestWeight, setLatestWeight] = useState<Weight | null>(null);
  const [error, setError] = useState<string | null>(null);
  const at = weekBack(Date.now(), weeksBack);

  const load = useCallback(async () => {
    try {
      const shown = weekBack(Date.now(), weeksBack);
      // shortcut: loads every Entry since that Monday; add an end date to the query if old weeks get slow.
      const [entries, savedGoal, weight] = await Promise.all([getEntriesSince(dayKey(weekDays(shown)[0])), getGoal(), getLatestWeight()]);
      setSummary(weekSummary(entries, shown));
      setGoal(savedGoal);
      setLatestWeight(weight);
      setError(null);
    } catch {
      setError('Could not load this week, try again');
    }
  }, [weeksBack]);
  useEffect(() => {
    load();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') load();
    });
    return () => sub.remove();
  }, [load]);

  const goalKcal = goal ? Math.round(goal.calories) : null;
  const scale = Math.max(...(summary?.kcal ?? [0]), goalKcal ?? 0, 1) * 1.08;
  const todayIndex = weeksBack === 0 ? (new Date().getDay() + 6) % 7 : -1;
  let label = `${weeksBack} weeks ago`;
  if (weeksBack === 0) label = 'This week';
  else if (weeksBack === 1) label = 'Last week';
  const average = summary?.average ?? null;
  const diff = average && goalKcal !== null ? Math.round(average.kcal - goalKcal) : null;

  let caption = '';
  if (summary && average) {
    const days = summary.loggedDays === 1 ? '1 day logged' : `${summary.loggedDays} days logged`;
    let vsGoal = '';
    if (diff !== null) vsGoal = `, ${Math.abs(diff)} ${diff < 0 ? 'under' : 'over'} your ${goalKcal} goal`;
    caption = `a day on average${vsGoal} · ${days}`;
  }

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
      <View style={styles.head}>
        <View style={styles.nav}>
          <Pressable accessibilityRole="button" accessibilityLabel="Previous week" style={styles.arrow} onPress={() => setWeeksBack(weeksBack + 1)}>
            <Text style={[styles.arrowText, { color: theme.text }]}>‹</Text>
          </Pressable>
          <Text accessibilityRole="header" style={[styles.title, { color: theme.text }]} numberOfLines={1}>
            {label}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Next week"
            accessibilityState={{ disabled: weeksBack === 0 }}
            disabled={weeksBack === 0}
            style={[styles.arrow, weeksBack === 0 && styles.dimmed]}
            onPress={() => setWeeksBack(weeksBack - 1)}
          >
            <Text style={[styles.arrowText, { color: theme.text }]}>›</Text>
          </Pressable>
        </View>
        <Text style={[styles.range, { color: theme.textMuted }]}>{weekRange(at)}</Text>
      </View>
      {error && <Text style={[styles.error, { color: theme.danger }]}>{error}</Text>}

      {summary && (
        <View style={[styles.card, { backgroundColor: theme.surface }]}>
          {average ? (
            <>
              <Text style={[styles.big, { color: theme.text }]}>{Math.round(average.kcal)} kcal</Text>
              <Text style={[styles.caption, { color: theme.textMuted }]}>{caption}</Text>
            </>
          ) : (
            <Text style={[styles.caption, { color: theme.textMuted }]}>No entries this week</Text>
          )}
          <View style={styles.chart}>
            <View style={styles.bars}>
              {summary.kcal.map((kcal, i) => {
                const parts = MACROS.map(({ key }) => ({ key, kcal: summary.macros[i][key] * KCAL_PER_GRAM[key] }));
                const other = Math.max(0, kcal - parts.reduce((sum, part) => sum + part.kcal, 0));
                return (
                  <View key={DAYS[i]} style={styles.column} accessible accessibilityLabel={`${DAYS[i]}, ${kcal} calories`}>
                    {kcal > 0 ? (
                      <View style={[styles.bar, { height: (kcal / scale) * BAR_AREA }, i === todayIndex && { borderWidth: 2, borderColor: theme.text }]}>
                        {other > 0 && <View style={{ flex: other, backgroundColor: theme.textMuted }} />}
                        {[...parts].reverse().map((part) => part.kcal > 0 && <View key={part.key} style={{ flex: part.kcal, backgroundColor: theme[part.key] }} />)}
                      </View>
                    ) : (
                      <View style={[styles.empty, { backgroundColor: theme.border }]} />
                    )}
                  </View>
                );
              })}
            </View>
            {goalKcal !== null && (
              <View pointerEvents="none" style={[styles.goalLine, { bottom: (goalKcal / scale) * BAR_AREA, backgroundColor: theme.textMuted }]}>
                <Text style={[styles.goalLabel, { color: theme.textMuted }]} accessibilityLabel={`Daily goal, ${goalKcal} calories`}>
                  {goalKcal}
                </Text>
              </View>
            )}
          </View>
          <View style={styles.letters}>
            {LETTERS.map((letter, i) => (
              <Text key={DAYS[i]} style={[styles.letter, { color: i === todayIndex ? theme.text : theme.textMuted }]} maxFontSizeMultiplier={1.3}>
                {letter}
              </Text>
            ))}
          </View>
        </View>
      )}

      {average && (
        <View style={styles.macros}>
          <Text accessibilityRole="header" style={[styles.heading, { color: theme.textMuted }]}>
            {goal ? 'Average macros vs goal' : 'Average macros'}
          </Text>
          {MACROS.map(({ key, label: name }) => {
            const target = goal?.[key] ?? null;
            return (
              <View key={key} style={styles.macroRow}>
                <Text style={[styles.macroName, { color: theme.text }]} maxFontSizeMultiplier={1.3}>
                  {name}
                </Text>
                <View style={[styles.track, { backgroundColor: theme.border }]}>
                  {target !== null && target > 0 && (
                    <View style={{ width: `${Math.min(100, (average[key] / target) * 100)}%`, height: '100%', backgroundColor: theme[key] }} />
                  )}
                </View>
                <Text style={[styles.macroValue, { color: theme[key] }]} maxFontSizeMultiplier={1.3}>
                  {average[key].toFixed(0)}g
                </Text>
              </View>
            );
          })}
        </View>
      )}

      <WeightCard latest={latestWeight} onChanged={load} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 24, paddingTop: 16, paddingBottom: 16 },
  head: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 16 },
  nav: { flexDirection: 'row', alignItems: 'center', flexShrink: 1 },
  arrow: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  arrowText: { fontSize: 34, lineHeight: 38 },
  dimmed: { opacity: 0.25 },
  title: { fontSize: 28, fontWeight: '700', flexShrink: 1 },
  range: { fontSize: 15 },
  error: { fontSize: 15, paddingVertical: 8 },
  card: { borderRadius: 18, padding: 16 },
  big: { fontSize: 30, fontWeight: '700' },
  caption: { fontSize: 15, marginTop: 2 },
  chart: { marginTop: 16, height: BAR_AREA },
  bars: { flexDirection: 'row', gap: 6, height: BAR_AREA, alignItems: 'flex-end' },
  column: { flex: 1, justifyContent: 'flex-end' },
  bar: { borderRadius: 6, overflow: 'hidden' },
  empty: { height: 6, borderRadius: 3 },
  goalLine: { position: 'absolute', left: 0, right: 0, height: 1 },
  goalLabel: { position: 'absolute', right: 0, bottom: 3, fontSize: 11 },
  letters: { flexDirection: 'row', gap: 6, marginTop: 6 },
  letter: { flex: 1, textAlign: 'center', fontSize: 13, fontWeight: '600' },
  macros: { marginTop: 28, gap: 12 },
  heading: { fontSize: 13, fontWeight: '600' },
  macroRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  macroName: { width: 64, fontSize: 15 },
  track: { flex: 1, height: 8, borderRadius: 4, overflow: 'hidden' },
  macroValue: { width: 52, textAlign: 'right', fontSize: 17, fontWeight: '700' },
});
