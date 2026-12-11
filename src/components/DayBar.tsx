import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Modal, Platform, Pressable, StyleSheet, Text, View, useColorScheme } from 'react-native';
import { Button } from './Button';
import { addDays, dayDate, dayKey, dayLabel } from '../logic/days';
import { useTheme } from '../theme';

type Props = { day: string; today: string; onChange: (day: string) => void };

export function DayBar({ day, today, onChange }: Props) {
  const theme = useTheme();
  const scheme = useColorScheme();
  const [open, setOpen] = useState(false);
  const atToday = day >= today;

  const choose = () => {
    if (Platform.OS !== 'android') return setOpen(true);
    DateTimePickerAndroid.open({
      mode: 'date',
      value: dayDate(day),
      maximumDate: dayDate(today),
      onValueChange: (_, date) => onChange(dayKey(date)),
    });
  };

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
      <Pressable accessibilityRole="button" accessibilityLabel={`${dayLabel(day, today)}, choose a day`} style={styles.label} onPress={choose}>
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
      <Modal transparent animationType="fade" visible={open} onRequestClose={() => setOpen(false)}>
        <View style={styles.backdrop}>
          <View style={[styles.card, { backgroundColor: theme.background }]}>
            <DateTimePicker
              mode="date"
              display="inline"
              value={dayDate(day)}
              maximumDate={dayDate(today)}
              themeVariant={scheme === 'dark' ? 'dark' : 'light'}
              onValueChange={(_, date) => onChange(dayKey(date))}
            />
            <View style={styles.buttons}>
              <View style={styles.button}>
                <Button
                  title="Today"
                  variant="secondary"
                  onPress={() => {
                    onChange(today);
                    setOpen(false);
                  }}
                />
              </View>
              <View style={styles.button}>
                <Button title="Done" onPress={() => setOpen(false)} />
              </View>
            </View>
          </View>
        </View>
      </Modal>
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
  backdrop: { flex: 1, justifyContent: 'center', padding: 16, backgroundColor: 'rgba(0,0,0,0.4)' },
  card: { borderRadius: 20, padding: 16 },
  buttons: { flexDirection: 'row', gap: 12, marginTop: 8 },
  button: { flex: 1 },
});
