import { useCallback, useEffect, useState } from 'react';
import { Button, FlatList, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { TodayEntry, getEntryTimestamps, getTodayEntries } from './db';
import { MacroRing } from './MacroRing';
import { totalMacros } from './macros';
import { streak } from './streak';

export function HomeScreen({ onAdd }: { onAdd: () => void }) {
  const [entries, setEntries] = useState<TodayEntry[]>([]);
  const [streakDays, setStreakDays] = useState(0);

  const load = useCallback(async () => {
    setEntries(await getTodayEntries());
    setStreakDays(streak(await getEntryTimestamps(), Date.now()));
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const total = totalMacros(entries.map((e) => e.macros));

  return (
    <SafeAreaView style={styles.container}>
      <Text style={styles.title}>Today</Text>
      <Text style={styles.streak}>Streak: {streakDays}</Text>
      <Text style={styles.totals}>
        Carbs {total.carbs.toFixed(1)}g · Protein {total.protein.toFixed(1)}g · Fat {total.fat.toFixed(1)}g
      </Text>
      <MacroRing total={total} />
      <FlatList
        data={entries}
        keyExtractor={(e) => String(e.id)}
        ListEmptyComponent={<Text style={styles.empty}>No entries yet today</Text>}
        renderItem={({ item }) => (
          <View style={styles.row}>
            <Text style={styles.name}>{item.name} · {item.grams}g</Text>
            <Text>
              C {item.macros.carbs.toFixed(1)} · P {item.macros.protein.toFixed(1)} · F {item.macros.fat.toFixed(1)}
            </Text>
          </View>
        )}
      />
      <Button title="Add" onPress={onAdd} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16 },
  title: { fontSize: 28, fontWeight: '700' },
  streak: { fontSize: 16, marginTop: 4 },
  totals: { fontSize: 16, marginVertical: 12 },
  empty: { color: '#888', marginTop: 24 },
  row: { paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: '#ccc' },
  name: { fontWeight: '600' },
});
