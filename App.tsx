import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { applyAppearance, savedAppearance } from './src/data/appearance';
import { AccountScreen } from './src/screens/AccountScreen';
import { AddScreen } from './src/screens/AddScreen';
import { Dashboards } from './src/screens/Dashboards';
import { Entry } from './src/data/db';
import { FoodScreen } from './src/screens/FoodScreen';
import { GoalScreen } from './src/screens/GoalScreen';
import { fillForm } from './src/logic/entryForm';
import { Goal } from './src/logic/goal';
import { Meal } from './src/logic/meals';
import { useDay } from './src/useDay';

type Screen = { name: 'home' } | { name: 'add'; day: string; meal: Meal } | { name: 'logged'; entry: Entry } | { name: 'goal'; goal: Goal | null } | { name: 'account' };

applyAppearance(savedAppearance());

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
          onAdd={(meal) => setScreen({ name: 'add', day, meal })}
          onOpen={(entry) => setScreen({ name: 'logged', entry })}
          onGoal={(goal) => setScreen({ name: 'goal', goal })}
          onAccount={() => setScreen({ name: 'account' })}
        />
      )}
      {screen.name === 'account' && <AccountScreen onDone={home} />}
      {screen.name === 'goal' && <GoalScreen goal={screen.goal} onCancel={home} onDone={home} />}
      {screen.name === 'add' && <AddScreen day={screen.day} meal={screen.meal} onDone={home} />}
      {screen.name === 'logged' && (
        <FoodScreen
          day={screen.entry.day}
          meal={screen.entry.meal}
          entryId={screen.entry.id}
          start={fillForm(screen.entry)}
          onDone={home}
          onBack={home}
        />
      )}
      <StatusBar style="auto" />
    </SafeAreaProvider>
  );
}
