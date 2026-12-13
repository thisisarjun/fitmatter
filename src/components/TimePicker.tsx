import DateTimePicker from '@react-native-community/datetimepicker';
import { useColorScheme } from 'react-native';

export type TimePickerProps = {
  hour: number;
  minute: number;
  onPick: (hour: number, minute: number) => void;
};

export function TimePicker({ hour, minute, onPick }: TimePickerProps) {
  const scheme = useColorScheme();
  const value = new Date();
  value.setHours(hour, minute, 0, 0);

  return (
    <DateTimePicker
      mode="time"
      display="compact"
      value={value}
      themeVariant={scheme === 'dark' ? 'dark' : 'light'}
      onValueChange={(_, date) => onPick(date.getHours(), date.getMinutes())}
    />
  );
}
