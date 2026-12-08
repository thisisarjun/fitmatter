import { DatabaseSync } from 'node:sqlite';

type Param = string | number | null;

export function openTestDb() {
  const db = new DatabaseSync(':memory:');
  return {
    execAsync: async (sql: string) => db.exec(sql),
    runAsync: async (sql: string, ...params: Param[]) => {
      const { changes, lastInsertRowid } = db.prepare(sql).run(...params);
      return { changes: Number(changes), lastInsertRowId: Number(lastInsertRowid) };
    },
    getAllAsync: async (sql: string, ...params: Param[]) => db.prepare(sql).all(...params),
    getFirstAsync: async (sql: string, ...params: Param[]) => db.prepare(sql).get(...params) ?? null,
    withTransactionAsync: async (task: () => Promise<void>) => {
      try {
        db.exec('BEGIN');
        await task();
        db.exec('COMMIT');
      } catch (error) {
        try {
          db.exec('ROLLBACK');
        } catch {}
        throw error;
      }
    },
  };
}
