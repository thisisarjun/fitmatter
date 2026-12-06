import { useColorScheme } from 'react-native';

const light = {
  background: '#FFFFFF',
  surface: '#F2F2F7',
  text: '#111114',
  textMuted: '#6B6B73',
  border: '#E3E3E8',
  accent: '#111114',
  onAccent: '#FFFFFF',
  danger: '#D93636',
  destructive: '#D93636',
  onDestructive: '#FFFFFF',
  carbs: '#A35F00',
  protein: '#0072B2',
  fat: '#B8508A',
};

const dark: typeof light = {
  background: '#000000',
  surface: '#1C1C1E',
  text: '#F5F5F7',
  textMuted: '#9A9AA2',
  border: '#2C2C2E',
  accent: '#F5F5F7',
  onAccent: '#000000',
  danger: '#FF6961',
  destructive: '#C62828',
  onDestructive: '#FFFFFF',
  carbs: '#F0A830',
  protein: '#56B4E9',
  fat: '#E58AB8',
};

export type Theme = typeof light;

export function useTheme(): Theme {
  return useColorScheme() === 'dark' ? dark : light;
}
