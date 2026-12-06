import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AddScreen } from './src/AddScreen';
import { normalizeBarcode } from './src/barcode';
import { Food, getFood } from './src/db';
import { HomeScreen } from './src/HomeScreen';
import { LogFoodScreen } from './src/LogFoodScreen';
import { ScanScreen } from './src/ScanScreen';

type Screen =
  | { name: 'home' }
  | { name: 'scan' }
  | { name: 'form'; barcode?: string }
  | { name: 'log'; food: Food };

export default function App() {
  const [screen, setScreen] = useState<Screen>({ name: 'home' });
  const home = () => setScreen({ name: 'home' });

  async function onScanned(raw: string) {
    const barcode = normalizeBarcode(raw);
    const food = await getFood(barcode).catch(() => null);
    setScreen(food ? { name: 'log', food } : { name: 'form', barcode });
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
    <SafeAreaProvider>
      {screen.name === 'home' && <HomeScreen onAdd={() => setScreen({ name: 'scan' })} />}
      {screen.name === 'scan' && (
        <ScanScreen
          onScanned={onScanned}
          onPickFood={(food) => setScreen({ name: 'log', food })}
          onType={() => setScreen({ name: 'form' })} onCancel={home} />
      )}
      {screen.name === 'form' && (
        <AddScreen
          initialBarcode={screen.barcode}
          onCancel={home}
          onDone={home}
          onKnownFood={(food) => setScreen({ name: 'log', food })}
        />
      )}
      {screen.name === 'log' && <LogFoodScreen food={screen.food} onCancel={home} onDone={home} />}
      <StatusBar style="auto" />
    </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
