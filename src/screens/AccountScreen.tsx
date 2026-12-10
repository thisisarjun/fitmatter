import { useEffect, useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '../components/Button';
import { Field } from '../components/Field';
import { Account, authenticate, forgetAccount, getAccount } from '../data/account';
import { AppearanceChoice, chooseAppearance, savedAppearance } from '../data/appearance';
import { getBackupStatus, readBackup, resetWaiting, restoreCloud, wipe } from '../data/db';
import { downloadLog, lastResult, onSync, sync } from '../data/sync';
import { firstSignIn } from '../logic/account';
import { CloudLog, formatBackedUpAt } from '../logic/backup';
import { useTheme } from '../theme';
import { confirmReplace, count } from './BackupActions';

type Props = { onDone: () => void };

const APPEARANCES: { choice: AppearanceChoice; label: string }[] = [
  { choice: 'system', label: 'System' },
  { choice: 'light', label: 'Light' },
  { choice: 'dark', label: 'Dark' },
];

const signInErrors = {
  wrong: 'Wrong email or password',
  'not-invited': 'This email is not invited yet',
  exists: 'This email already has an account, sign in instead',
  short: 'Use a password of at least 8 characters',
  'no-connection': 'No connection, try again',
  failed: 'Could not sign in, try again',
};

export function AccountScreen({ onDone }: Props) {
  const theme = useTheme();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<{ waiting: number; backedUpAt: number | null } | null>(null);
  const [notSetUp, setNotSetUp] = useState(false);
  const [account, setAccount] = useState<Account | null | undefined>(undefined);
  const [kind, setKind] = useState<'signin' | 'signup'>('signin');
  const [appearance, setAppearance] = useState(savedAppearance);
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

  async function replaceWithCloud(log: CloudLog) {
    await restoreCloud(log);
    Alert.alert('Restored', `${count(log.entries.length)} from your account.`);
    onDone();
  }

  async function chooseCloud() {
    if ((await sync()) !== 'done') {
      setError('Could not reach your account, nothing was changed');
      return;
    }
    const log = await downloadLog();
    if (log === 'not-set-up' || log === 'failed') {
      setError('Could not reach your account, nothing was changed');
      return;
    }
    if (log.entries.length === 0) {
      setError('Your account is empty, nothing was changed');
      return;
    }
    await confirmReplace(log.entries.length, () => run(() => replaceWithCloud(log), 'Could not restore, nothing was changed'));
  }

  async function enter() {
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
    const upload = async () => {
      await resetWaiting(true);
      sync();
      onDone();
    };
    const useAccount = async () => {
      await restoreCloud(log);
      Alert.alert('Signed in', `${count(log.entries.length)} restored from your account.`);
      onDone();
    };
    const choice = firstSignIn(phone, log);
    if (choice === 'upload') await upload();
    else if (choice === 'restore') await useAccount();
    else if (choice === 'nothing') onDone();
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
              onDone();
            }, 'Could not sign out, try again'),
        },
      ],
    );
  }

  let title = kind === 'signin' ? 'Sign in' : 'Create account';
  if (account) title = 'Account';

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
        <Pressable accessibilityRole="button" style={styles.back} onPress={onDone}>
          <Text style={[styles.backText, { color: theme.text }]}>‹ Today</Text>
        </Pressable>
        <Text accessibilityRole="header" style={[styles.title, { color: theme.text }]}>{account !== undefined ? title : ''}</Text>
        {account === null && (
          <>
            <Text style={[styles.hint, { color: theme.textMuted }]}>Keep your food history in the cloud and on a new phone.</Text>
            <Field label="Email" value={email} keyboardType="email-address" onChangeText={setEmail} />
            <Field label="Password" value={password} keyboardType="default" secure onChangeText={setPassword} />
            {error && <Text style={[styles.error, { color: theme.danger }]}>{error}</Text>}
            <Button title={title} disabled={busy} onPress={() => run(enter, 'Could not sign in, try again')} />
            <Pressable
              accessibilityRole="button"
              style={styles.link}
              onPress={() => {
                setKind(kind === 'signin' ? 'signup' : 'signin');
                setError(null);
              }}
            >
              <Text style={[styles.linkText, { color: theme.text }]}>{kind === 'signin' ? 'New here? Create account' : 'Have an account? Sign in'}</Text>
            </Pressable>
            <Text style={[styles.hint, { color: theme.textMuted }]}>Estimate works without an account.</Text>
          </>
        )}
        {account && (
          <>
            <Text style={{ color: theme.text }}>Signed in as {account.email}</Text>
            {status !== null && (
              <Text style={{ color: theme.text }}>
                {status.backedUpAt === null ? 'Not backed up yet' : `Last backed up: ${formatBackedUpAt(status.backedUpAt, new Date())}`}
              </Text>
            )}
            {status !== null && status.waiting > 0 && <Text style={{ color: theme.textMuted }}>{`Waiting: ${status.waiting === 1 ? '1 change' : `${status.waiting} changes`}`}</Text>}
            {notSetUp && <Text style={{ color: theme.danger }}>Your session ended. Back up to a file on Week, then sign out and in again.</Text>}
            {error && <Text style={[styles.error, { color: theme.danger }]}>{error}</Text>}
            <Button title="Restore from my account" variant="secondary" disabled={busy} onPress={() => run(chooseCloud, 'Could not reach your account, nothing was changed')} />
            <Button title="Sign out" variant="secondary" disabled={busy} onPress={signOut} />
            <Text style={[styles.hint, { color: theme.textMuted }]}>Signing out removes this phone's food log. It stays in your account.</Text>
          </>
        )}
        {account !== undefined && (
          <>
            <Text accessibilityRole="header" style={[styles.heading, { color: theme.textMuted }]}>Appearance</Text>
            <View accessibilityRole="radiogroup" style={[styles.segments, { backgroundColor: theme.surface }]}>
              {APPEARANCES.map(({ choice, label }) => {
                const on = appearance === choice;
                return (
                  <Pressable
                    key={choice}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: on }}
                    style={[styles.segment, on && { backgroundColor: theme.accent }]}
                    onPress={() => {
                      setAppearance(choice);
                      chooseAppearance(choice);
                    }}
                  >
                    <Text style={[styles.segmentText, { color: on ? theme.onAccent : theme.text }]}>{label}</Text>
                  </Pressable>
                );
              })}
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 24, paddingTop: 8, gap: 12 },
  back: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  backText: { fontSize: 17, fontWeight: '500' },
  title: { fontSize: 34, fontWeight: '700' },
  hint: { fontSize: 15 },
  link: { minHeight: 44, justifyContent: 'center', alignSelf: 'center' },
  linkText: { fontSize: 17, fontWeight: '600', textDecorationLine: 'underline' },
  error: { fontSize: 15 },
  heading: { fontSize: 13, fontWeight: '600', marginTop: 20 },
  segments: { flexDirection: 'row', borderRadius: 22, padding: 4 },
  segment: { flex: 1, minHeight: 40, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  segmentText: { fontSize: 15, fontWeight: '600' },
});
