import Anthropic from '@anthropic-ai/sdk';
import { GUEST, signIn, signOut, signUp, userFor } from './accounts.ts';
import { estimate } from './estimate.ts';
import { readLog, saveChanges } from './log.ts';

const MAX_PHOTOS = 4;

export type Env = { APP_SECRET?: string; ALLOWED_EMAILS?: string; ANTHROPIC_API_KEY: string; MODEL?: string; DB: D1Database };

export async function handle(request: Request, env: Env, client: Anthropic): Promise<Response> {
  const route = `${request.method} ${new URL(request.url).pathname}`;
  if (route === 'POST /signup') return signUp(request, env.DB, env.ALLOWED_EMAILS);
  if (route === 'POST /signin') return signIn(request, env.DB);
  if (route === 'POST /signout') return signOut(request, env.DB);

  const userId = await userFor(request, env.DB, env.APP_SECRET);
  if (userId === null) return new Response('Unauthorized', { status: 401 });
  if (userId === GUEST && (route === 'POST /changes' || route === 'GET /log')) return new Response('Unauthorized', { status: 401 });
  if (route === 'POST /changes') return saveChanges(request, env.DB, userId);
  if (route === 'GET /log') return readLog(env.DB, userId);
  if (route !== 'POST /estimate') return new Response('Not found', { status: 404 });
  let body: { photos?: unknown; note?: unknown };
  try {
    body = await request.json();
  } catch {
    return new Response('Bad request', { status: 400 });
  }
  const photos = body?.photos ?? [];
  if (!Array.isArray(photos) || photos.length > MAX_PHOTOS || !photos.every((p) => typeof p === 'string' && p !== '')) {
    return new Response('Bad request', { status: 400 });
  }
  const note = typeof body?.note === 'string' ? body.note.trim() : undefined;
  if (photos.length === 0 && !note) return new Response('Bad request', { status: 400 });

  try {
    const result = await estimate({ photos, note }, client, env.MODEL || undefined);
    if (result) return Response.json(result);
  } catch (error) {
    const status = (error as { status?: number }).status;
    console.error('estimate failed', status ?? (error as Error).constructor.name);
  }
  return new Response('Could not estimate', { status: 502 });
}

export default {
  fetch: (request: Request, env: Env) =>
    handle(request, env, new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, timeout: 50_000, maxRetries: 0 })),
};
