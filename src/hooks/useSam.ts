import { useRef, useState } from 'react';
import { askSam, findPrices } from '../lib/sam/api';
import type { NewItem, PriceResult, Turn } from '../lib/sam/contract';
import { buildDrafts, type Wanted } from '../lib/sam/orders';
import { countInDrafts, describeWorkshop, knownPrice } from '../lib/sam/workshop';
import { errorMessage } from '../lib/errors';
import type { FitoutItem } from '../types/fitout';
import type { FitoutData } from './useFitoutData';

export interface SamPick {
  key: string;
  item: FitoutItem | null;
  newItem: NewItem | null;
  quantity: number;
  why: string;
}

export interface SamMessage extends Turn {
  id: number;
  picks: SamPick[];
}

export interface Build {
  total: number;
  done: number;
}

export type BuildLine = Pick<SamPick, 'item' | 'newItem' | 'quantity'>;

/** The most items in one go, so a price check stays a few minutes and a pound or two. */
export const MOST_AT_ONCE = 40;
const EACH_CALL = 4;
const AT_THE_SAME_TIME = 2;

export function useSam(data: FitoutData, say: (type: 'success' | 'error', text: string) => void) {
  const [messages, setMessages] = useState<SamMessage[]>([]);
  const [asking, setAsking] = useState(false);
  const [askError, setAskError] = useState<string | null>(null);
  const [build, setBuild] = useState<Build | null>(null);
  const [buildError, setBuildError] = useState<string | null>(null);
  const [checking, setChecking] = useState<string | null>(null);
  const nextId = useRef(1);
  const building = useRef(false);

  const suppliers = () => data.suppliers.map((s) => ({ name: s.name, website: s.website, notes: s.purchasing_notes }));

  const ask = async (question: string): Promise<boolean> => {
    // The list can be re-sorted while Sam thinks, so the numbers are matched to this copy.
    const items = data.items;
    const thread: SamMessage[] = [...messages, { id: nextId.current++, role: 'user', content: question, picks: [] }];
    setMessages(thread);
    setAsking(true);
    setAskError(null);
    try {
      const reply = await askSam({
        messages: thread.map(({ role, content, picks }) => ({
          role,
          content: picks.length ? `${content}\n\n(Suggested: ${picks.map((p) => `${p.quantity} x ${p.item?.name ?? p.newItem?.name}`).join('; ')})` : content,
        })),
        workshop: describeWorkshop(data),
      });
      const used = new Set<string>();
      const picks = reply.picks.flatMap((p, at): SamPick[] => {
        const same = (a: string | null | undefined, b: string | null | undefined) => Boolean(a && b && a.trim().toLowerCase() === b.trim().toLowerCase());
        // Something Sam calls new may be on the list already, so it isn't added twice.
        const item =
          (p.n === null ? null : items[p.n - 1]) ??
          items.find((i) => same(i.name, p.new_item?.name) || (same(i.model_sku, p.new_item?.sku) && same(i.manufacturer, p.new_item?.manufacturer))) ??
          null;
        const newItem = item ? null : p.new_item;
        const key = item?.id ?? `new-${at}`;
        if ((!item && !newItem?.name.trim()) || used.has(key)) return [];
        used.add(key);
        return [{ key, item, newItem, quantity: Math.min(999, Math.max(1, Math.round(p.quantity) || 1)), why: p.why }];
      });
      setMessages([...thread, { id: nextId.current++, role: 'assistant', content: reply.answer, picks }]);
      return true;
    } catch (err) {
      setMessages(messages);
      setAskError(errorMessage(err));
      return false;
    } finally {
      setAsking(false);
    }
  };

  /** Finds suppliers and prices for a list, then saves a draft order for each supplier. */
  const buildOrders = async (lines: BuildLine[]): Promise<boolean> => {
    if (building.current || lines.length === 0) return false;
    building.current = true;
    setBuildError(null);
    setBuild({ total: lines.length, done: 0 });
    // Keeps a phone's screen on, because the check stops when it sleeps.
    const awake = await navigator.wakeLock?.request('screen').catch(() => null);
    try {
      const fresh = lines.filter((l) => !l.item && l.newItem);
      const fallback = data.categories.find((c) => c.code === '12') ?? data.categories[0];
      const added = fresh.length
        ? await data.addItems(
            fresh.map(({ newItem: n, quantity }) => ({
              name: n!.name.trim(),
              manufacturer: n!.manufacturer,
              model_sku: n!.sku,
              category_id: (data.categories.find((c) => c.code === n!.category_code) ?? fallback).id,
              estimated_unit_price: n!.estimated_price !== null && n!.estimated_price >= 0 ? n!.estimated_price : null,
              is_consumable: n!.is_consumable,
              required_qty: quantity,
              priority: 'important' as const,
            }))
          )
        : [];
      const wanted: Wanted[] = [
        ...lines.flatMap((l) => (l.item ? [{ item: l.item, quantity: l.quantity }] : [])),
        ...added.map((item) => ({ item, quantity: item.required_qty })),
      ];

      const found = new Map<string, PriceResult['items'][number]>();
      const batches: Wanted[][] = [];
      for (let i = 0; i < wanted.length; i += EACH_CALL) batches.push(wanted.slice(i, i + EACH_CALL));
      let problem: string | null = null;
      const worker = async () => {
        for (let batch = batches.shift(); batch && !problem; batch = batches.shift()) {
          const now = batch;
          try {
            const result = await findPrices({
              items: now.map((w, n) => ({
                n: n + 1,
                name: w.item.name,
                description: w.item.description,
                manufacturer: w.item.manufacturer,
                sku: w.item.model_sku,
                quantity: w.quantity,
                estimated_price: knownPrice(w.item),
              })),
              suppliers: suppliers(),
            });
            result.items.forEach((r) => now[r.n - 1] && found.set(now[r.n - 1].item.id, r));
          } catch (err) {
            problem = errorMessage(err);
          }
          setBuild((b) => b && { ...b, done: b.done + now.length });
        }
      };
      await Promise.all(Array.from({ length: AT_THE_SAME_TIME }, worker));
      if (found.size === 0) throw new Error(problem ?? 'Sam found nothing. Try again.');

      const drafts = buildDrafts(wanted, found, data.suppliers, new Date().toISOString());
      await data.saveDrafts(drafts);
      if (problem) setBuildError(`Only ${found.size} of ${wanted.length} prices were checked. ${problem}`);
      say('success', `${drafts.length} draft ${drafts.length === 1 ? 'order' : 'orders'} ready to check`);
      return true;
    } catch (err) {
      setBuildError(errorMessage(err));
      return false;
    } finally {
      building.current = false;
      setBuild(null);
      void awake?.release().catch(() => undefined);
    }
  };

  /** Looks again for one line on a draft. */
  const recheck = async (lineId: string) => {
    const line = data.orderLines.find((l) => l.id === lineId);
    const item = data.items.find((i) => i.id === line?.item_id);
    if (!line || !item) return;
    setChecking(lineId);
    try {
      const result = await findPrices({
        items: [{ n: 1, name: item.name, description: item.description, manufacturer: item.manufacturer, sku: item.model_sku, quantity: line.quantity, estimated_price: knownPrice(item) }],
        suppliers: suppliers(),
      });
      const offers = result.items[0]?.offers ?? [];
      await data.updateOrderLine(lineId, { offers, checked_at: new Date().toISOString(), ...(offers.length ? {} : { note: result.items[0]?.note || 'Sam found no price for this.' }) });
      say('success', offers.length ? 'New prices found. Choose one on the line.' : 'No prices found');
    } catch (err) {
      say('error', errorMessage(err));
    } finally {
      setChecking(null);
    }
  };

  return {
    messages,
    asking,
    askError,
    build,
    buildError,
    checking,
    ask,
    buildOrders,
    recheck,
    dismissBuildError: () => setBuildError(null),
    clearChat: () => {
      setMessages([]);
      setAskError(null);
    },
    inDrafts: countInDrafts(data.orders, data.orderLines),
  };
}

export type Sam = ReturnType<typeof useSam>;
