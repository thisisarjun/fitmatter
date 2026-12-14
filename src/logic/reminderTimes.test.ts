import { reminderTimes } from './reminderTimes';

const at = (day: number, hour: number, minute: number, month = 0) => new Date(2026, month, day, hour, minute);

test('before the time on an unlogged day the first reminder is today', () => {
  const times = reminderTimes({ now: at(5, 9, 0), hour: 20, minute: 0, loggedToday: false, count: 3 });
  expect(times).toEqual([at(5, 20, 0), at(6, 20, 0), at(7, 20, 0)]);
});

test('a logged day starts tomorrow', () => {
  const times = reminderTimes({ now: at(5, 9, 0), hour: 20, minute: 0, loggedToday: true, count: 2 });
  expect(times).toEqual([at(6, 20, 0), at(7, 20, 0)]);
});

test('a time already passed today starts tomorrow', () => {
  const times = reminderTimes({ now: at(5, 21, 0), hour: 20, minute: 0, loggedToday: false, count: 1 });
  expect(times).toEqual([at(6, 20, 0)]);
});

test('the exact reminder minute counts as passed', () => {
  const times = reminderTimes({ now: at(5, 20, 0), hour: 20, minute: 0, loggedToday: false, count: 1 });
  expect(times).toEqual([at(6, 20, 0)]);
});

test('just after midnight an early reminder is still today', () => {
  const times = reminderTimes({ now: at(6, 0, 5), hour: 7, minute: 30, loggedToday: false, count: 1 });
  expect(times).toEqual([at(6, 7, 30)]);
});

test('month and year ends roll over', () => {
  const times = reminderTimes({ now: new Date(2026, 11, 31, 22, 0), hour: 20, minute: 0, loggedToday: false, count: 2 });
  expect(times).toEqual([new Date(2027, 0, 1, 20, 0), new Date(2027, 0, 2, 20, 0)]);
});

test('each reminder keeps its wall-clock time across a clock change', () => {
  const times = reminderTimes({ now: new Date(2026, 2, 27, 9, 0), hour: 20, minute: 0, loggedToday: true, count: 5 });
  expect(times.map((t) => t.getHours())).toEqual([20, 20, 20, 20, 20]);
});
