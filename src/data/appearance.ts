import Storage from 'expo-sqlite/kv-store';
import { Appearance } from 'react-native';

export type AppearanceChoice = 'system' | 'light' | 'dark';

const KEY = 'appearance';

export function savedAppearance(): AppearanceChoice {
  try {
    const value = Storage.getItemSync(KEY);
    if (value === 'light' || value === 'dark') return value;
  } catch {}
  return 'system';
}

export function applyAppearance(choice: AppearanceChoice) {
  Appearance.setColorScheme(choice === 'system' ? 'unspecified' : choice);
}

export function chooseAppearance(choice: AppearanceChoice) {
  applyAppearance(choice);
  Storage.setItemSync(KEY, choice);
}
