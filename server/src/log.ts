export type Macros = { carbs: number; protein: number; fat: number };
type EatenMacros = { [key in keyof Macros]: number | null };
export type CloudEntry = {
  uid: string;
  name: string;
  barcode: string | null;
  calories?: number | null;
  macros: EatenMacros;
  grams: number | null;
  meal: string;
  day: string;
  createdAt: number;
};
type Goal = EatenMacros & { calories: number };
type Changes = { entries: CloudEntry[]; deleted: string[]; goal?: Goal | null };

const MEALS = ['breakfast', 'lunch', 'snacks', 'dinner'];

const isAmount = (value: unknown): value is number => typeof value === 'number' && value >= 0;
const isText = (value: unknown) => typeof value === 'string' && value.trim() !== '';

// An app from before goals had their own Calories sends only Macros.
function readGoal(value: unknown): Goal | null {
  const goal = value as Partial<Goal> | null;
  if (!goal || typeof goal !== 'object') return null;
  const { carbs = null, protein = null, fat = null } = goal;
  const filled = isAmount(carbs) && isAmount(protein) && isAmount(fat);
  if (!filled && (carbs !== null || protein !== null || fat !== null)) return null;
  const calories = goal.calories ?? (filled ? carbs * 4 + protein * 4 + fat * 9 : undefined);
  return isAmount(calories) && calories > 0 ? { calories, carbs, protein, fat } : null;
}

function isEatenMacros(value: unknown): value is EatenMacros {
  const macros = value as EatenMacros | null;
  return !!macros && [macros.carbs, macros.protein, macros.fat].every((amount) => amount === null || isAmount(amount));
}

function isDay(value: unknown) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function isEntry(value: unknown): value is CloudEntry {
  const entry = value as CloudEntry | null;
  return (
    !!entry &&
    isText(entry.uid) &&
    isText(entry.name) &&
    (entry.barcode === null || typeof entry.barcode === 'string') &&
    isEatenMacros(entry.macros) &&
    (entry.calories === undefined || entry.calories === null || isAmount(entry.calories)) &&
    (entry.grams === null || (typeof entry.grams === 'number' && entry.grams > 0)) &&
    MEALS.includes(entry.meal) &&
    isDay(entry.day) &&
    isAmount(entry.createdAt)
  );
}

function isChanges(value: unknown): value is Changes {
  const changes = value as Changes | null;
  return (
    !!changes &&
    Array.isArray(changes.entries) &&
    changes.entries.every(isEntry) &&
    Array.isArray(changes.deleted) &&
    changes.deleted.every(isText) &&
    (changes.goal === undefined || changes.goal === null || readGoal(changes.goal) !== null)
  );
}

export async function saveChanges(request: Request, db: D1Database, userId: number): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return new Response('Bad request', { status: 400 });
  }
  if (!isChanges(body)) return new Response('Bad request', { status: 400 });

  const upsert = db.prepare(
    `INSERT INTO entries (user_id, uid, name, barcode, calories, carbs, protein, fat, grams, meal, day, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(user_id, uid) DO UPDATE SET name = excluded.name, barcode = excluded.barcode, calories = excluded.calories, carbs = excluded.carbs,
       protein = excluded.protein, fat = excluded.fat, grams = excluded.grams, meal = excluded.meal,
       day = excluded.day, created_at = excluded.created_at`,
  );
  const remove = db.prepare(
    `INSERT INTO entries (user_id, uid, name, carbs, protein, fat, meal, day, created_at, deleted)
     VALUES (?, ?, '', 0, 0, 0, '', '', 0, 1)
     ON CONFLICT(user_id, uid) DO UPDATE SET deleted = 1`,
  );
  const statements = [
    ...body.entries.map((e) =>
      upsert.bind(userId, e.uid, e.name, e.barcode, e.calories ?? null, e.macros.carbs, e.macros.protein, e.macros.fat, e.grams, e.meal, e.day, e.createdAt),
    ),
    ...body.deleted.map((uid) => remove.bind(userId, uid)),
  ];
  if (body.goal === null) statements.push(db.prepare('DELETE FROM goal WHERE user_id = ?').bind(userId));
  else if (body.goal) {
    const { calories, carbs, protein, fat } = readGoal(body.goal)!;
    statements.push(db.prepare('INSERT OR REPLACE INTO goal (user_id, calories, carbs, protein, fat) VALUES (?, ?, ?, ?, ?)').bind(userId, calories, carbs, protein, fat));
  }
  if (statements.length > 0) await db.batch(statements);
  return new Response(null, { status: 204 });
}

export async function readLog(db: D1Database, userId: number): Promise<Response> {
  const { results } = await db
    .prepare(
      `SELECT uid, name, barcode, calories, carbs, protein, fat, grams, meal, day, created_at AS createdAt
       FROM entries WHERE user_id = ? AND deleted = 0 ORDER BY created_at, rowid`,
    )
    .bind(userId)
    .all<Omit<CloudEntry, 'macros'> & EatenMacros>();
  const entries = results.map(({ carbs, protein, fat, ...rest }) => ({ ...rest, macros: { carbs, protein, fat } }));
  const goal = await db.prepare('SELECT calories, carbs, protein, fat FROM goal WHERE user_id = ?').bind(userId).first<Goal>();
  return Response.json({ entries, goal });
}
