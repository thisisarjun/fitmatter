import { useColorScheme } from 'react-native';
import { useAppearance } from './data/appearance';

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
  verified: '#1B7A3A',
};

export type Theme = typeof light;

const dark: Theme = {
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
  verified: '#4CD37E',
};

const midnight: Theme = {
  background: '#0E1726',
  surface: '#18233A',
  text: '#EAF0FF',
  textMuted: '#93A1BD',
  border: '#223150',
  accent: '#EAF0FF',
  onAccent: '#0E1726',
  danger: '#FF6961',
  destructive: '#C62828',
  onDestructive: '#FFFFFF',
  carbs: '#F5B841',
  protein: '#5EC8FF',
  fat: '#FF8FB8',
  verified: '#4CD37E',
};

const matcha: Theme = {
  background: '#F3F0E6',
  surface: '#E6E1D0',
  text: '#1E2A1E',
  textMuted: '#5E6857',
  border: '#DDD7C3',
  accent: '#2F5D3A',
  onAccent: '#F3F0E6',
  danger: '#B3261E',
  destructive: '#B3261E',
  onDestructive: '#FFFFFF',
  carbs: '#9A5B00',
  protein: '#1F64A0',
  fat: '#A3417A',
  verified: '#1B7A3A',
};

const ember: Theme = {
  background: '#1A1311',
  surface: '#2A1F1C',
  text: '#FBEDE6',
  textMuted: '#BFA79D',
  border: '#3A2B26',
  accent: '#FF6B57',
  onAccent: '#1A1311',
  danger: '#FF8A80',
  destructive: '#C62828',
  onDestructive: '#FFFFFF',
  carbs: '#FFC15E',
  protein: '#7FD3E8',
  fat: '#F48FB1',
  verified: '#4CD37E',
};

const lavender: Theme = {
  background: '#F6F4FF',
  surface: '#E9E5FB',
  text: '#1D1A2E',
  textMuted: '#625C7A',
  border: '#DEDAF3',
  accent: '#5141C9',
  onAccent: '#FFFFFF',
  danger: '#B3261E',
  destructive: '#B3261E',
  onDestructive: '#FFFFFF',
  carbs: '#94560A',
  protein: '#0068A6',
  fat: '#A8457F',
  verified: '#1B7A3A',
};

export const THEMES = { light, dark, midnight, matcha, ember, lavender };

export function useTheme(): Theme {
  const scheme = useColorScheme();
  const choice = useAppearance();
  if (choice === 'system') return scheme === 'dark' ? dark : light;
  return THEMES[choice];
}
