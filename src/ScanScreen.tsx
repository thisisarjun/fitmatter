import { CameraView, useCameraPermissions } from 'expo-camera';
import { useRef } from 'react';
import { Button, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type Props = { onScanned: (barcode: string) => void; onType: () => void; onCancel: () => void };

export function ScanScreen({ onScanned, onType, onCancel }: Props) {
  const [permission, requestPermission] = useCameraPermissions();
  const handled = useRef(false);

  if (!permission) return <SafeAreaView style={styles.container} />;

  if (!permission.granted) {
    return (
      <SafeAreaView style={styles.container}>
        <Text style={styles.message}>Camera access is needed to scan barcodes. You can also type a Food in.</Text>
        {permission.canAskAgain && <Button title="Allow camera" onPress={requestPermission} />}
        <Button title="Type it in" onPress={onType} />
        <Button title="Cancel" color="#888" onPress={onCancel} />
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
        <Button title="Type it in" color="#fff" onPress={onType} />
        <Button title="Cancel" color="#fff" onPress={onCancel} />
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, justifyContent: 'center' },
  camera: { flex: 1 },
  message: { fontSize: 16, marginBottom: 16, textAlign: 'center' },
  overlay: { flex: 1, justifyContent: 'flex-end' },
});
