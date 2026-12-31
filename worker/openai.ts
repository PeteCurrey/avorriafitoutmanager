import { costPence } from '../src/lib/sam/models';

export interface Env {
  OPENAI_API_KEY?: string;
  /** Only set when testing. */
  OPENAI_BASE_URL?: string;
  SUPABASE_URL?: string;
  SUPABASE_KEY?: string;
}

export class Problem extends Error {}

const LONGEST_MS = 240_000;

interface OutputItem {
  type: string;
  content?: Array<{ type: string; text?: string; refusal?: string; annotations?: Array<{ url?: string }> }>;
  action?: { url?: string | null; sources?: Array<{ url: string }> };
}

interface OpenAiResponse {
  status: string;
  output: OutputItem[];
  usage?: { input_tokens: number; output_tokens: number };
}

export interface Answer<T> {
  value: T;
  /** Every page the web search opened or was given. */
  pages: string[];
}

export interface Meter {
  cost: number;
  /** True while an answer is on its way, because it may be charged for even if it never arrives. */
  unknown: boolean;
}

export const openAiUrl = (env: Env, path: string) => `${env.OPENAI_BASE_URL || 'https://api.openai.com/v1'}${path}`;

/** What went wrong, in words the owner can act on. */
export async function openAiProblem(res: Response): Promise<Problem> {
  const body = (await res.json().catch(() => null)) as { error?: { code?: string; message?: string } } | null;
  console.error('OpenAI refused', res.status, body?.error?.code ?? '', body?.error?.message?.slice(0, 200) ?? '');
  if (res.status === 401) return new Problem('OpenAI doesn’t accept the key. Check OPENAI_API_KEY in Cloudflare.');
  if (res.status === 429) {
    return new Problem(
      body?.error?.code === 'insufficient_quota'
        ? 'Your OpenAI account is out of credit. Top it up at platform.openai.com.'
        : 'OpenAI is busy. Try again in a minute.'
    );
  }
  if (res.status === 403 || res.status === 404) return new Problem('Your OpenAI key can’t use that model. Choose another in Settings.');
  if (res.status === 413) return new Problem('That file is too big for OpenAI to read.');
  return new Problem(`OpenAI answered with an error (${res.status}). Try again in a moment.`);
}

/** Asks OpenAI for an answer in a set shape. `body` is text, or a stream when there's a file inside it. */
export async function askOpenAi<T>(env: Env, model: string, meter: Meter, body: string | ReadableStream, length?: number): Promise<Answer<T>> {
  meter.unknown = true;
  let res: Response;
  let data: OpenAiResponse;
  try {
    res = await fetch(openAiUrl(env, '/responses'), {
      method: 'POST',
      headers: {
        authorization: `Bearer ${env.OPENAI_API_KEY}`,
        'content-type': 'application/json',
        ...(length === undefined ? {} : { 'content-length': String(length) }),
      },
      body,
      signal: AbortSignal.timeout(LONGEST_MS),
    });
    if (!res.ok) {
      meter.unknown = false;
      throw await openAiProblem(res);
    }
    data = (await res.json()) as OpenAiResponse;
  } catch (err) {
    if (err instanceof Problem) throw err;
    console.error('OpenAI call failed', err instanceof Error ? `${err.name} ${err.message}` : 'unknown');
    if (err instanceof Error && err.name === 'TimeoutError') throw new Problem('That took too long, so Sam stopped. Try fewer things at once.');
    throw new Problem('OpenAI couldn’t be reached. Try again in a moment.');
  }

  const searches = data.output.filter((o) => o.type === 'web_search_call').length;
  meter.cost += costPence(model, data.usage?.input_tokens ?? 0, data.usage?.output_tokens ?? 0, searches);
  meter.unknown = false;

  const parts = data.output.filter((o) => o.type === 'message').flatMap((o) => o.content ?? []);
  if (data.status !== 'completed') throw new Problem('Sam ran out of room for that answer. Try fewer things at once.');
  if (parts.some((p) => p.type === 'refusal')) throw new Problem('OpenAI wouldn’t answer that one.');
  const text = parts.map((p) => p.text ?? '').join('');
  const pages = data.output.flatMap((o) => [o.action?.url, ...(o.action?.sources ?? []).map((s) => s.url), ...(o.content ?? []).flatMap((c) => (c.annotations ?? []).map((a) => a.url))]);
  try {
    return { value: JSON.parse(text) as T, pages: pages.filter((p): p is string => Boolean(p)) };
  } catch {
    throw new Problem('Sam’s answer came back garbled. Try again.');
  }
}
