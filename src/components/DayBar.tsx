import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { DayPicker } from './DayPicker';
import { addDays, dayLabel } from '../logic/days';
import { useTheme } from '../theme';

type Props = { day: string; today: string; onChange: (day: string) => void };

export function DayBar({ day, today, onChange }: Props) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const atToday = day >= today;

  return (
    <View style={styles.bar}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Previous day"
        style={styles.arrow}
        onPress={() => onChange(addDays(day, -1))}
      >
        <Text style={[styles.arrowText, { color: theme.text }]}>‹</Text>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={`${dayLabel(day, today)}, choose a day`} style={styles.label} onPress={() => setOpen(true)}>
        <Text style={[styles.title, { color: theme.text }]} numberOfLines={1}>
          {dayLabel(day, today)}
        </Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Next day"
        accessibilityState={{ disabled: atToday }}
        disabled={atToday}
        style={[styles.arrow, atToday && styles.dimmed]}
        onPress={() => onChange(addDays(day, 1))}
      >
        <Text style={[styles.arrowText, { color: theme.text }]}>›</Text>
      </Pressable>
      <DayPicker day={day} today={today} open={open} onPick={onChange} onClose={() => setOpen(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 1 },
  arrow: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  arrowText: { fontSize: 34, fontWeight: '600' },
  label: { minHeight: 44, justifyContent: 'center', flexShrink: 1 },
  title: { fontSize: 34, fontWeight: '700' },
  dimmed: { opacity: 0.3 },
});
