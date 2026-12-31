import type { AskRequest, PriceRequest, Reply } from '../src/lib/sam/contract';
import { MODELS } from '../src/lib/sam/models';
import { ask, prices, read, type Job, type PaperInput } from './jobs';
import { openAiProblem, openAiUrl, Problem, type Env, type Meter } from './openai';

// Both are public, and are in the page already. The database's own rules do the protecting.
const SUPABASE_URL = 'https://srwnksmwmnctpuntsdxf.supabase.co';
const SUPABASE_KEY = 'sb_publishable_t0nYcOnii0_AWu94i15Jew_12a1ZGh5';
const OWNER_USER_ID = 'aa77a18d-64b5-4a3e-9ac1-f1c1c8767cde';

/** The most each job usually costs, set aside before it starts. */
const ESTIMATE_PENCE = { ask: 12, prices: 25, read: 8 };
const LARGEST_JSON = 400_000;
const LARGEST_FILE = 11_000_000;

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });
const failed = (error: string, status: number) => json({ ok: false, error } satisfies Reply<never>, status);

function supabase(env: Env, token: string, path: string, body?: unknown): Promise<Response> {
  const key = env.SUPABASE_KEY || SUPABASE_KEY;
  return fetch(`${env.SUPABASE_URL || SUPABASE_URL}${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { apikey: key, authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  });
}

async function isOwner(env: Env, token: string): Promise<boolean> {
  if (!token) return false;
  const res = await supabase(env, token, '/auth/v1/user');
  if (!res.ok) return false;
  return ((await res.json()) as { id?: string }).id === OWNER_USER_ID;
}

/** Takes the first line, which is JSON, and leaves the rest as a stream. */
async function splitFirstLine(body: ReadableStream<Uint8Array>): Promise<{ line: string; used: number; rest: ReadableStream<Uint8Array> }> {
  const reader = body.getReader();
  const parts: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) throw new Problem('That file didn’t arrive in one piece. Try again.');
    const at = value.indexOf(10);
    parts.push(at < 0 ? value : value.subarray(0, at));
    size += at < 0 ? value.length : at;
    if (size > LARGEST_JSON) throw new Problem('That’s too much to send at once.');
    if (at < 0) continue;
    const left = value.subarray(at + 1);
    const rest = new ReadableStream<Uint8Array>({
      start(c) {
        if (left.length) c.enqueue(left);
      },
      async pull(c) {
        const next = await reader.read();
        if (next.done) c.close();
        else c.enqueue(next.value);
      },
      cancel: (reason) => reader.cancel(reason),
    });
    return { line: await new Blob(parts).text(), used: size + 1, rest };
  }
}

/** Does a paid job inside the owner's spending limit, and records what it really cost. */
async function paid<T>(env: Env, token: string, name: keyof typeof ESTIMATE_PENCE, work: (job: Job) => Promise<T>): Promise<T> {
  const estimate = ESTIMATE_PENCE[name];
  const res = await supabase(env, token, '/rest/v1/rpc/fitout_ai_start', { p_job: name, p_estimate_pence: estimate });
  if (res.status === 404) throw new Problem('Sam needs one more database step. Run the SQL file 20261231000005_orders_and_sam.sql in Supabase.');
  if (!res.ok) {
    console.error('Budget check failed', res.status, (await res.text()).slice(0, 200));
    throw new Problem('The spending limit couldn’t be checked, so nothing was started. Try again.');
  }
  const started = (await res.json()) as { id: string; model: string; notes: string; refused?: string };
  if (started.refused) throw new Problem(started.refused);
  const meter: Meter = { cost: 0, unknown: false };
  try {
    return await work({ env, model: started.model, notes: started.notes, meter });
  } finally {
    // An answer that was cut off may still be charged for, so what was set aside is counted.
    const cost = meter.unknown ? Math.max(meter.cost, estimate) : meter.cost;
    await supabase(env, token, '/rest/v1/rpc/fitout_ai_finish', { p_id: started.id, p_cost_pence: cost })
      .then((r) => r.ok || console.error('Cost not recorded', r.status))
      .catch(() => console.error('Cost not recorded'));
  }
}

/** Sends a space every few seconds until the answer is ready, because phones give up on a silent connection. */
function whenReady<T>(ctx: ExecutionContext, work: Promise<T>): Response {
  const { readable, writable } = new TransformStream<Uint8Array, Uint8Array>();
  const writer = writable.getWriter();
  const send = (s: string) => writer.write(new TextEncoder().encode(s)).catch(() => undefined);
  void send(' ');
  const waiting = setInterval(() => void send(' '), 8000);
  ctx.waitUntil(
    work
      .then((result): Reply<T> => ({ ok: true, result }))
      .catch((err): Reply<T> => {
        if (!(err instanceof Problem)) console.error('Sam stopped', err instanceof Error ? err.message : 'unknown');
        return { ok: false, error: err instanceof Problem ? err.message : 'Something went wrong. Try again.' };
      })
      .then(async (reply) => {
        clearInterval(waiting);
        await send(JSON.stringify(reply));
        await writer.close().catch(() => undefined);
      })
  );
  return new Response(readable, { headers: { 'content-type': 'application/json', 'cache-control': 'no-store', 'content-encoding': 'identity' } });
}

async function checkKey(env: Env): Promise<{ models: string[] }> {
  const res = await fetch(openAiUrl(env, '/models'), { headers: { authorization: `Bearer ${env.OPENAI_API_KEY}` }, signal: AbortSignal.timeout(20_000) });
  if (!res.ok) throw await openAiProblem(res);
  const available = new Set(((await res.json()) as { data: Array<{ id: string }> }).data.map((m) => m.id));
  return { models: MODELS.map((m) => m.id).filter((id) => available.has(id)) };
}

export default {
  async fetch(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const { pathname } = new URL(req.url);
    if (!pathname.startsWith('/api/sam/')) return failed('There’s nothing here.', 404);
    if (req.method !== 'POST') return failed('Use POST.', 405);
    try {
      const token = (req.headers.get('authorization') ?? '').replace(/^Bearer /, '');
      if (!(await isOwner(env, token))) return failed('Sign in again to carry on.', 401);
      if (!env.OPENAI_API_KEY) return failed('Sam needs your OpenAI key. Add OPENAI_API_KEY to this app in Cloudflare.', 503);
      const size = Number(req.headers.get('content-length') ?? NaN);

      if (pathname === '/api/sam/check') return whenReady(ctx, checkKey(env));

      if (pathname === '/api/sam/read') {
        if (!req.body || !Number.isFinite(size) || size > LARGEST_FILE) return failed('That file is too big. Keep it under 8 MB.', 413);
        const { line, used, rest } = await splitFirstLine(req.body);
        const input = JSON.parse(line) as PaperInput;
        return whenReady(ctx, paid(env, token, 'read', (job) => read(job, input, size > used ? rest : null, size - used)));
      }

      if (!Number.isFinite(size) || size > LARGEST_JSON) return failed('That’s too much to send at once.', 413);
      if (pathname === '/api/sam/ask') {
        const body = (await req.json()) as AskRequest;
        return whenReady(ctx, paid(env, token, 'ask', (job) => ask(job, body)));
      }
      if (pathname === '/api/sam/prices') {
        const body = (await req.json()) as PriceRequest;
        return whenReady(ctx, paid(env, token, 'prices', (job) => prices(job, body)));
      }
      return failed('There’s nothing here.', 404);
    } catch (err) {
      if (err instanceof Problem) return failed(err.message, 400);
      if (err instanceof SyntaxError) return failed('That didn’t arrive in one piece. Try again.', 400);
      console.error('Request failed', err instanceof Error ? err.message : 'unknown');
      return failed('Something went wrong. Try again.', 500);
    }
  },
} satisfies ExportedHandler<Env>;
