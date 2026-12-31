import { useEffect, useRef, useState } from 'react';
import { FileText, SendHorizontal } from 'lucide-react';
import type { Sam, SamMessage } from '../hooks/useSam';
import { MOST_AT_ONCE } from '../hooks/useSam';
import { knownPrice } from '../lib/sam/workshop';
import { formatGBP } from '../types/fitout';
import { SamAvatar } from './SamAvatar';
import { SamWords } from './SamWords';

const QUESTIONS = [
  { label: 'What must I buy before we open?', ask: 'What must I buy before the first customer visit? Only what we need to work safely and do the services we sell. Leave out anything that can wait.' },
  { label: 'Restock the van', ask: 'Which consumables and supplies need buying now? Include anything below its minimum, and anything our services use up that we have none of.' },
  { label: 'What can’t we do yet?', ask: 'Which services on our website can’t we carry out yet with the tools and supplies we own? Say what’s missing for each, and suggest it.' },
  { label: 'Spend £500 well', ask: 'I have £500 to spend this week. What should I buy to get the most services ready? Keep the total under £500.' },
  { label: 'Check my list for mistakes', ask: 'Check the item list for mistakes: things listed twice, part numbers that look wrong, tools we don’t need for the services we sell, and anything important that’s missing.' },
  { label: 'What’s due?', ask: 'What needs my attention: inspections due, deliveries still to arrive, low stock and essential van jobs left?' },
];

interface SamViewProps {
  sam: Sam;
  ready: boolean;
  isOnline: boolean;
  draftCount: number;
  onOpenOrders: () => void;
  onOpenPaperwork: () => void;
}

export function SamView({ sam, ready, isOnline, draftCount, onOpenOrders, onOpenPaperwork }: SamViewProps) {
  const [question, setQuestion] = useState('');
  const latest = useRef<HTMLDivElement>(null);
  const { messages, asking } = sam;

  useEffect(() => {
    if (messages.length > 0) latest.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [messages.length]);

  const send = async (text: string) => {
    if (!text.trim() || asking) return;
    setQuestion('');
    if (!(await sam.ask(text.trim()))) setQuestion(text);
  };

  return (
    <div className="space-y-4 max-w-4xl mx-auto">
      <div className="flex items-center gap-3">
        <SamAvatar className="w-14 h-14" />
        <div>
          <h1 className="text-2xl av-heading">Sam</h1>
          <p className="text-xs text-[#5C5E5B] mt-0.5">Your AI stores manager. Sam gets orders ready, and you place them.</p>
        </div>
      </div>

      {!ready && <OrdersNotReady />}

      <div className="grid sm:grid-cols-2 gap-3">
        <button type="button" onClick={onOpenOrders} className="av-card p-4 text-left cursor-pointer">
          <div className="text-sm font-medium">Orders</div>
          <div className="text-xs text-[#5C5E5B] mt-0.5">
            {sam.build ? `Checking prices: ${sam.build.done} of ${sam.build.total}` : draftCount ? `${draftCount} ${draftCount === 1 ? 'draft' : 'drafts'} waiting for you` : 'No drafts yet'}
          </div>
        </button>
        <button type="button" onClick={onOpenPaperwork} disabled={!ready} className="av-card p-4 text-left cursor-pointer disabled:opacity-50">
          <div className="text-sm font-medium flex items-center gap-1.5">
            <FileText className="w-4 h-4" /> Read an invoice or receipt
          </div>
          <div className="text-xs text-[#5C5E5B] mt-0.5">Take a photo and Sam books it in</div>
        </button>
      </div>

      <section className="av-card p-4 sm:p-5 space-y-4" aria-label="Ask Sam">
        {messages.length === 0 && (
          <div className="flex flex-wrap gap-2">
            {QUESTIONS.map((q) => (
              <button key={q.label} type="button" disabled={!ready || asking || !isOnline} onClick={() => void send(q.ask)} className="min-h-[40px] px-4 av-btn-secondary text-xs cursor-pointer disabled:opacity-50">
                {q.label}
              </button>
            ))}
          </div>
        )}

        {messages.map((m) =>
          m.role === 'user' ? (
            <div key={m.id} ref={latest} className="scroll-mt-20 ml-auto max-w-[85%] w-fit rounded-2xl bg-[#161819] text-white px-4 py-2.5 text-sm break-words">{m.content}</div>
          ) : (
            <div key={m.id} className="flex gap-3">
              <SamAvatar className="w-8 h-8 mt-0.5 hidden sm:block" />
              <div className="flex-1 min-w-0 space-y-3">
                <SamWords text={m.content} />
                {m.picks.length > 0 && <Picks message={m} sam={sam} onStarted={onOpenOrders} />}
              </div>
            </div>
          )
        )}

        {asking && (
          <div className="flex items-center gap-3 text-xs text-[#5C5E5B]" role="status">
            <SamAvatar className="w-8 h-8 animate-pulse" /> Sam is going through the records. This can take a minute.
          </div>
        )}
        {sam.askError && <p role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-800">{sam.askError}</p>}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void send(question);
          }}
          className="flex items-end gap-2"
        >
          <textarea
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void send(question);
              }
            }}
            rows={2}
            maxLength={4000}
            aria-label="Ask Sam"
            placeholder="Ask Sam, or say what you need"
            className="flex-1 min-w-0 av-input px-3 py-2.5 text-base sm:text-sm resize-none"
          />
          <button type="submit" disabled={!ready || asking || !isOnline || !question.trim()} aria-label="Send" className="w-11 h-11 shrink-0 av-btn-primary flex items-center justify-center cursor-pointer">
            <SendHorizontal className="w-4 h-4" />
          </button>
        </form>
        {messages.length > 0 && !asking && (
          <button type="button" onClick={sam.clearChat} className="text-xs underline text-[#5C5E5B] cursor-pointer min-h-[32px]">
            Start again
          </button>
        )}
      </section>
    </div>
  );
}

export function OrdersNotReady() {
  return (
    <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-900">
      Orders and Sam need one more database step. In Supabase, open the SQL editor and run <code>20261231000005_orders_and_sam.sql</code>, then reload this page.
    </p>
  );
}

function Picks({ message, sam, onStarted }: { message: SamMessage; sam: Sam; onStarted: () => void }) {
  const [off, setOff] = useState<Set<string>>(new Set());
  const [amounts, setAmounts] = useState<Record<string, number>>({});
  const [sent, setSent] = useState(false);
  const chosen = message.picks.filter((p) => !off.has(p.key)).map((p) => ({ ...p, quantity: amounts[p.key] ?? p.quantity }));
  const price = (p: SamMessage['picks'][number]) => (p.item ? knownPrice(p.item) : (p.newItem?.estimated_price ?? null));
  const total = chosen.reduce((sum, p) => sum + p.quantity * (price(p) ?? 0), 0);
  const unpriced = chosen.filter((p) => price(p) === null).length;

  return (
    <div className="av-card-muted overflow-hidden">
      <ul className="divide-y divide-[#161819]/[0.07]">
        {message.picks.map((p) => {
          const name = p.item?.name ?? p.newItem!.name;
          const already = p.item ? (sam.inDrafts.get(p.item.id) ?? 0) : 0;
          return (
            <li key={p.key} className="flex items-start gap-3 p-3">
              <label className="flex items-start gap-3 flex-1 min-w-0 cursor-pointer">
                <input
                  type="checkbox"
                  checked={!off.has(p.key)}
                  disabled={sent}
                  onChange={() =>
                    setOff((prev) => {
                      const next = new Set(prev);
                      if (!next.delete(p.key)) next.add(p.key);
                      return next;
                    })
                  }
                  className="mt-0.5 w-5 h-5 shrink-0 accent-[#161819]"
                />
                <span className="min-w-0">
                  <span className="block text-sm break-words">
                    {name}
                    {!p.item && <span className="ml-2 whitespace-nowrap text-[11px] rounded-full bg-[#89917A]/25 px-2 py-0.5">New to your list</span>}
                  </span>
                  <span className="block text-xs text-[#5C5E5B] mt-0.5">
                    {p.why} {price(p) !== null && `About ${formatGBP(price(p))} each.`} {already > 0 && !sent && `${already} already in a draft order.`}
                  </span>
                </span>
              </label>
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={999}
                disabled={sent}
                aria-label={`How many: ${name}`}
                value={amounts[p.key] ?? p.quantity}
                onChange={(e) => setAmounts((a) => ({ ...a, [p.key]: Math.min(999, Math.max(1, Math.round(Number(e.target.value)) || 1)) }))}
                className="w-16 min-h-[40px] av-input px-2 text-center text-sm tabular-nums"
              />
            </li>
          );
        })}
      </ul>
      <div className="p-3 border-t border-[#161819]/[0.07] flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs tabular-nums">
          {chosen.length} {chosen.length === 1 ? 'item' : 'items'}, about <strong>{formatGBP(total)}</strong>
          {unpriced > 0 && `, with ${unpriced} not priced`}
          {chosen.length > MOST_AT_ONCE && <span className="block text-rose-700">Choose {MOST_AT_ONCE} or fewer at once.</span>}
        </div>
        {sent ? (
          <button type="button" onClick={onStarted} className="min-h-[42px] px-5 av-btn-secondary text-xs cursor-pointer">
            See Orders
          </button>
        ) : (
          <button
            type="button"
            disabled={chosen.length === 0 || chosen.length > MOST_AT_ONCE || Boolean(sam.build)}
            onClick={() => {
              setSent(true);
              onStarted();
              void sam.buildOrders(chosen).then((worked) => !worked && setSent(false));
            }}
            className="min-h-[42px] px-5 av-btn-primary text-xs cursor-pointer"
          >
            Find prices and draft orders
          </button>
        )}
      </div>
    </div>
  );
}
