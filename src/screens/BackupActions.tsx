import { useEffect, useRef, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { Button } from '../components/Button';
import { pickBackup, shareBackup } from '../data/backupFile';
import { readBackup, restoreBackup } from '../data/db';
import { sync } from '../data/sync';
import { Backup } from '../logic/backup';
import { useTheme } from '../theme';

type Props = { onRestored: () => void };

export const count = (entries: number) => (entries === 1 ? '1 Entry' : `${entries} Entries`);

export async function confirmReplace(incoming: number, onReplace: () => void) {
  const current = await readBackup();
  Alert.alert(
    'Replace everything?',
    `The ${count(current.entries.length)} and Daily goal in this app will be replaced by the backup's ${count(incoming)} and Daily goal.`,
    [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Replace', style: 'destructive', onPress: onReplace },
    ],
  );
}

export function BackupActions({ onRestored }: Props) {
  const theme = useTheme();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inFlight = useRef(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  async function run(action: () => Promise<void>, failure: string) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch {
      if (mounted.current) setError(failure);
    }
    inFlight.current = false;
    if (mounted.current) setBusy(false);
  }

  async function replaceWith(backup: Backup) {
    await restoreBackup(backup);
    onRestored();
    sync();
    Alert.alert('Restored', `${count(backup.entries.length)} from your backup.`);
  }

  async function chooseBackup() {
    const backup = await pickBackup();
    if (backup === 'canceled') return;
    if (backup === 'invalid') {
      setError('That file is not a Fitmatter backup');
      return;
    }
    await confirmReplace(backup.entries.length, () => run(() => replaceWith(backup), 'Could not restore, nothing was changed'));
  }

  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={[styles.heading, { color: theme.textMuted }]}>Backup file</Text>
      <View style={styles.row}>
        <View style={styles.half}>
          <Button title="Back up" variant="secondary" disabled={busy} onPress={() => run(async () => shareBackup(await readBackup()), 'Could not back up, try again')} />
        </View>
        <View style={styles.half}>
          <Button title="Restore" variant="secondary" disabled={busy} onPress={() => run(chooseBackup, 'Could not open the backup, try again')} />
        </View>
      </View>
      {error && <Text style={[styles.error, { color: theme.danger }]}>{error}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: 32, gap: 12 },
  heading: { fontSize: 13, fontWeight: '600' },
  row: { flexDirection: 'row', gap: 12 },
  half: { flex: 1 },
  error: { fontSize: 15 },
});
