import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { AppState, BackHandler, KeyboardAvoidingView, Platform } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { loadAppearance } from './src/data/appearance';
import { Splash } from './src/components/Splash';
import { ProfileScreen } from './src/screens/ProfileScreen';
import { AddScreen } from './src/screens/AddScreen';
import { Dashboards } from './src/screens/Dashboards';
import { Entry } from './src/data/db';
import { refreshReminder } from './src/data/reminder';
import { FoodScreen } from './src/screens/FoodScreen';
import { GoalScreen } from './src/screens/GoalScreen';
import { fillForm } from './src/logic/entryForm';
import { Goal } from './src/logic/goal';
import { Meal } from './src/logic/meals';
import { useDay } from './src/useDay';

type Screen = { name: 'home' } | { name: 'add'; day: string; meal: Meal } | { name: 'logged'; entry: Entry } | { name: 'goal'; goal: Goal | null } | { name: 'account' };

loadAppearance();

export default function App() {
  const { day, today, setDay } = useDay();
  const [screen, setScreen] = useState<Screen>({ name: 'home' });
  const [splash, setSplash] = useState(true);
  const home = () => setScreen({ name: 'home' });

  useEffect(() => {
    if (screen.name === 'home') refreshReminder().catch(() => {});
  }, [screen.name]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') refreshReminder().catch(() => {});
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (screen.name === 'home') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      home();
      return true;
    });
    return () => sub.remove();
  }, [screen.name]);

  return (
    <SafeAreaProvider>
      {/* Edge-to-edge Android no longer resizes for the keyboard, and automaticallyAdjustKeyboardInsets is iOS-only. */}
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'android' ? 'padding' : undefined}>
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
        {screen.name === 'account' && <ProfileScreen onDone={home} />}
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
      </KeyboardAvoidingView>
      {splash && <Splash onDone={() => setSplash(false)} />}
      <StatusBar style="auto" />
    </SafeAreaProvider>
  );
}
