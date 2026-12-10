import Storage from 'expo-sqlite/kv-store';
import { useSyncExternalStore } from 'react';
import { Appearance } from 'react-native';

export const APPEARANCES = [
  { choice: 'system', label: 'System', scheme: 'unspecified' },
  { choice: 'light', label: 'Light', scheme: 'light' },
  { choice: 'dark', label: 'Dark', scheme: 'dark' },
  { choice: 'midnight', label: 'Midnight', scheme: 'dark' },
  { choice: 'matcha', label: 'Matcha', scheme: 'light' },
  { choice: 'ember', label: 'Ember', scheme: 'dark' },
  { choice: 'lavender', label: 'Lavender', scheme: 'light' },
] as const;

export type AppearanceChoice = (typeof APPEARANCES)[number]['choice'];

const KEY = 'appearance';
const listeners = new Set<() => void>();
let current: AppearanceChoice = 'system';

function apply(choice: AppearanceChoice) {
  current = choice;
  // Named themes also set the system scheme, so the status bar and date picker match them.
  Appearance.setColorScheme(APPEARANCES.find((a) => a.choice === choice)!.scheme);
  listeners.forEach((listener) => listener());
}

export function loadAppearance() {
  try {
    const value = Storage.getItemSync(KEY);
    const found = APPEARANCES.find((a) => a.choice === value);
    if (found) apply(found.choice);
  } catch {}
}

export function chooseAppearance(choice: AppearanceChoice) {
  apply(choice);
  Storage.setItemSync(KEY, choice);
}

export function useAppearance(): AppearanceChoice {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => current,
  );
}
