/**
 * Review Atlas uninstall survey endpoint.
 *
 * POST / stores a survey answer in D1; POST /event counts that the survey page
 * was opened. Both use the caller's IP address only as the rate-limit key: it is
 * never stored and never logged, and nothing about a request is written with
 * console.log.
 */

/**
 * Reason slugs. Keep identical to the checkbox values in docs/uninstall.html (the
 * comment above them points back here).
 */
const REASONS = ['setup', 'quality', 'slow', 'broken', 'cost', 'privacy', 'once', 'switched', 'other'];

/** Install-age buckets and used flag. Keep identical to the extension's uninstall URL. */
const AGES = ['d0', 'd1-7', 'd8-30', 'd31+'];
const USED = ['0', '1'];

const MAX_BODY_BYTES = 4096;
const MAX_EVENT_BYTES = 512;
const MAX_NOTE_CHARS = 1000;
const VERSION_PATTERN = /^\d{1,3}(\.\d{1,3}){0,3}$/;

interface SurveyContext {
  version: string | null;
  age: string | null;
  used: '0' | '1' | null;
}

/** Reads the optional context from a parsed body; a bad value becomes unknown, never a 400. */
function readContext(body: Record<string, unknown>): SurveyContext {
  const version = typeof body.v === 'string' && VERSION_PATTERN.test(body.v) ? body.v : null;
  const age = typeof body.age === 'string' && AGES.includes(body.age) ? body.age : null;
  const used = typeof body.used === 'string' && USED.includes(body.used) ? (body.used as '0' | '1') : null;
  return { version, age, used };
}

/** Adds one to today's counter. The caller decides whether a failure matters. */
function countEvent(env: Env, event: string, context: SurveyContext): Promise<void> {
  const day = new Date().toISOString().slice(0, 10);
  return env.DB
    .prepare(
      'INSERT INTO daily_counts (day, event, version, age, used, n) VALUES (?, ?, ?, ?, ?, 1) ' +
        'ON CONFLICT(day, event, version, age, used) DO UPDATE SET n = n + 1',
    )
    .bind(day, event, context.version ?? '', context.age ?? '', context.used ?? '')
    .run()
    .then(() => undefined);
}

function json(status: number, body: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  });
}

function fail(status: number, message: string, cors: Record<string, string>): Response {
  return json(status, { error: message }, cors);
}

/**
 * Answers a 400, 413 or 500 that happened after the origin and rate-limit checks,
 * and counts it. Never used for 403 or 429: those are bots or floods.
 */
function failed(
  ctx: ExecutionContext,
  env: Env,
  status: number,
  message: string,
  cors: Record<string, string>,
  context: SurveyContext,
): Response {
  try {
    ctx.waitUntil(countEvent(env, `fail-${status}`, context).catch(() => {}));
  } catch {
    // Counting must never change the response.
  }
  return fail(status, message, cors);
}

/** Reads the body as text, giving up as soon as it passes the limit. Returns null when too large. */
async function readCapped(request: Request, limit: number): Promise<string | null> {
  const declared = Number(request.headers.get('Content-Length'));
  if (Number.isFinite(declared) && declared > limit) return null;
  if (!request.body) return '';

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > limit) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }

  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(bytes);
}

/** POST / — one survey answer. */
async function handleAnswer(
  request: Request,
  env: Env,
  ctx: ExecutionContext,
  cors: Record<string, string>,
): Promise<Response> {
  let context: SurveyContext = { version: null, age: null, used: null };

  const text = await readCapped(request, MAX_BODY_BYTES);
  if (text === null) return failed(ctx, env, 413, 'Body too large', cors, context);

  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return failed(ctx, env, 400, 'Body is not valid JSON', cors, context);
  }
  if (typeof data !== 'object' || data === null || Array.isArray(data)) {
    return failed(ctx, env, 400, 'Body must be a JSON object', cors, context);
  }
  const body = data as Record<string, unknown>;
  context = readContext(body);

  // Honeypot: a person never fills it. Look successful and store nothing.
  if (typeof body.website === 'string' && body.website !== '') {
    return new Response(null, { status: 204, headers: cors });
  }

  const rawReasons = body.reasons ?? [];
  if (!Array.isArray(rawReasons) || !rawReasons.every((r) => typeof r === 'string' && REASONS.includes(r))) {
    return failed(ctx, env, 400, 'Unknown reason', cors, context);
  }
  const reasons = [...new Set(rawReasons as string[])];

  const rawNote = body.note ?? '';
  if (typeof rawNote !== 'string') return failed(ctx, env, 400, 'Note must be text', cors, context);
  const note = rawNote.trim();
  if (note.length > MAX_NOTE_CHARS) return failed(ctx, env, 400, 'Note is too long', cors, context);

  if (reasons.length === 0 && note === '') return failed(ctx, env, 400, 'Nothing to store', cors, context);

  const createdOn = new Date().toISOString().slice(0, 10);

  try {
    await env.DB
      .prepare('INSERT INTO responses (created_on, version, reasons, note, age, used) VALUES (?, ?, ?, ?, ?, ?)')
      .bind(
        createdOn,
        context.version,
        JSON.stringify(reasons),
        note === '' ? null : note,
        context.age,
        context.used === null ? null : Number(context.used),
      )
      .run();
  } catch {
    return failed(ctx, env, 500, 'Could not save the answer', cors, context);
  }

  return new Response(null, { status: 204, headers: cors });
}

/** POST /event — the page was opened. Its own failures are not counted. */
async function handleEvent(
  request: Request,
  env: Env,
  cors: Record<string, string>,
): Promise<Response> {
  const text = await readCapped(request, MAX_EVENT_BYTES);
  if (text === null) return fail(413, 'Body too large', cors);

  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return fail(400, 'Unknown event', cors);
  }
  if (typeof data !== 'object' || data === null || Array.isArray(data)) {
    return fail(400, 'Unknown event', cors);
  }
  const body = data as Record<string, unknown>;
  if (body.event !== 'open') return fail(400, 'Unknown event', cors);

  try {
    await countEvent(env, 'open', readContext(body));
  } catch {
    return fail(500, 'Could not count', cors);
  }

  return new Response(null, { status: 204, headers: cors });
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname !== '/' && url.pathname !== '/event') return json(404, { error: 'Not found' });

    const origin = request.headers.get('Origin');
    const allowed = origin !== null && origin === env.ALLOWED_ORIGIN;
    const cors: Record<string, string> = allowed
      ? { 'Access-Control-Allow-Origin': env.ALLOWED_ORIGIN, Vary: 'Origin' }
      : { Vary: 'Origin' };

    if (request.method === 'OPTIONS') {
      if (!allowed) return fail(403, 'Origin not allowed', cors);
      return new Response(null, {
        status: 204,
        headers: {
          ...cors,
          'Access-Control-Allow-Methods': 'POST',
          'Access-Control-Allow-Headers': 'Content-Type',
          'Access-Control-Max-Age': '86400',
        },
      });
    }

    if (request.method !== 'POST') {
      return json(405, { error: 'Method not allowed' }, { Allow: 'POST, OPTIONS' });
    }

    if (!allowed) return fail(403, 'Origin not allowed', cors);

    // The address is the limiter's key and goes nowhere else.
    const { success } = await env.LIMITER.limit({ key: request.headers.get('CF-Connecting-IP') ?? 'unknown' });
    if (!success) return fail(429, 'Too many requests', cors);

    if (url.pathname === '/event') return handleEvent(request, env, cors);

    return handleAnswer(request, env, ctx, cors);
  },
} satisfies ExportedHandler<Env>;
