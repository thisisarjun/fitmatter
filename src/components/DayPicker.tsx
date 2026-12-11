import DateTimePicker from '@react-native-community/datetimepicker';
import { Modal, StyleSheet, View, useColorScheme } from 'react-native';
import { Button } from './Button';
import { dayDate, dayKey } from '../logic/days';
import { useTheme } from '../theme';

export type DayPickerProps = {
  day: string;
  today: string;
  open: boolean;
  onPick: (day: string) => void;
  onClose: () => void;
};

export function DayPicker({ day, today, open, onPick, onClose }: DayPickerProps) {
  const theme = useTheme();
  const scheme = useColorScheme();

  return (
    <Modal transparent animationType="fade" visible={open} onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={[styles.card, { backgroundColor: theme.background }]}>
          <DateTimePicker
            mode="date"
            display="inline"
            value={dayDate(day)}
            maximumDate={dayDate(today)}
            themeVariant={scheme === 'dark' ? 'dark' : 'light'}
            onValueChange={(_, date) => onPick(dayKey(date))}
          />
          <View style={styles.buttons}>
            <View style={styles.button}>
              <Button
                title="Today"
                variant="secondary"
                onPress={() => {
                  onPick(today);
                  onClose();
                }}
              />
            </View>
            <View style={styles.button}>
              <Button title="Done" onPress={onClose} />
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'center', padding: 16, backgroundColor: 'rgba(0,0,0,0.4)' },
  card: { borderRadius: 20, padding: 16 },
  buttons: { flexDirection: 'row', gap: 12, marginTop: 8 },
  button: { flex: 1 },
});
