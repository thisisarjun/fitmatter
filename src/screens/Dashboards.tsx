import { useEffect, useState } from 'react';
import { AppState, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Entry } from '../data/db';
import { sync } from '../data/sync';
import { HomeScreen } from './HomeScreen';
import { Goal } from '../logic/goal';
import { Meal } from '../logic/meals';
import { useTheme } from '../theme';
import { WeekScreen } from './WeekScreen';

type Props = {
  day: string;
  today: string;
  onDay: (day: string) => void;
  onAdd: (meal: Meal) => void;
  onOpen: (entry: Entry) => void;
  onGoal: (goal: Goal | null) => void;
  onAccount: () => void;
};

export function Dashboards({ day, today, onDay, onAdd, onOpen, onGoal, onAccount }: Props) {
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const [restores, setRestores] = useState(0);

  useEffect(() => {
    sync();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') sync();
    });
    return () => sub.remove();
  }, []);

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
      <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} style={styles.pager}>
        <View style={{ width }}>
          <HomeScreen key={restores} day={day} today={today} onDay={onDay} onAdd={onAdd} onOpen={onOpen} onGoal={onGoal} onAccount={onAccount} />
        </View>
        <View style={{ width }}>
          <WeekScreen key={restores} onRestored={() => setRestores((n) => n + 1)} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  pager: { flex: 1 },
});
