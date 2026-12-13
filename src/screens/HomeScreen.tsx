import { useEffect, useRef, useState } from 'react';
import { Alert, AppState, Pressable, SectionList, StyleSheet, Text, TextInput, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { DayBar } from '../components/DayBar';
import { FoodRow } from '../components/FoodRow';
import { getAccount } from '../data/account';
import { Entry, copyMeal, deleteEntry, getEntries, getGoal, getLoggedDays, saveSavedMeal } from '../data/db';
import { sync } from '../data/sync';
import { MacroRing } from '../components/MacroRing';
import { Goal } from '../logic/goal';
import { MACROS, goalShare, totalCalories, totalMacros } from '../logic/macros';
import { MEAL_LABELS, Meal, groupByMeal } from '../logic/meals';
import { streak } from '../logic/streak';
import { useTheme } from '../theme';

type Props = {
  day: string;
  today: string;
  onDay: (day: string) => void;
  onAdd: (meal: Meal) => void;
  onOpen: (entry: Entry) => void;
  onGoal: (goal: Goal | null) => void;
  onAccount: () => void;
};

export function HomeScreen({ day, today, onDay, onAdd, onOpen, onGoal, onAccount }: Props) {
  const theme = useTheme();
  const [email, setEmail] = useState<string | null | undefined>(undefined);
  const [loaded, setLoaded] = useState<{ day: string; entries: Entry[] } | null>(null);
  const [streakDays, setStreakDays] = useState(0);
  const [goal, setGoal] = useState<Goal | null>(null);
  const [goalLoaded, setGoalLoaded] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [copyError, setCopyError] = useState(false);
  const [naming, setNaming] = useState<{ meal: Meal; name: string } | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [changes, setChanges] = useState(0);
  const inFlight = useRef(false);

  useEffect(() => {
    getAccount().then((account) => setEmail(account?.email ?? null), () => setEmail(null));
  }, []);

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
  }, [day, today, changes]);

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

  async function saveAsSavedMeal() {
    if (!naming) return;
    try {
      await saveSavedMeal(naming.name, day, naming.meal);
      setNaming(null);
      setSaveError(null);
    } catch {
      setSaveError('Could not save, use a name not used by another Saved meal');
    }
  }

  function confirmDelete(entry: Entry) {
    Alert.alert('Delete this Entry?', entry.name, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteEntry(entry.id);
            sync();
            setChanges((n) => n + 1);
          } catch {
            setError('Could not delete, try again');
          }
        },
      },
    ]);
  }

  const entries = loaded?.day === day ? loaded.entries : [];
  const dayLoaded = loaded?.day === day;
  const total = totalMacros(entries.map((e) => e.macros));

  const header = (
    <View>
      <View style={styles.titleRow}>
        <DayBar day={day} today={today} onChange={onDay} />
        <View style={styles.titleEnd}>
          {email === null && (
            <Pressable accessibilityRole="button" accessibilityLabel="Sign in" style={[styles.avatar, { backgroundColor: theme.accent }]} onPress={onAccount}>
              <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={theme.onAccent} strokeWidth={2} strokeLinecap="round">
                <Circle cx={12} cy={8} r={4} />
                <Path d="M4 21c0-4 3.6-7 8-7s8 3 8 7" />
              </Svg>
            </Pressable>
          )}
          {email && (
            <Pressable accessibilityRole="button" accessibilityLabel="Account" style={[styles.avatar, { backgroundColor: theme.surface }]} onPress={onAccount}>
              <Text style={[styles.pillText, { color: theme.text }]}>{email[0].toUpperCase()}</Text>
            </Pressable>
          )}
        </View>
      </View>
      {day === today && (
        <View style={[styles.pill, styles.streak, { backgroundColor: theme.surface }]}>
          <Text style={[styles.pillText, { color: theme.text }]}>{streakDays}-day Streak</Text>
        </View>
      )}
      <MacroRing total={total} kcal={Math.round(totalCalories(entries))} goalKcal={goal ? Math.round(goal.calories) : null} onPress={() => goalLoaded && onGoal(goal)} />
      {goalLoaded && !goal && (
        <Pressable accessibilityRole="link" style={styles.setGoal} onPress={() => onGoal(null)}>
          <Text style={[styles.setGoalText, { color: theme.text }]}>Set goal</Text>
        </Pressable>
      )}
      <View style={styles.totals}>
        {MACROS.map(({ key, label }) => {
          const target = goal?.[key] ?? null;
          return (
            <View
              key={key}
              style={styles.total}
              accessible={target !== null}
              accessibilityLabel={target !== null ? `${label}, ${total[key].toFixed(0)} of ${target} grams` : undefined}
            >
              <Text style={[styles.totalValue, target !== null && styles.totalValueGoal, { color: theme[key] }]} maxFontSizeMultiplier={1.3}>
                {total[key].toFixed(0)}{target !== null ? ` / ${target}` : ''}g
              </Text>
              <Text style={[styles.totalLabel, { color: theme.textMuted }]} maxFontSizeMultiplier={1.3}>
                {label}
              </Text>
              {target !== null && (
                <View style={[styles.bar, { backgroundColor: theme.surface }]}>
                  <View style={[styles.barFill, { backgroundColor: theme[key], width: `${goalShare(total[key], target) * 100}%` }]} />
                </View>
              )}
            </View>
          );
        })}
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
        renderSectionHeader={({ section }) => {
          const label = MEAL_LABELS[section.meal];
          return (
            <View style={styles.sectionRow}>
              <View style={styles.sectionTitle}>
                <Text accessibilityRole="header" style={[styles.section, { color: theme.text }]}>
                  {label}
                </Text>
                {dayLoaded && <Text style={[styles.sectionKcal, { color: theme.textMuted }]}>{section.kcal} kcal</Text>}
              </View>
              {day !== today && section.data.length > 0 && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Log ${label} again today`}
                  style={styles.logAgain}
                  onPress={() => logAgain(section.meal)}
                >
                  <Text style={[styles.logAgainText, { color: theme.text }]}>Log again</Text>
                </Pressable>
              )}
              {section.data.length > 0 && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Save ${label} as a Saved meal`}
                  style={styles.logAgain}
                  onPress={() => {
                    setSaveError(null);
                    setNaming({ meal: section.meal, name: '' });
                  }}
                >
                  <Text style={[styles.logAgainText, { color: theme.text }]}>Save</Text>
                </Pressable>
              )}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Add to ${label}`}
                style={({ pressed }) => [styles.add, { backgroundColor: theme.surface }, pressed && styles.dimmed]}
                onPress={() => onAdd(section.meal)}
              >
                <Text style={[styles.addText, { color: theme.text }]}>Add</Text>
              </Pressable>
              {naming?.meal === section.meal && (
                <View style={styles.naming}>
                  <TextInput
                    style={[styles.input, { backgroundColor: theme.surface, color: theme.text }]}
                    accessibilityLabel="Saved meal name"
                    placeholder="Name this Saved meal"
                    placeholderTextColor={theme.textMuted}
                    value={naming.name}
                    onChangeText={(name) => setNaming({ meal: naming.meal, name })}
                    autoFocus
                  />
                  {saveError && <Text style={[styles.error, { color: theme.danger }]}>{saveError}</Text>}
                  <View style={styles.namingButtons}>
                    <Pressable accessibilityRole="button" style={styles.logAgain} onPress={() => setNaming(null)}>
                      <Text style={[styles.logAgainText, { color: theme.text }]}>Cancel</Text>
                    </Pressable>
                    <Pressable accessibilityRole="button" style={styles.logAgain} onPress={saveAsSavedMeal}>
                      <Text style={[styles.logAgainText, { color: theme.text }]}>Save Saved meal</Text>
                    </Pressable>
                  </View>
                </View>
              )}
            </View>
          );
        }}
        renderSectionFooter={({ section }) =>
          dayLoaded && section.data.length === 0 ? <Text style={[styles.empty, { color: theme.textMuted }]}>Nothing yet</Text> : null
        }
        renderItem={({ item }) => <FoodRow food={item} onPress={() => onOpen(item)} onDelete={() => confirmDelete(item)} />}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  list: { flex: 1 },
  listContent: { paddingHorizontal: 24, paddingTop: 16, paddingBottom: 16 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 12 },
  titleEnd: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  pill: { borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  streak: { alignSelf: 'flex-start', marginBottom: 24 },
  avatar: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  pillText: { fontSize: 15, fontWeight: '600' },
  totals: { flexDirection: 'row', gap: 16, marginTop: 24 },
  total: { flex: 1, alignItems: 'center' },
  totalValue: { fontSize: 28, fontWeight: '700', textAlign: 'center' },
  totalValueGoal: { fontSize: 17 },
  totalLabel: { fontSize: 15, marginTop: 2 },
  bar: { alignSelf: 'stretch', height: 4, borderRadius: 2, marginTop: 6, overflow: 'hidden' },
  barFill: { height: 4 },
  setGoal: { alignSelf: 'center', minHeight: 44, justifyContent: 'center', marginTop: 8 },
  setGoalText: { fontSize: 17, fontWeight: '600', textDecorationLine: 'underline' },
  sectionRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12, marginTop: 20 },
  sectionTitle: { flexGrow: 1, flexDirection: 'row', alignItems: 'baseline', gap: 12 },
  section: { fontSize: 22, fontWeight: '700' },
  sectionKcal: { fontSize: 17 },
  add: { minHeight: 44, borderRadius: 22, paddingHorizontal: 20, justifyContent: 'center' },
  addText: { fontSize: 17, fontWeight: '600' },
  dimmed: { opacity: 0.5 },
  logAgain: { minHeight: 44, justifyContent: 'center' },
  logAgainText: { fontSize: 15, fontWeight: '600', textDecorationLine: 'underline' },
  naming: { flexBasis: '100%' },
  namingButtons: { flexDirection: 'row', justifyContent: 'flex-end', gap: 24 },
  input: { borderRadius: 14, paddingHorizontal: 16, paddingVertical: 14, fontSize: 17 },
  error: { fontSize: 15, paddingVertical: 8 },
  empty: { fontSize: 17, paddingVertical: 4 },
});
