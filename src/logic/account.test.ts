import { firstSignIn } from './account';

const empty = { entries: [], goal: null };
const entries = { entries: [{}], goal: null };
const goalOnly = { entries: [], goal: { calories: 1500 } };

test.each([
  ['both empty', empty, empty, 'nothing'],
  ['only the phone has Entries', entries, empty, 'upload'],
  ['only the phone has a goal', goalOnly, empty, 'upload'],
  ['only the account has Entries', empty, entries, 'restore'],
  ['only the account has a goal', empty, goalOnly, 'restore'],
  ['both have data', entries, goalOnly, 'ask'],
])('%s: %s', (_, phone, account, expected) => {
  expect(firstSignIn(phone, account)).toBe(expected);
});
