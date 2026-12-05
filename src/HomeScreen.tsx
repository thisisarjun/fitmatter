import { useCallback, useEffect, useState } from 'react';
import { Button, FlatList, StyleSheet, Text, View } from 'react-native';
import Swipeable from 'react-native-gesture-handler/ReanimatedSwipeable';
import { SafeAreaView } from 'react-native-safe-area-context';
import { TodayEntry, deleteEntry, getTodayEntries } from './db';
import { totalMacros } from './macros';

export function HomeScreen({ onAdd }: { onAdd: () => void }) {
  const [entries, setEntries] = useState<TodayEntry[]>([]);

  const load = useCallback(async () => setEntries(await getTodayEntries()), []);
  useEffect(() => {
    load();
  }, [load]);

  const total = totalMacros(entries.map((e) => e.macros));

  return (
    <SafeAreaView style={styles.container}>
      <Text style={styles.title}>Today</Text>
      <Text style={styles.totals}>
        Carbs {total.carbs.toFixed(1)}g · Protein {total.protein.toFixed(1)}g · Fat {total.fat.toFixed(1)}g
      </Text>
      <FlatList
        data={entries}
        keyExtractor={(e) => String(e.id)}
        ListEmptyComponent={<Text style={styles.empty}>No entries yet today</Text>}
        renderItem={({ item }) => (
          <Swipeable
            renderRightActions={() => (
              <View style={styles.deleteAction}>
                <Text style={styles.deleteText}>Delete</Text>
              </View>
            )}
            onSwipeableOpen={async () => {
              await deleteEntry(item.id);
              await load();
            }}
          >
            <View style={styles.row}>
              <Text style={styles.name}>{item.name} · {item.grams}g</Text>
              <Text>
                C {item.macros.carbs.toFixed(1)} · P {item.macros.protein.toFixed(1)} · F {item.macros.fat.toFixed(1)}
              </Text>
            </View>
          </Swipeable>
        )}
      />
      <Button title="Add" onPress={onAdd} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16 },
  title: { fontSize: 28, fontWeight: '700' },
  totals: { fontSize: 16, marginVertical: 12 },
  empty: { color: '#888', marginTop: 24 },
  deleteAction: { backgroundColor: '#d33', justifyContent: 'center', paddingHorizontal: 24 },
  deleteText: { color: '#fff', fontWeight: '600' },
  row: { paddingVertical: 8, backgroundColor: '#fff', borderBottomWidth: StyleSheet.hairlineWidth, borderColor: '#ccc' },
  name: { fontWeight: '600' },
});
