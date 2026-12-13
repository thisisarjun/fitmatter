import { askPermission, cancelAll, scheduleDaily } from './notifications';
import { loadReminder, setReminderTime, switchReminderOff, switchReminderOn } from './reminder';

const stored: Record<string, string> = {};
jest.mock('expo-sqlite/kv-store', () => ({
  getItemSync: (key: string) => stored[key] ?? null,
  setItemSync: (key: string, value: string) => {
    stored[key] = value;
  },
}));
jest.mock('./notifications', () => ({ askPermission: jest.fn(), scheduleDaily: jest.fn(), cancelAll: jest.fn() }));

const mockAsk = askPermission as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
  delete stored.reminder;
});

test('the reminder is off at 20:00 by default and nothing is scheduled or asked', () => {
  expect(loadReminder()).toEqual({ on: false, hour: 20, minute: 0 });
  expect(askPermission).not.toHaveBeenCalled();
  expect(scheduleDaily).not.toHaveBeenCalled();
});

test('switching on with permission schedules one daily reminder and remembers it', async () => {
  mockAsk.mockResolvedValue(true);
  expect(await switchReminderOn()).toBe('on');
  expect(cancelAll).toHaveBeenCalledTimes(1);
  expect(scheduleDaily).toHaveBeenCalledTimes(1);
  expect(scheduleDaily).toHaveBeenCalledWith(20, 0, 'Log what you ate today');
  expect(loadReminder()).toEqual({ on: true, hour: 20, minute: 0 });
});

test('denied permission leaves it off and schedules nothing', async () => {
  mockAsk.mockResolvedValue(false);
  expect(await switchReminderOn()).toBe('denied');
  expect(scheduleDaily).not.toHaveBeenCalled();
  expect(loadReminder().on).toBe(false);
});

test('changing the time while on moves the single reminder', async () => {
  mockAsk.mockResolvedValue(true);
  await switchReminderOn();
  jest.clearAllMocks();
  await setReminderTime(7, 30);
  expect(cancelAll).toHaveBeenCalledTimes(1);
  expect(scheduleDaily).toHaveBeenCalledTimes(1);
  expect(scheduleDaily).toHaveBeenCalledWith(7, 30, 'Log what you ate today');
  expect(loadReminder()).toEqual({ on: true, hour: 7, minute: 30 });
});

test('changing the time while off is remembered but schedules nothing', async () => {
  await setReminderTime(9, 15);
  expect(scheduleDaily).not.toHaveBeenCalled();
  expect(loadReminder()).toEqual({ on: false, hour: 9, minute: 15 });
});

test('switching off cancels every pending reminder', async () => {
  mockAsk.mockResolvedValue(true);
  await switchReminderOn();
  jest.clearAllMocks();
  await switchReminderOff();
  expect(cancelAll).toHaveBeenCalledTimes(1);
  expect(scheduleDaily).not.toHaveBeenCalled();
  expect(loadReminder().on).toBe(false);
});

test('a switched-on time survives a switch off and on', async () => {
  mockAsk.mockResolvedValue(true);
  await setReminderTime(6, 45);
  await switchReminderOn();
  await switchReminderOff();
  jest.clearAllMocks();
  await switchReminderOn();
  expect(scheduleDaily).toHaveBeenCalledWith(6, 45, 'Log what you ate today');
});

test('a corrupt saved value falls back to the default', () => {
  stored.reminder = '{nope';
  expect(loadReminder()).toEqual({ on: false, hour: 20, minute: 0 });
});
