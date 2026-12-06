import { CameraView, useCameraPermissions } from 'expo-camera';
import { useEffect, useRef, useState } from 'react';
import { Button, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Food, getRecentFoods } from './db';

type Props = {
  onScanned: (barcode: string) => void;
  onPickFood: (food: Food) => void;
  onType: () => void;
  onCancel: () => void;
};

function RecentFoods({ onPick }: { onPick: (food: Food) => void }) {
  const [foods, setFoods] = useState<Food[] | null>(null);

  useEffect(() => {
    getRecentFoods().then(setFoods).catch(() => setFoods([]));
  }, []);

  if (!foods) return null;
  return (
    <View style={styles.recent}>
      <Text style={styles.recentTitle}>Recent</Text>
      {foods.length === 0 && <Text style={styles.recentEmpty}>Nothing logged yet.</Text>}
      <ScrollView style={styles.recentList}>
        {foods.map((food) => (
          <TouchableOpacity key={food.barcode} style={styles.recentRow} onPress={() => onPick(food)}>
            <Text style={styles.recentName}>{food.name}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
}

export function ScanScreen({ onScanned, onPickFood, onType, onCancel }: Props) {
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
        <RecentFoods onPick={onPickFood} />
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
        <RecentFoods onPick={onPickFood} />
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
  recent: { backgroundColor: '#fff', padding: 12, margin: 12, borderRadius: 8 },
  recentTitle: { fontSize: 16, fontWeight: '600', marginBottom: 4 },
  recentEmpty: { color: '#666' },
  recentList: { maxHeight: 220 },
  recentRow: { paddingVertical: 10 },
  recentName: { fontSize: 16 },
  overlay: { flex: 1, justifyContent: 'flex-end' },
});
