import * as SQLite from 'expo-sqlite';
import { getEntryTimestamps } from './db';

jest.mock('expo-sqlite', () => ({ openDatabaseAsync: jest.fn() }));

test('retries opening the database after a failure', async () => {
  const open = SQLite.openDatabaseAsync as jest.Mock;
  open.mockRejectedValueOnce(new Error('disk busy'));
  open.mockResolvedValue({ execAsync: async () => {}, getAllAsync: async () => [{ created_at: 1 }] });

  await expect(getEntryTimestamps()).rejects.toThrow('disk busy');
  await expect(getEntryTimestamps()).resolves.toEqual([1]);
});
