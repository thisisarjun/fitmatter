import { useCallback, useEffect, useState } from 'react';
import { AppState, ScrollView, StyleSheet, Text, View } from 'react-native';
import { BackupActions } from './BackupActions';
import { dayKey } from '../logic/days';
import { getEntriesSince, getGoal } from '../data/db';
import { Goal } from '../logic/goal';
import { useTheme } from '../theme';
import { weekDays, weekSummary } from '../logic/week';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const BAR_AREA = 160;
const PLOT = BAR_AREA + 20;
const MACROS = [
  { key: 'carbs', label: 'Carbs' },
  { key: 'protein', label: 'Protein' },
  { key: 'fat', label: 'Fat' },
] as const;

type Summary = ReturnType<typeof weekSummary>;

export function WeekScreen({ onRestored }: { onRestored: () => void }) {
  const theme = useTheme();
  const [summary, setSummary] = useState<Summary | null>(null);
  const [goal, setGoal] = useState<Goal | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const now = Date.now();
      const [entries, savedGoal] = await Promise.all([getEntriesSince(dayKey(weekDays(now)[0])), getGoal()]);
      setSummary(weekSummary(entries, now));
      setGoal(savedGoal);
      setError(null);
    } catch {
      setError('Could not load this week, try again');
    }
  }, []);
  useEffect(() => {
    load();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') load();
    });
    return () => sub.remove();
  }, [load]);

  const goalKcal = goal ? Math.round(goal.calories) : null;
  const scale = Math.max(...(summary?.kcal ?? [0]), goalKcal ?? 0, 1);
  const goalBottom = goalKcal === null ? 0 : (goalKcal / scale) * BAR_AREA;

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
      <Text style={[styles.title, { color: theme.text }]}>Week</Text>
      {error && <Text style={[styles.error, { color: theme.danger }]}>{error}</Text>}
      {summary && !summary.average && (
        <Text style={[styles.empty, { color: theme.textMuted }]}>No entries yet this week</Text>
      )}
      {summary?.average && (
        <View>
          {goalKcal !== null && (
            <Text
              accessibilityLabel={`Daily goal, ${goalKcal} calories`}
              style={[styles.goalText, { color: theme.textMuted }]}
              maxFontSizeMultiplier={1.3}
            >
              Goal {goalKcal} kcal
            </Text>
          )}
          <View style={styles.chart}>
            <View style={styles.bars}>
              {summary.kcal.map((kcal, i) => (
                <View key={DAYS[i]} style={styles.column} accessible accessibilityLabel={`${DAYS[i]}, ${kcal} calories`}>
                  <View style={styles.barSlot}>
                    {kcal > 0 && (
                      <Text style={[styles.value, { color: theme.text }]} maxFontSizeMultiplier={1.3} numberOfLines={1}>
                        {kcal}
                      </Text>
                    )}
                    <View style={[styles.bar, { backgroundColor: theme.accent, height: (kcal / scale) * BAR_AREA }]} />
                  </View>
                  <Text style={[styles.day, { color: theme.textMuted }]} maxFontSizeMultiplier={1.3}>
                    {LETTERS[i]}
                  </Text>
                </View>
              ))}
            </View>
            {goalKcal !== null && (
              <View pointerEvents="none" style={styles.plot}>
                <View style={[styles.goalLine, { bottom: goalBottom, backgroundColor: theme.textMuted }]} />
              </View>
            )}
          </View>
          <View style={styles.average}>
            <Text accessibilityRole="header" style={[styles.heading, { color: theme.textMuted }]}>
              Average per Logged day
            </Text>
            <Text style={[styles.averageKcal, { color: theme.text }]}>
              {Math.round(summary.average.kcal)} kcal
            </Text>
            <View style={styles.totals}>
              {MACROS.map(({ key, label }) => (
                <View key={key} style={styles.total}>
                  <Text style={[styles.totalValue, { color: theme[key] }]} maxFontSizeMultiplier={1.3}>
                    {summary.average![key].toFixed(0)}g
                  </Text>
                  <Text style={[styles.totalLabel, { color: theme.textMuted }]} maxFontSizeMultiplier={1.3}>
                    {label}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        </View>
      )}
      <BackupActions onRestored={onRestored} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 24, paddingTop: 16, paddingBottom: 16 },
  title: { fontSize: 34, fontWeight: '700', marginBottom: 24 },
  error: { fontSize: 15, paddingVertical: 8 },
  chart: { marginTop: 8 },
  bars: { flexDirection: 'row', gap: 6 },
  column: { flex: 1, alignItems: 'center' },
  barSlot: { height: PLOT, justifyContent: 'flex-end', alignItems: 'center', alignSelf: 'stretch' },
  bar: { alignSelf: 'stretch', borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  value: { fontSize: 11, fontWeight: '600', marginBottom: 2 },
  day: { fontSize: 13, fontWeight: '600', paddingVertical: 4, textAlign: 'center' },
  plot: { position: 'absolute', top: 0, left: 0, right: 0, height: PLOT },
  goalLine: { position: 'absolute', left: 0, right: 0, height: 1 },
  goalText: { fontSize: 15, marginBottom: 4 },
  average: { marginTop: 32 },
  heading: { fontSize: 13, fontWeight: '600', letterSpacing: 0.8 },
  averageKcal: { fontSize: 28, fontWeight: '700', marginTop: 4 },
  totals: { flexDirection: 'row', gap: 16, marginTop: 16 },
  total: { flex: 1, alignItems: 'center' },
  totalValue: { fontSize: 22, fontWeight: '700' },
  totalLabel: { fontSize: 15, marginTop: 2 },
  empty: { fontSize: 17, paddingVertical: 24 },
});
