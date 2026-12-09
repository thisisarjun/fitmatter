import { useEffect, useRef, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { Button } from '../components/Button';
import { Field } from '../components/Field';
import { Account, authenticate, forgetAccount, getAccount } from '../data/account';
import { pickBackup, shareBackup } from '../data/backupFile';
import { getBackupStatus, readBackup, resetWaiting, restoreBackup, restoreCloud, wipe } from '../data/db';
import { downloadLog, lastResult, onSync, sync } from '../data/sync';
import { firstSignIn } from '../logic/account';
import { Backup, CloudLog, formatBackedUpAt } from '../logic/backup';
import { useTheme } from '../theme';

type Props = { onRestored: () => void };

const count = (entries: number) => (entries === 1 ? '1 Entry' : `${entries} Entries`);

const signInErrors = {
  wrong: 'Wrong email or password',
  'not-invited': 'This email is not invited yet',
  exists: 'This email already has an account, sign in instead',
  short: 'Use a password of at least 8 characters',
  'no-connection': 'No connection, try again',
  failed: 'Could not sign in, try again',
};

export function BackupActions({ onRestored }: Props) {
  const theme = useTheme();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<{ waiting: number; backedUpAt: number | null } | null>(null);
  const [notSetUp, setNotSetUp] = useState(false);
  const [account, setAccount] = useState<Account | null | undefined>(undefined);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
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
    getAccount().then((found) => mounted.current && setAccount(found), () => mounted.current && setAccount(null));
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

  async function enter(kind: 'signin' | 'signup') {
    if (!email.includes('@') || password === '') {
      setError('Enter your email and password');
      return;
    }
    // Changes queued while signed out are re-queued below if the phone's data goes to the account.
    await resetWaiting(false);
    const result = await authenticate(kind, email, password);
    if (typeof result === 'string') {
      setError(signInErrors[result]);
      return;
    }
    const log = await downloadLog();
    if (log === 'not-set-up' || log === 'failed') {
      await forgetAccount();
      setError('Could not reach your account, try again');
      return;
    }
    const phone = await readBackup();
    const signedIn = async () => {
      setPassword('');
      if (mounted.current) setAccount(result);
    };
    const upload = async () => {
      await resetWaiting(true);
      await signedIn();
      sync();
    };
    const useAccount = async () => {
      await restoreCloud(log);
      await signedIn();
      onRestored();
      Alert.alert('Signed in', `${count(log.entries.length)} restored from your account.`);
    };
    const choice = firstSignIn(phone, log);
    if (choice === 'upload') await upload();
    else if (choice === 'restore') await useAccount();
    else if (choice === 'nothing') await signedIn();
    else {
      Alert.alert(
        'Which food log?',
        `This phone has ${count(phone.entries.length)} and your account has ${count(log.entries.length)}.`,
        [
          { text: 'Cancel', style: 'cancel', onPress: () => forgetAccount() },
          { text: "Add this phone's to my account", onPress: () => run(upload, 'Could not sign in, try again') },
          { text: "Use my account's", style: 'destructive', onPress: () => run(useAccount, 'Could not restore, nothing was changed') },
        ],
      );
    }
  }

  function signOut() {
    const waiting = status?.waiting ?? 0;
    const lost = waiting === 1 ? '1 change has' : `${waiting} changes have`;
    Alert.alert(
      'Sign out?',
      waiting > 0
        ? `${lost} not reached your account yet and will be lost. This phone's food log is removed.`
        : "This phone's food log is removed. It stays in your account.",
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Sign out',
          style: 'destructive',
          onPress: () =>
            run(async () => {
              await forgetAccount();
              await wipe();
              setAccount(null);
              onRestored();
            }, 'Could not sign out, try again'),
        },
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
      {account === null && (
        <>
          <Text style={{ color: theme.text }}>Sign in to keep your food history in the cloud.</Text>
          <Field label="Email" value={email} keyboardType="email-address" onChangeText={setEmail} />
          <Field label="Password" value={password} keyboardType="default" secure onChangeText={setPassword} />
          <Button title="Sign in" disabled={busy} onPress={() => run(() => enter('signin'), 'Could not sign in, try again')} />
          <Button title="Create account" variant="secondary" disabled={busy} onPress={() => run(() => enter('signup'), 'Could not sign in, try again')} />
        </>
      )}
      {account && <Text style={{ color: theme.text }}>Signed in as {account.email}</Text>}
      {account && status !== null && (
        <Text style={{ color: theme.text }}>
          {status.backedUpAt === null ? 'Not backed up yet' : `Last backed up: ${formatBackedUpAt(status.backedUpAt, new Date())}`}
        </Text>
      )}
      {account && status !== null && status.waiting > 0 && <Text style={{ color: theme.textMuted }}>{`Waiting: ${status.waiting === 1 ? '1 change' : `${status.waiting} changes`}`}</Text>}
      {account && notSetUp && <Text style={{ color: theme.danger }}>Your session ended. Back up to a file, then sign out and in again.</Text>}
      {account && <Button title="Restore from my account" variant="secondary" disabled={busy} onPress={() => run(chooseCloud, 'Could not reach the backup, nothing was changed')} />}
      <Button title="Back up" variant="secondary" disabled={busy} onPress={() => run(async () => shareBackup(await readBackup()), 'Could not back up, try again')} />
      <Button title="Restore" variant="secondary" disabled={busy} onPress={() => run(chooseBackup, 'Could not open the backup, try again')} />
      {account && <Button title="Sign out" variant="secondary" disabled={busy} onPress={signOut} />}
      {error && <Text style={[styles.error, { color: theme.danger }]}>{error}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: 32, gap: 12 },
  heading: { fontSize: 13, fontWeight: '600', letterSpacing: 0.8 },
  error: { fontSize: 15 },
});
