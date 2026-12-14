import Storage from 'expo-sqlite/kv-store';
import { reminderTimes } from '../logic/reminderTimes';
import { dayKey } from '../logic/days';
import { getLoggedDays } from './db';
import { askPermission, cancelAll, scheduleAt } from './notifications';

export type Reminder = { on: boolean; hour: number; minute: number };

const KEY = 'reminder';
const TEXT = 'Log what you ate today';
const DEFAULT: Reminder = { on: false, hour: 20, minute: 0 };

export function loadReminder(): Reminder {
  try {
    return { ...DEFAULT, ...JSON.parse(Storage.getItemSync(KEY) ?? '{}') };
  } catch {
    return DEFAULT;
  }
}

function save(reminder: Reminder) {
  Storage.setItemSync(KEY, JSON.stringify(reminder));
}

const DAYS_AHEAD = 14;

async function schedule({ hour, minute }: Reminder, now = new Date()) {
  const loggedToday = (await getLoggedDays()).includes(dayKey(now));
  await cancelAll();
  await scheduleAt(reminderTimes({ now, hour, minute, loggedToday, count: DAYS_AHEAD }), TEXT);
}

export async function refreshReminder(now = new Date()) {
  const reminder = loadReminder();
  if (reminder.on) await schedule(reminder, now);
}

export async function switchReminderOn() {
  if (!(await askPermission())) return 'denied';
  const reminder = { ...loadReminder(), on: true };
  await schedule(reminder);
  save(reminder);
  return 'on';
}

export async function switchReminderOff() {
  await cancelAll();
  save({ ...loadReminder(), on: false });
}

export async function setReminderTime(hour: number, minute: number) {
  const reminder = { ...loadReminder(), hour, minute };
  if (reminder.on) await schedule(reminder);
  save(reminder);
}
