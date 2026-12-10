import { Appearance } from 'react-native';
import { chooseAppearance, loadAppearance } from './appearance';

const stored: Record<string, string> = {};
jest.mock('expo-sqlite/kv-store', () => ({
  getItemSync: (key: string) => stored[key] ?? null,
  setItemSync: (key: string, value: string) => {
    stored[key] = value;
  },
}));

const setColorScheme = jest.spyOn(Appearance, 'setColorScheme').mockImplementation(() => {});

beforeEach(() => {
  setColorScheme.mockClear();
  delete stored.appearance;
});

test('a saved dark-based theme comes back on launch and sets the dark scheme', () => {
  stored.appearance = 'ember';
  loadAppearance();
  expect(setColorScheme).toHaveBeenLastCalledWith('dark');
});

test('an unknown saved value leaves System and the device scheme alone', () => {
  stored.appearance = 'neon';
  loadAppearance();
  expect(setColorScheme).not.toHaveBeenCalled();
});

test('choosing saves it, and System hands the scheme back to the device', () => {
  chooseAppearance('matcha');
  expect(stored.appearance).toBe('matcha');
  expect(setColorScheme).toHaveBeenLastCalledWith('light');
  chooseAppearance('system');
  expect(setColorScheme).toHaveBeenLastCalledWith('unspecified');
});
