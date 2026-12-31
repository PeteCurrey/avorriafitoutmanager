import { supabase } from '../supabase';
import type { AskRequest, AskResult, Paperwork, PriceRequest, PriceResult, Reply } from './contract';

async function call<T>(job: string, body: BodyInit): Promise<T> {
  const { data } = await supabase.auth.getSession();
  let text: string;
  try {
    const res = await fetch(`/api/sam/${job}`, {
      method: 'POST',
      headers: { authorization: `Bearer ${data.session?.access_token ?? ''}`, 'content-type': 'application/json' },
      body,
    });
    text = await res.text();
  } catch {
    throw new Error('The connection dropped before Sam finished. Keep this page open and try again.');
  }
  let reply: Reply<T>;
  try {
    reply = JSON.parse(text) as Reply<T>;
  } catch {
    throw new Error('Sam stopped part-way. Try again.');
  }
  if (!reply.ok) throw new Error(reply.error);
  return reply.result;
}

export const askSam = (req: AskRequest) => call<AskResult>('ask', JSON.stringify(req));
export const findPrices = (req: PriceRequest) => call<PriceResult>('prices', JSON.stringify(req));
export const checkOpenAi = () => call<{ models: string[] }>('check', '{}');
/** The details go on the first line and the file after it, so the server can pass the file straight on. */
export const readPaperwork = (details: { type: string; items: string; text?: string }, base64?: string) =>
  call<Paperwork>('read', new Blob([JSON.stringify(details), '\n', base64 ?? '']));
