import { StyleSheet, Text, TextInput, TextInputProps, View } from 'react-native';
import { useTheme } from '../theme';

type Props = {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  keyboardType: TextInputProps['keyboardType'];
};

export function Field({ label, value, onChangeText, keyboardType }: Props) {
  const theme = useTheme();
  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: theme.textMuted }]}>{label}</Text>
      <TextInput
        style={[styles.input, { backgroundColor: theme.surface, color: theme.text }]}
        accessibilityLabel={label}
        value={value}
        keyboardType={keyboardType}
        onChangeText={onChangeText}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 6 },
  label: { fontSize: 15 },
  input: { borderRadius: 14, paddingHorizontal: 16, paddingVertical: 14, fontSize: 17 },
});
