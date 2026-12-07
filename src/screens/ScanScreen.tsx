import { CameraView, useCameraPermissions } from 'expo-camera';
import { useRef } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '../components/Button';
import { useTheme } from '../theme';

type Props = { onScanned: (barcode: string) => void; onCancel: () => void };

export function ScanScreen({ onScanned, onCancel }: Props) {
  const theme = useTheme();
  const [permission, requestPermission] = useCameraPermissions();
  const handled = useRef(false);

  if (!permission) return <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]} />;

  if (!permission.granted) {
    return (
      <SafeAreaView style={[styles.fill, { backgroundColor: theme.background }]}>
        <ScrollView contentContainerStyle={styles.container}>
          <Text style={[styles.message, { color: theme.text }]}>
            Camera access is needed to scan barcodes.
          </Text>
          <View style={styles.actions}>
            {permission.canAskAgain && <Button title="Allow camera" onPress={requestPermission} />}
            <Button title="Cancel" variant="secondary" onPress={onCancel} />
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <View style={styles.camera}>
      <CameraView
        style={StyleSheet.absoluteFill}
        barcodeScannerSettings={{ barcodeTypes: ['ean13', 'upc_a', 'ean8'] }}
        onBarcodeScanned={({ data }) => {
          if (handled.current) return;
          handled.current = true;
          onScanned(data);
        }}
      />
      <SafeAreaView style={styles.overlay}>
        <View style={styles.actions}>
          <Button title="Cancel" onPress={onCancel} />
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  container: { flexGrow: 1, padding: 24, justifyContent: 'center' },
  camera: { flex: 1 },
  message: { fontSize: 17, marginBottom: 24, textAlign: 'center' },
  actions: { gap: 12, paddingHorizontal: 24, paddingBottom: 8 },
  overlay: { flex: 1, justifyContent: 'flex-end' },
});
