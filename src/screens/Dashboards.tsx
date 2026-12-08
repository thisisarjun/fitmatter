import { useEffect, useState } from 'react';
import { AppState, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '../components/Button';
import { Entry } from '../data/db';
import { sync } from '../data/sync';
import { HomeScreen } from './HomeScreen';
import { Macros } from '../logic/macros';
import { useTheme } from '../theme';
import { WeekScreen } from './WeekScreen';

type Props = {
  day: string;
  today: string;
  onDay: (day: string) => void;
  onAdd: () => void;
  onEdit: (entry: Entry) => void;
  onGoal: (goal: Macros | null) => void;
};

export function Dashboards({ day, today, onDay, onAdd, onEdit, onGoal }: Props) {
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
          <HomeScreen key={restores} day={day} today={today} onDay={onDay} onEdit={onEdit} onGoal={onGoal} />
        </View>
        <View style={{ width }}>
          <WeekScreen key={restores} onRestored={() => setRestores((n) => n + 1)} />
        </View>
      </ScrollView>
      <View style={styles.footer}>
        <Button title="Add" onPress={onAdd} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  pager: { flex: 1 },
  footer: { paddingHorizontal: 24, paddingBottom: 8, paddingTop: 8 },
});
