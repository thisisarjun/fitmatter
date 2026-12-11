import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

// The app's shared secret: may estimate, has no food log.
export const GUEST = 0;
// Sized to fit the free plan's 10 ms CPU limit per request.
export const ITERATIONS = 20_000;
const MIN_PASSWORD = 8;

type Credentials = { email: string; password: string };

const sha256 = (text: string) => createHash('sha256').update(text).digest('hex');

export async function hashPassword(password: string, salt: string, iterations = ITERATIONS): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: Buffer.from(salt, 'hex'), iterations },
    key,
    256,
  );
  return Buffer.from(bits).toString('hex');
}

async function readCredentials(request: Request): Promise<Credentials | null> {
  const body = (await request.json().catch(() => null)) as Partial<Credentials> | null;
  if (typeof body?.email !== 'string' || typeof body.password !== 'string') return null;
  const email = body.email.trim().toLowerCase();
  return email.includes('@') ? { email, password: body.password } : null;
}

async function startSession(db: D1Database, userId: number): Promise<Response> {
  const token = randomBytes(32).toString('hex');
  await db.prepare('INSERT INTO sessions (token_hash, user_id, created_at) VALUES (?, ?, ?)').bind(sha256(token), userId, Date.now()).run();
  return Response.json({ token });
}

export async function signUp(request: Request, db: D1Database, allowedEmails: string | undefined): Promise<Response> {
  const credentials = await readCredentials(request);
  if (!credentials) return new Response('Bad request', { status: 400 });
  const allowed = (allowedEmails ?? '').split(',').map((email) => email.trim().toLowerCase());
  if (!allowed.includes(credentials.email)) return new Response('Not invited', { status: 403 });
  if (credentials.password.length < MIN_PASSWORD) return new Response('Password too short', { status: 400 });

  const salt = randomBytes(16).toString('hex');
  const hash = await hashPassword(credentials.password, salt);
  const user = await db
    .prepare('INSERT INTO users (email, password_hash, password_salt, password_iterations, created_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(email) DO NOTHING RETURNING id')
    .bind(credentials.email, hash, salt, ITERATIONS, Date.now())
    .first<{ id: number }>();
  if (!user) return new Response('Account exists', { status: 409 });
  return startSession(db, user.id);
}

export async function signIn(request: Request, db: D1Database): Promise<Response> {
  const credentials = await readCredentials(request);
  if (!credentials) return new Response('Bad request', { status: 400 });
  const user = await db
    .prepare('SELECT id, password_hash AS hash, password_salt AS salt, password_iterations AS iterations FROM users WHERE email = ?')
    .bind(credentials.email)
    .first<{ id: number; hash: string; salt: string; iterations: number }>();
  const hash = await hashPassword(credentials.password, user?.salt ?? '00', user?.iterations);
  if (!user || !timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(user.hash, 'hex'))) {
    return new Response('Wrong email or password', { status: 401 });
  }
  if (user.iterations !== ITERATIONS) {
    const salt = randomBytes(16).toString('hex');
    await db
      .prepare('UPDATE users SET password_hash = ?, password_salt = ?, password_iterations = ? WHERE id = ?')
      .bind(await hashPassword(credentials.password, salt), salt, ITERATIONS, user.id)
      .run();
  }
  return startSession(db, user.id);
}

export async function signOut(request: Request, db: D1Database): Promise<Response> {
  await db.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(sha256(bearer(request))).run();
  return new Response(null, { status: 204 });
}

function bearer(request: Request): string {
  const header = request.headers.get('Authorization') ?? '';
  return header.startsWith('Bearer ') ? header.slice('Bearer '.length) : '';
}

export async function userFor(request: Request, db: D1Database, appSecret: string | undefined): Promise<number | null> {
  const token = bearer(request);
  if (!token) return null;
  if (appSecret && timingSafeEqual(Buffer.from(sha256(token)), Buffer.from(sha256(appSecret)))) return GUEST;
  const session = await db.prepare('SELECT user_id AS userId FROM sessions WHERE token_hash = ?').bind(sha256(token)).first<{ userId: number }>();
  return session?.userId ?? null;
}
