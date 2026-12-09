type Log = { entries: unknown[]; goal: unknown };

export type FirstSignIn = 'nothing' | 'upload' | 'restore' | 'ask';

const hasData = (log: Log) => log.entries.length > 0 || log.goal !== null;

export function firstSignIn(phone: Log, account: Log): FirstSignIn {
  if (hasData(phone) && hasData(account)) return 'ask';
  if (hasData(phone)) return 'upload';
  if (hasData(account)) return 'restore';
  return 'nothing';
}
