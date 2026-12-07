import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Dashboards } from './src/screens/Dashboards';
import { Entry } from './src/data/db';
import { EntryScreen } from './src/screens/EntryScreen';
import { GoalScreen } from './src/screens/GoalScreen';
import { Macros } from './src/logic/macros';
import { useDay } from './src/useDay';

type Screen = { name: 'home' } | { name: 'entry'; day: string; entry?: Entry } | { name: 'goal'; goal: Macros | null };

export default function App() {
  const { day, today, setDay } = useDay();
  const [screen, setScreen] = useState<Screen>({ name: 'home' });
  const home = () => setScreen({ name: 'home' });

  return (
    <SafeAreaProvider>
      {screen.name === 'home' && (
        <Dashboards
          day={day}
          today={today}
          onDay={setDay}
          onAdd={() => setScreen({ name: 'entry', day })}
          onEdit={(entry) => setScreen({ name: 'entry', day: entry.day, entry })}
          onGoal={(goal) => setScreen({ name: 'goal', goal })}
        />
      )}
      {screen.name === 'goal' && <GoalScreen goal={screen.goal} onCancel={home} onDone={home} />}
      {screen.name === 'entry' && <EntryScreen day={screen.day} entry={screen.entry} onCancel={home} onDone={home} />}
      <StatusBar style="auto" />
    </SafeAreaProvider>
  );
}
