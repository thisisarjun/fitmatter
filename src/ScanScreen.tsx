import { CameraView, useCameraPermissions } from 'expo-camera';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from './Button';
import { Food, getRecentFoods } from './db';
import { useTheme } from './theme';

type Props = {
  onScanned: (barcode: string) => void;
  onPickFood: (food: Food) => void;
  onType: () => void;
  onCancel: () => void;
};

function RecentFoods({ onPick }: { onPick: (food: Food) => void }) {
  const theme = useTheme();
  const [foods, setFoods] = useState<Food[] | null>(null);

  useEffect(() => {
    getRecentFoods().then(setFoods).catch(() => setFoods([]));
  }, []);

  if (!foods) return null;
  return (
    <View style={[styles.recent, { backgroundColor: theme.background }]}>
      <Text style={[styles.recentTitle, { color: theme.textMuted }]}>Recent</Text>
      {foods.length === 0 && <Text style={[styles.recentEmpty, { color: theme.textMuted }]}>Nothing logged yet.</Text>}
      <ScrollView style={styles.recentList}>
        {foods.map((food) => (
          <Pressable
            key={food.barcode}
            accessibilityRole="button"
            style={styles.recentRow}
            onPress={() => onPick(food)}
          >
            <Text style={[styles.recentName, { color: theme.text }]}>{food.name}</Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

export function ScanScreen({ onScanned, onPickFood, onType, onCancel }: Props) {
  const theme = useTheme();
  const [permission, requestPermission] = useCameraPermissions();
  const handled = useRef(false);

  if (!permission) return <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]} />;

  if (!permission.granted) {
    return (
      <SafeAreaView style={[styles.fill, { backgroundColor: theme.background }]}>
        <ScrollView contentContainerStyle={styles.container}>
          <Text style={[styles.message, { color: theme.text }]}>
            Camera access is needed to scan barcodes. You can also type a Food in.
          </Text>
          <View style={styles.actions}>
            {permission.canAskAgain && <Button title="Allow camera" onPress={requestPermission} />}
            <Button title="Type it in" variant="secondary" onPress={onType} />
            <Button title="Cancel" variant="secondary" onPress={onCancel} />
          </View>
          <RecentFoods onPick={onPickFood} />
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
        <RecentFoods onPick={onPickFood} />
        <View style={styles.actions}>
          <Button title="Type it in" onPress={onType} />
          <Button title="Cancel" variant="secondary" onPress={onCancel} />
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
  recent: { padding: 16, margin: 24, borderRadius: 20 },
  recentTitle: { fontSize: 13, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 4 },
  recentEmpty: { fontSize: 17 },
  recentList: { maxHeight: 220 },
  recentRow: { paddingVertical: 12 },
  recentName: { fontSize: 17 },
  overlay: { flex: 1, justifyContent: 'flex-end' },
});
