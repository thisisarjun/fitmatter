import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AddScreen } from './src/screens/AddScreen';
import { Dashboards } from './src/screens/Dashboards';
import { Entry } from './src/data/db';
import { EntryScreen } from './src/screens/EntryScreen';
import { GoalScreen } from './src/screens/GoalScreen';
import { fillForm } from './src/logic/entryForm';
import { Macros } from './src/logic/macros';
import { useDay } from './src/useDay';

type Screen = { name: 'home' } | { name: 'add'; day: string } | { name: 'edit'; entry: Entry } | { name: 'goal'; goal: Macros | null };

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
          onAdd={() => setScreen({ name: 'add', day })}
          onEdit={(entry) => setScreen({ name: 'edit', entry })}
          onGoal={(goal) => setScreen({ name: 'goal', goal })}
        />
      )}
      {screen.name === 'goal' && <GoalScreen goal={screen.goal} onCancel={home} onDone={home} />}
      {screen.name === 'add' && <AddScreen day={screen.day} today={today} onDone={home} />}
      {screen.name === 'edit' && (
        <EntryScreen
          day={screen.entry.day}
          title="Edit Entry"
          entry={screen.entry}
          start={fillForm(screen.entry)}
          startMeal={screen.entry.meal}
          onDone={home}
          onDeleted={home}
          onCancel={home}
        />
      )}
      <StatusBar style="auto" />
    </SafeAreaProvider>
  );
}
