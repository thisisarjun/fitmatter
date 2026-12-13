import { useEffect, useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '../components/Button';
import { Field } from '../components/Field';
import { TimePicker } from '../components/TimePicker';
import { Account, authenticate, forgetAccount, getAccount } from '../data/account';
import { APPEARANCES, chooseAppearance, useAppearance } from '../data/appearance';
import { getBackupStatus, mergeCloud } from '../data/db';
import { loadReminder, setReminderTime, switchReminderOff, switchReminderOn } from '../data/reminder';
import { forceSignOut, signOut } from '../data/signOut';
import { downloadLog, lastResult, onSync, sync } from '../data/sync';
import { formatBackedUpAt } from '../logic/backup';
import { useTheme } from '../theme';

type Props = { onDone: () => void };

const signInErrors = {
  wrong: 'Wrong email or password',
  'not-invited': 'This email is not invited yet',
  exists: 'This email already has an account, sign in instead',
  short: 'Use a password of at least 8 characters',
  'no-connection': 'No connection, try again',
  failed: 'Could not sign in, try again',
};

export function ProfileScreen({ onDone }: Props) {
  const theme = useTheme();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<{ waiting: number; backedUpAt: number | null } | null>(null);
  const [notSetUp, setNotSetUp] = useState(false);
  const [account, setAccount] = useState<Account | null | undefined>(undefined);
  const [kind, setKind] = useState<'signin' | 'signup'>('signin');
  const appearance = useAppearance();
  const [reminder, setReminder] = useState(loadReminder);
  const [reminderDenied, setReminderDenied] = useState(false);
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

  async function enter() {
    const who = account?.email ?? email;
    if (!who.includes('@') || password === '') {
      setError('Enter your email and password');
      return;
    }
    const result = await authenticate(account ? 'signin' : kind, who, password);
    if (typeof result === 'string') {
      setError(signInErrors[result]);
      return;
    }
    const log = await downloadLog();
    if (log === 'not-set-up' || log === 'failed') {
      if (!account) await forgetAccount();
      setError('Could not reach your account, try again');
      return;
    }
    await mergeCloud(log);
    sync();
    onDone();
  }

  async function trySignOut() {
    if ((await signOut()) === 'signed-out') {
      onDone();
      return;
    }
    const { waiting } = await getBackupStatus();
    const lost = waiting === 1 ? '1 change has' : `${waiting} changes have`;
    Alert.alert('Not saved to your account yet', `${lost} not reached your account. Signing out anyway removes ${waiting === 1 ? 'it' : 'them'} from this phone for good.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Try again', onPress: () => run(trySignOut, 'Could not sign out, try again') },
      { text: 'Sign out anyway', style: 'destructive', onPress: () => run(async () => { await forceSignOut(); onDone(); }, 'Could not sign out, try again') },
    ]);
  }

  async function toggleReminder(on: boolean) {
    setReminderDenied(false);
    try {
      if (!on) await switchReminderOff();
      else if ((await switchReminderOn()) === 'denied') setReminderDenied(true);
    } catch {
      setReminderDenied(true);
    }
    if (mounted.current) setReminder(loadReminder());
  }

  async function pickReminderTime(hour: number, minute: number) {
    try {
      await setReminderTime(hour, minute);
    } catch {}
    if (mounted.current) setReminder(loadReminder());
  }

  const action = kind === 'signin' ? 'Sign in' : 'Create account';

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
        <Pressable accessibilityRole="button" style={styles.back} onPress={onDone}>
          <Text style={[styles.backText, { color: theme.text }]}>‹ Today</Text>
        </Pressable>
        <Text accessibilityRole="header" style={[styles.title, { color: theme.text }]}>{account !== undefined ? 'Profile' : ''}</Text>
        {account === null && (
          <>
            <Text style={[styles.warning, { color: theme.carbs }]}>Your food log and weights are only on this phone. If you lose the phone or delete the app, it is gone. Sign in to keep a copy in your account.</Text>
            <Field label="Email" value={email} keyboardType="email-address" onChangeText={setEmail} />
            <Field label="Password" value={password} keyboardType="default" secure onChangeText={setPassword} />
            {error && <Text style={[styles.error, { color: theme.danger }]}>{error}</Text>}
            <Button title={action} disabled={busy} onPress={() => run(enter, 'Could not sign in, try again')} />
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
            {notSetUp ? (
              <>
                <Text style={[styles.warning, { color: theme.carbs }]}>Your session ended. Enter your password to sign in again. Your food log stays on this phone and is kept.</Text>
                <Field label="Password" value={password} keyboardType="default" secure onChangeText={setPassword} />
                {error && <Text style={[styles.error, { color: theme.danger }]}>{error}</Text>}
                <Button title="Sign in" disabled={busy} onPress={() => run(enter, 'Could not sign in, try again')} />
              </>
            ) : (
              <>
                {status !== null && (
                  <Text style={{ color: theme.text }}>
                    {status.backedUpAt === null ? 'Not synced yet' : `Last synced: ${formatBackedUpAt(status.backedUpAt, new Date())}`}
                  </Text>
                )}
                {status !== null && status.waiting > 0 && <Text style={{ color: theme.textMuted }}>{`Waiting: ${status.waiting === 1 ? '1 change' : `${status.waiting} changes`}`}</Text>}
                {error && <Text style={[styles.error, { color: theme.danger }]}>{error}</Text>}
              </>
            )}
          </>
        )}
        {account !== undefined && (
          <>
            <Text accessibilityRole="header" style={[styles.heading, { color: theme.textMuted }]}>Appearance</Text>
            <View accessibilityRole="radiogroup" style={styles.segments}>
              {APPEARANCES.map(({ choice, label }) => {
                const on = appearance === choice;
                return (
                  <Pressable
                    key={choice}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: on }}
                    style={[styles.segment, { backgroundColor: on ? theme.accent : theme.surface }]}
                    onPress={() => chooseAppearance(choice)}
                  >
                    <Text style={[styles.segmentText, { color: on ? theme.onAccent : theme.text }]}>{label}</Text>
                  </Pressable>
                );
              })}
            </View>
            <Text accessibilityRole="header" style={[styles.heading, { color: theme.textMuted }]}>Reminder</Text>
            <View style={styles.row}>
              <Text style={[styles.rowLabel, { color: theme.text }]}>Daily reminder</Text>
              <Switch accessibilityLabel="Daily reminder" value={reminder.on} onValueChange={toggleReminder} />
            </View>
            {reminder.on && (
              <View style={styles.row}>
                <Text style={[styles.rowLabel, { color: theme.text }]}>Remind me at</Text>
                <TimePicker hour={reminder.hour} minute={reminder.minute} onPick={pickReminderTime} />
              </View>
            )}
            {reminderDenied && (
              <Text style={[styles.hint, { color: theme.carbs }]}>Fitmatter is not allowed to send notifications. Allow them in your phone's Settings, then switch this on again.</Text>
            )}
            {account && (
              <>
                <Button title="Sign out" variant="secondary" disabled={busy} onPress={() => run(trySignOut, 'Could not sign out, try again')} />
                <Text style={[styles.hint, { color: theme.textMuted }]}>Your food log is synced to your account first, then removed from this phone.</Text>
              </>
            )}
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
  warning: { fontSize: 15, fontWeight: '600' },
  link: { minHeight: 44, justifyContent: 'center', alignSelf: 'center' },
  linkText: { fontSize: 17, fontWeight: '600', textDecorationLine: 'underline' },
  error: { fontSize: 15 },
  heading: { fontSize: 13, fontWeight: '600', marginTop: 20 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 },
  rowLabel: { fontSize: 17 },
  segments: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  segment: { minHeight: 44, borderRadius: 22, paddingHorizontal: 18, justifyContent: 'center' },
  segmentText: { fontSize: 15, fontWeight: '600' },
});
