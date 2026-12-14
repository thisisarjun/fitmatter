import { askPermission, cancelAll, scheduleAt } from './notifications';
import { getLoggedDays } from './db';
import { loadReminder, refreshReminder, setReminderTime, switchReminderOff, switchReminderOn } from './reminder';

const stored: Record<string, string> = {};
jest.mock('expo-sqlite/kv-store', () => ({
  getItemSync: (key: string) => stored[key] ?? null,
  setItemSync: (key: string, value: string) => {
    stored[key] = value;
  },
}));
jest.mock('./notifications', () => ({ askPermission: jest.fn(), scheduleAt: jest.fn(), cancelAll: jest.fn() }));
jest.mock('./db', () => ({ getLoggedDays: jest.fn() }));

const mockAsk = askPermission as jest.Mock;
const mockLogged = getLoggedDays as jest.Mock;
const morning = new Date(2026, 0, 5, 9, 0);
const firstScheduled = () => (scheduleAt as jest.Mock).mock.calls[0][0][0] as Date;

beforeEach(() => {
  jest.clearAllMocks();
  delete stored.reminder;
  mockLogged.mockResolvedValue([]);
});

test('the reminder is off at 20:00 by default and nothing is scheduled or asked', () => {
  expect(loadReminder()).toEqual({ on: false, hour: 20, minute: 0 });
  expect(askPermission).not.toHaveBeenCalled();
  expect(scheduleAt).not.toHaveBeenCalled();
});

test('switching on with permission schedules one daily reminder and remembers it', async () => {
  mockAsk.mockResolvedValue(true);
  expect(await switchReminderOn()).toBe('on');
  expect(cancelAll).toHaveBeenCalledTimes(1);
  expect(scheduleAt).toHaveBeenCalledTimes(1);
  expect(scheduleAt).toHaveBeenCalledWith(expect.any(Array), 'Log what you ate today');
  expect(firstScheduled().getHours()).toBe(20);
  expect(loadReminder()).toEqual({ on: true, hour: 20, minute: 0 });
});

test('denied permission leaves it off and schedules nothing', async () => {
  mockAsk.mockResolvedValue(false);
  expect(await switchReminderOn()).toBe('denied');
  expect(scheduleAt).not.toHaveBeenCalled();
  expect(loadReminder().on).toBe(false);
});

test('changing the time while on moves the single reminder', async () => {
  mockAsk.mockResolvedValue(true);
  await switchReminderOn();
  jest.clearAllMocks();
  await setReminderTime(7, 30);
  expect(cancelAll).toHaveBeenCalledTimes(1);
  expect(scheduleAt).toHaveBeenCalledTimes(1);
  expect(firstScheduled()).toMatchObject({});
  expect([firstScheduled().getHours(), firstScheduled().getMinutes()]).toEqual([7, 30]);
  expect(loadReminder()).toEqual({ on: true, hour: 7, minute: 30 });
});

test('changing the time while off is remembered but schedules nothing', async () => {
  await setReminderTime(9, 15);
  expect(scheduleAt).not.toHaveBeenCalled();
  expect(loadReminder()).toEqual({ on: false, hour: 9, minute: 15 });
});

test('switching off cancels every pending reminder', async () => {
  mockAsk.mockResolvedValue(true);
  await switchReminderOn();
  jest.clearAllMocks();
  await switchReminderOff();
  expect(cancelAll).toHaveBeenCalledTimes(1);
  expect(scheduleAt).not.toHaveBeenCalled();
  expect(loadReminder().on).toBe(false);
});

test('a switched-on time survives a switch off and on', async () => {
  mockAsk.mockResolvedValue(true);
  await setReminderTime(6, 45);
  await switchReminderOn();
  await switchReminderOff();
  jest.clearAllMocks();
  await switchReminderOn();
  expect(firstScheduled().getHours()).toBe(6);
  expect(firstScheduled().getMinutes()).toBe(45);
});

test('a corrupt saved value falls back to the default', () => {
  stored.reminder = '{nope';
  expect(loadReminder()).toEqual({ on: false, hour: 20, minute: 0 });
});

test('refresh on a logged day schedules from tomorrow', async () => {
  mockAsk.mockResolvedValue(true);
  await switchReminderOn();
  jest.clearAllMocks();
  mockLogged.mockResolvedValue(['2026-01-05']);
  await refreshReminder(morning);
  expect(cancelAll).toHaveBeenCalledTimes(1);
  expect(firstScheduled()).toEqual(new Date(2026, 0, 6, 20, 0));
});

test('refresh on an unlogged day schedules today', async () => {
  mockAsk.mockResolvedValue(true);
  await switchReminderOn();
  jest.clearAllMocks();
  await refreshReminder(morning);
  expect(firstScheduled()).toEqual(new Date(2026, 0, 5, 20, 0));
});

test('refresh while off schedules nothing', async () => {
  await refreshReminder(morning);
  expect(cancelAll).not.toHaveBeenCalled();
  expect(scheduleAt).not.toHaveBeenCalled();
});
