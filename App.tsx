import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AddScreen } from './src/AddScreen';
import { HomeScreen } from './src/HomeScreen';

export default function App() {
  const [adding, setAdding] = useState(false);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
    <SafeAreaProvider>
      {adding ? (
        <AddScreen
          onCancel={() => setAdding(false)}
          onDone={() => setAdding(false)}
        />
      ) : (
        <HomeScreen onAdd={() => setAdding(true)} />
      )}
      <StatusBar style="auto" />
    </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
