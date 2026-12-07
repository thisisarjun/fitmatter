import { useRef, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { Button } from '../components/Button';
import { pickBackup, shareBackup } from '../data/backupFile';
import { readBackup, restoreBackup } from '../data/db';
import { Backup } from '../logic/backup';
import { useTheme } from '../theme';

type Props = { onRestored: () => void };

const count = (entries: number) => (entries === 1 ? '1 Entry' : `${entries} Entries`);

export function BackupActions({ onRestored }: Props) {
  const theme = useTheme();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inFlight = useRef(false);

  async function run(action: () => Promise<void>, failure: string) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch {
      setError(failure);
    }
    inFlight.current = false;
    setBusy(false);
  }

  async function replaceWith(backup: Backup) {
    await restoreBackup(backup);
    onRestored();
    Alert.alert('Restored', `${count(backup.entries.length)} from your backup.`);
  }

  async function chooseBackup() {
    const backup = await pickBackup();
    if (backup === 'canceled') return;
    if (backup === 'invalid') {
      setError('That file is not a Fitmatter backup');
      return;
    }
    const current = await readBackup();
    Alert.alert(
      'Replace everything?',
      `The ${count(current.entries.length)} and Daily goal in this app will be replaced by the backup's ${count(backup.entries.length)} and Daily goal.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Replace', style: 'destructive', onPress: () => run(() => replaceWith(backup), 'Could not restore, nothing was changed') },
      ],
    );
  }

  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={[styles.heading, { color: theme.textMuted }]}>Backup</Text>
      <Button title="Back up" variant="secondary" disabled={busy} onPress={() => run(async () => shareBackup(await readBackup()), 'Could not back up, try again')} />
      <Button title="Restore" variant="secondary" disabled={busy} onPress={() => run(chooseBackup, 'Could not open the backup, try again')} />
      {error && <Text style={[styles.error, { color: theme.danger }]}>{error}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: 32, gap: 12 },
  heading: { fontSize: 13, fontWeight: '600', letterSpacing: 0.8 },
  error: { fontSize: 15 },
});
