import { CloudLog, parseCloudLog } from '../logic/backup';
import { callBackend, NotSetUp } from './backend';
import { confirmSent, getWaiting } from './db';

type SyncResult = 'done' | 'not-set-up' | 'failed';

const TIMEOUT_MS = 30000;

let running: Promise<SyncResult> | null = null;
let last: SyncResult | null = null;
const listeners = new Set<() => void>();

function notify() {
  for (const listener of [...listeners]) {
    try {
      listener();
    } catch {}
  }
}

async function withTimeout<T>(task: (signal: AbortSignal) => Promise<T>): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    return await task(controller.signal);
  } finally {
    clearTimeout(timer);
  }
}

function failure(error: unknown): 'not-set-up' | 'failed' {
  return error instanceof NotSetUp ? 'not-set-up' : 'failed';
}

async function upload(): Promise<SyncResult> {
  try {
    for (;;) {
      const { seqs, changes } = await getWaiting();
      if (seqs.length === 0) return 'done';
      const status = await withTimeout(async (signal) => (await callBackend('/changes', { method: 'POST', body: changes, signal })).status);
      if (status === 401) return 'not-set-up';
      if (status !== 204) return 'failed';
      await confirmSent(seqs);
    }
  } catch (error) {
    return failure(error);
  }
}

export function sync(): Promise<SyncResult> {
  if (running) return running;
  const run = upload().then((result) => {
    last = result;
    running = null;
    notify();
    return result;
  });
  running = run;
  notify();
  return run;
}

export const lastResult = () => last;

export function onSync(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export async function downloadLog(): Promise<CloudLog | 'not-set-up' | 'failed'> {
  try {
    const body = await withTimeout(async (signal) => {
      const res = await callBackend('/log', { method: 'GET', signal });
      if (res.status === 401) throw new NotSetUp('Backend refused the secret');
      if (res.status !== 200) return null;
      return res.json();
    });
    return parseCloudLog(body) ?? 'failed';
  } catch (error) {
    return failure(error);
  }
}
