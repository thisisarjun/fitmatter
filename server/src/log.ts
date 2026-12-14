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
type CloudItem = Pick<CloudEntry, 'uid' | 'name' | 'barcode' | 'calories' | 'macros' | 'grams'>;
type CloudSavedMeal = { uid: string; name: string; createdAt: number; items: CloudItem[] };
type CloudWeight = { uid: string; day: string; kg: number };
type Changes = {
  entries: CloudEntry[];
  deleted: string[];
  goal?: Goal | null;
  savedMeals?: CloudSavedMeal[];
  deletedSavedMeals?: string[];
  weights?: CloudWeight[];
  deletedWeights?: string[];
};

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

function isItem(value: unknown): value is CloudItem {
  const item = value as CloudItem | null;
  return (
    !!item &&
    isText(item.uid) &&
    isText(item.name) &&
    (item.barcode === null || typeof item.barcode === 'string') &&
    isEatenMacros(item.macros) &&
    (item.calories === undefined || item.calories === null || isAmount(item.calories)) &&
    (item.grams === null || (typeof item.grams === 'number' && item.grams > 0))
  );
}

function isSavedMeal(value: unknown): value is CloudSavedMeal {
  const meal = value as CloudSavedMeal | null;
  return !!meal && isText(meal.uid) && isText(meal.name) && isAmount(meal.createdAt) && Array.isArray(meal.items) && meal.items.every(isItem);
}

function isWeight(value: unknown): value is CloudWeight {
  const weight = value as CloudWeight | null;
  return !!weight && isText(weight.uid) && isDay(weight.day) && typeof weight.kg === 'number' && weight.kg >= 20 && weight.kg <= 400;
}

function isChanges(value: unknown): value is Changes {
  const changes = value as Changes | null;
  return (
    !!changes &&
    Array.isArray(changes.entries) &&
    changes.entries.every(isEntry) &&
    Array.isArray(changes.deleted) &&
    changes.deleted.every(isText) &&
    (changes.goal === undefined || changes.goal === null || readGoal(changes.goal) !== null) &&
    (changes.savedMeals === undefined || (Array.isArray(changes.savedMeals) && changes.savedMeals.every(isSavedMeal))) &&
    (changes.deletedSavedMeals === undefined || (Array.isArray(changes.deletedSavedMeals) && changes.deletedSavedMeals.every(isText))) &&
    (changes.weights === undefined || (Array.isArray(changes.weights) && changes.weights.every(isWeight))) &&
    (changes.deletedWeights === undefined || (Array.isArray(changes.deletedWeights) && changes.deletedWeights.every(isText)))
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
  const clearItems = db.prepare('DELETE FROM saved_meal_items WHERE user_id = ? AND meal_uid = ?');
  const saveMeal = db.prepare(
    `INSERT INTO saved_meals (user_id, uid, name, created_at) VALUES (?, ?, ?, ?)
     ON CONFLICT(user_id, uid) DO UPDATE SET name = excluded.name, created_at = excluded.created_at`,
  );
  const saveItem = db.prepare(
    `INSERT INTO saved_meal_items (user_id, uid, meal_uid, name, barcode, calories, carbs, protein, fat, grams) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(user_id, uid) DO UPDATE SET meal_uid = excluded.meal_uid, name = excluded.name, barcode = excluded.barcode, calories = excluded.calories,
       carbs = excluded.carbs, protein = excluded.protein, fat = excluded.fat, grams = excluded.grams`,
  );
  for (const meal of body.savedMeals ?? []) {
    statements.push(clearItems.bind(userId, meal.uid), saveMeal.bind(userId, meal.uid, meal.name, meal.createdAt));
    for (const i of meal.items) {
      statements.push(saveItem.bind(userId, i.uid, meal.uid, i.name, i.barcode, i.calories ?? null, i.macros.carbs, i.macros.protein, i.macros.fat, i.grams));
    }
  }
  for (const uid of body.deletedSavedMeals ?? []) {
    statements.push(
      clearItems.bind(userId, uid),
      db
        .prepare(
          `INSERT INTO saved_meals (user_id, uid, name, created_at, deleted) VALUES (?, ?, '', 0, 1)
           ON CONFLICT(user_id, uid) DO UPDATE SET deleted = 1`,
        )
        .bind(userId, uid),
    );
  }
  for (const { uid, day, kg } of body.weights ?? []) {
    statements.push(
      db
        .prepare(
          `INSERT INTO weights (user_id, uid, day, kg) VALUES (?, ?, ?, ?)
           ON CONFLICT(user_id, uid) DO UPDATE SET day = excluded.day, kg = excluded.kg`,
        )
        .bind(userId, uid, day, kg),
      db
        .prepare('DELETE FROM weights WHERE user_id = ? AND day = ? AND uid <> ? AND EXISTS (SELECT 1 FROM weights WHERE user_id = ? AND uid = ? AND deleted = 0)')
        .bind(userId, day, uid, userId, uid),
    );
  }
  for (const uid of body.deletedWeights ?? []) {
    statements.push(
      db
        .prepare(
          `INSERT INTO weights (user_id, uid, day, kg, deleted) VALUES (?, ?, '', 0, 1)
           ON CONFLICT(user_id, uid) DO UPDATE SET deleted = 1`,
        )
        .bind(userId, uid),
    );
  }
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
  const meals = await db
    .prepare('SELECT uid, name, created_at AS createdAt FROM saved_meals WHERE user_id = ? AND deleted = 0 ORDER BY created_at, rowid')
    .bind(userId)
    .all<Omit<CloudSavedMeal, 'items'>>();
  const items = await db
    .prepare(
      `SELECT meal_uid AS mealUid, uid, name, barcode, calories, carbs, protein, fat, grams
       FROM saved_meal_items WHERE user_id = ? ORDER BY rowid`,
    )
    .bind(userId)
    .all<Omit<CloudItem, 'macros'> & EatenMacros & { mealUid: string }>();
  const savedMeals = meals.results.map((meal) => ({
    ...meal,
    items: items.results
      .filter((item) => item.mealUid === meal.uid)
      .map(({ mealUid, carbs, protein, fat, ...rest }) => ({ ...rest, macros: { carbs, protein, fat } })),
  }));
  const { results: weights } = await db
    .prepare('SELECT uid, day, kg FROM weights WHERE user_id = ? AND deleted = 0 ORDER BY day, rowid')
    .bind(userId)
    .all<CloudWeight>();
  return Response.json({ entries, goal, savedMeals, weights });
}
