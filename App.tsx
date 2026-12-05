import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AddScreen } from './src/AddScreen';
import { HomeScreen } from './src/HomeScreen';

export default function App() {
  const [adding, setAdding] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  return (
    <SafeAreaProvider>
      {adding ? (
        <AddScreen
          onCancel={() => setAdding(false)}
          onDone={() => {
            setAdding(false);
            setRefreshKey((k) => k + 1);
          }}
        />
      ) : (
        <HomeScreen onAdd={() => setAdding(true)} refreshKey={refreshKey} />
      )}
      <StatusBar style="auto" />
    </SafeAreaProvider>
  );
}
