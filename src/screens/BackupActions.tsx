import { useEffect, useRef, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { Button } from '../components/Button';
import { pickBackup, shareBackup } from '../data/backupFile';
import { getBackupStatus, readBackup, restoreBackup, restoreCloud } from '../data/db';
import { downloadLog, lastResult, onSync, sync } from '../data/sync';
import { Backup, CloudLog, formatBackedUpAt } from '../logic/backup';
import { useTheme } from '../theme';

type Props = { onRestored: () => void };

const count = (entries: number) => (entries === 1 ? '1 Entry' : `${entries} Entries`);

export function BackupActions({ onRestored }: Props) {
  const theme = useTheme();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<{ waiting: number; backedUpAt: number | null } | null>(null);
  const [notSetUp, setNotSetUp] = useState(false);
  const inFlight = useRef(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    async function refresh() {
      try {
        const next = await getBackupStatus();
        if (!mounted.current) return;
        setStatus(next);
        setNotSetUp(lastResult() === 'not-set-up');
      } catch {}
    }
    refresh();
    const stop = onSync(refresh);
    return () => {
      mounted.current = false;
      stop();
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

  async function replaceWithCloud(log: CloudLog) {
    await restoreCloud(log);
    onRestored();
    Alert.alert('Restored', `${count(log.entries.length)} from your backup.`);
  }

  async function chooseCloud() {
    if ((await sync()) !== 'done') {
      setError('Could not reach the backup, nothing was changed');
      return;
    }
    const log = await downloadLog();
    if (log === 'not-set-up' || log === 'failed') {
      setError('Could not reach the backup, nothing was changed');
      return;
    }
    if (log.entries.length === 0) {
      setError('The backup is empty, nothing was changed');
      return;
    }
    await confirmReplace(log.entries.length, () => run(() => replaceWithCloud(log), 'Could not restore, nothing was changed'));
  }

  async function confirmReplace(incoming: number, onReplace: () => void) {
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
      <Text accessibilityRole="header" style={[styles.heading, { color: theme.textMuted }]}>Backup</Text>
      {status !== null && (
        <Text style={{ color: theme.text }}>
          {status.backedUpAt === null ? 'Not backed up yet' : `Last backed up: ${formatBackedUpAt(status.backedUpAt, new Date())}`}
        </Text>
      )}
      {status !== null && status.waiting > 0 && <Text style={{ color: theme.textMuted }}>{`Waiting: ${status.waiting === 1 ? '1 change' : `${status.waiting} changes`}`}</Text>}
      {notSetUp && <Text style={{ color: theme.danger }}>Backup is not set up correctly</Text>}
      <Button title="Restore from backup" variant="secondary" disabled={busy} onPress={() => run(chooseCloud, 'Could not reach the backup, nothing was changed')} />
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
