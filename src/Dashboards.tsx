import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from './Button';
import { TodayEntry } from './db';
import { HomeScreen } from './HomeScreen';
import { Macros } from './macros';
import { useTheme } from './theme';
import { WeekScreen } from './WeekScreen';

type Props = { onAdd: () => void; onEdit: (entry: TodayEntry) => void; onGoal: (goal: Macros | null) => void };

export function Dashboards({ onAdd, onEdit, onGoal }: Props) {
  const theme = useTheme();
  const { width } = useWindowDimensions();

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
      <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} style={styles.pager}>
        <View style={{ width }}>
          <HomeScreen onEdit={onEdit} onGoal={onGoal} />
        </View>
        <View style={{ width }}>
          <WeekScreen />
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
