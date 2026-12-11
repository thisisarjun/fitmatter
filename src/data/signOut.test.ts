const mockSync = jest.fn();
const mockStatus = jest.fn();
const mockWipe = jest.fn();
const mockForget = jest.fn();

jest.mock('./sync', () => ({ sync: () => mockSync() }));
jest.mock('./db', () => ({ getBackupStatus: () => mockStatus(), wipe: () => mockWipe() }));
jest.mock('./account', () => ({ forgetAccount: () => mockForget() }));

import { forceSignOut, signOut } from './signOut';

beforeEach(() => {
  jest.clearAllMocks();
  mockSync.mockResolvedValue('done');
});

test('syncs, then signs out and wipes the phone when nothing is waiting', async () => {
  mockStatus.mockResolvedValue({ waiting: 0, backedUpAt: 1 });

  expect(await signOut()).toBe('signed-out');

  expect(mockSync.mock.invocationCallOrder[0]).toBeLessThan(mockForget.mock.invocationCallOrder[0]);
  expect(mockForget).toHaveBeenCalledTimes(1);
  expect(mockWipe).toHaveBeenCalledTimes(1);
});

test('keeps the account and the log when changes are still waiting', async () => {
  mockSync.mockResolvedValue('failed');
  mockStatus.mockResolvedValue({ waiting: 3, backedUpAt: null });

  expect(await signOut()).toEqual({ waiting: 3 });

  expect(mockForget).not.toHaveBeenCalled();
  expect(mockWipe).not.toHaveBeenCalled();
});

test('sign out anyway drops the waiting changes', async () => {
  await forceSignOut();

  expect(mockForget).toHaveBeenCalledTimes(1);
  expect(mockWipe).toHaveBeenCalledTimes(1);
});
