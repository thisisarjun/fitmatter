import { forgetAccount } from './account';
import { getBackupStatus, wipe } from './db';
import { sync } from './sync';

export async function forceSignOut() {
  await forgetAccount();
  await wipe();
}

export async function signOut(): Promise<'signed-out' | { waiting: number }> {
  await sync();
  const { waiting } = await getBackupStatus();
  if (waiting > 0) return { waiting };
  await forceSignOut();
  return 'signed-out';
}
