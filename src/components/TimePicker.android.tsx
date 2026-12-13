import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Button } from './Button';
import type { TimePickerProps } from './TimePicker';

export function TimePicker({ hour, minute, onPick }: TimePickerProps) {
  const value = new Date();
  value.setHours(hour, minute, 0, 0);

  return (
    <Button
      title={value.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
      variant="secondary"
      onPress={() =>
        DateTimePickerAndroid.open({
          mode: 'time',
          value,
          onValueChange: (_, date) => onPick(date.getHours(), date.getMinutes()),
        })
      }
    />
  );
}
