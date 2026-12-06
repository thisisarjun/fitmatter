import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AddScreen } from './src/AddScreen';
import { normalizeBarcode } from './src/barcode';
import { Dashboards } from './src/Dashboards';
import { EditEntryScreen } from './src/EditEntryScreen';
import { Food, TodayEntry, getFood } from './src/db';
import { GoalScreen } from './src/GoalScreen';
import { LogFoodScreen } from './src/LogFoodScreen';
import { Macros } from './src/macros';
import { Meal } from './src/meals';
import { lookupProduct, Product } from './src/openFoodFacts';
import { ScanScreen } from './src/ScanScreen';
import { useTheme } from './src/theme';

type Screen =
  | { name: 'home' }
  | { name: 'scan' }
  | { name: 'lookup' }
  | { name: 'form'; barcode?: string; product?: Product; notice?: string }
  | { name: 'edit'; entry: TodayEntry }
  | { name: 'goal'; goal: Macros | null }
  | { name: 'log'; food: Food; grams?: string; meal?: Meal; notice?: string };

export default function App() {
  const theme = useTheme();
  const [screen, setScreen] = useState<Screen>({ name: 'home' });
  const home = () => setScreen({ name: 'home' });

  async function onScanned(raw: string) {
    const barcode = normalizeBarcode(raw);
    const food = await getFood(barcode).catch(() => null);
    if (food) {
      setScreen({ name: 'log', food });
      return;
    }
    setScreen({ name: 'lookup' });
    const result = await lookupProduct(barcode);
    if (result === 'unavailable') {
      setScreen({ name: 'form', barcode, notice: 'No connection — enter from the label' });
    } else if (result === null) {
      setScreen({ name: 'form', barcode, notice: 'Not found — enter from the label' });
    } else {
      setScreen({ name: 'form', barcode, product: result });
    }
  }

  return (
    <SafeAreaProvider>
      {screen.name === 'home' && (
        <Dashboards
          onAdd={() => setScreen({ name: 'scan' })}
          onEdit={(entry) => setScreen({ name: 'edit', entry })}
          onGoal={(goal) => setScreen({ name: 'goal', goal })}
        />
      )}
      {screen.name === 'goal' && <GoalScreen goal={screen.goal} onCancel={home} onDone={home} />}
      {screen.name === 'scan' && (
        <ScanScreen
          onScanned={onScanned}
          onPickFood={(food) => setScreen({ name: 'log', food })}
          onType={() => setScreen({ name: 'form' })}
          onCancel={home}
        />
      )}
      {screen.name === 'lookup' && (
        <View style={[styles.center, { backgroundColor: theme.background }]}>
          <ActivityIndicator size="large" />
        </View>
      )}
      {screen.name === 'form' && (
        <AddScreen
          initialBarcode={screen.barcode}
          initialProduct={screen.product}
          notice={screen.notice}
          onCancel={home}
          onDone={home}
          onKnownFood={(food, grams, meal) =>
            setScreen({ name: 'log', food, grams, meal, notice: 'Already saved — using the saved Macros' })
          }
        />
      )}
      {screen.name === 'edit' && <EditEntryScreen entry={screen.entry} onCancel={home} onDone={home} />}
      {screen.name === 'log' && (
        <LogFoodScreen food={screen.food} initialGrams={screen.grams} initialMeal={screen.meal} notice={screen.notice} onCancel={home} onDone={home} />
      )}
      <StatusBar style="auto" />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
