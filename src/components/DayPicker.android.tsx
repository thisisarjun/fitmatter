import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useEffect } from 'react';
import { dayDate, dayKey } from '../logic/days';
import type { DayPickerProps } from './DayPicker';

export function DayPicker({ day, today, open, onPick, onClose }: DayPickerProps) {
  useEffect(() => {
    if (!open) return;
    DateTimePickerAndroid.open({
      mode: 'date',
      value: dayDate(day),
      maximumDate: dayDate(today),
      onValueChange: (_, date) => {
        onPick(dayKey(date));
        onClose();
      },
      onDismiss: onClose,
    });
  }, [open]);

  return null;
}
