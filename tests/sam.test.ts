import { describe, expect, it } from 'vitest';
import type { Offer } from '../src/lib/sam/contract';
import { costPence } from '../src/lib/sam/models';
import { checkOffers } from '../src/lib/sam/offers';
import { buildDrafts, chooseOffers, findSupplier, orderText } from '../src/lib/sam/orders';
import { totalProblem, withVat } from '../src/lib/sam/paperwork';
import { countInDrafts, quantityToBuy } from '../src/lib/sam/workshop';
import type { FitoutItem, FitoutLocationStock, FitoutSupplier } from '../src/types/fitout';

const item = (x: Partial<FitoutItem> = {}) =>
  ({ id: 'a', name: 'Chain tool', status: 'not_acquired', required_qty: 2, owned_qty: 0, ordered_qty: 0, outstanding_qty: 2, estimated_unit_price: 30, actual_unit_price: null, supplier_id: null, supplier_url: null, model_sku: 'CT-1', ...x }) as FitoutItem;
const stock = (hand: number, min: number, reorder = 0, id = 'a') => ({ item_id: id, quantity_on_hand: hand, min_stock_level: min, reorder_qty: reorder }) as FitoutLocationStock;
const offer = (shop: string, price: number, x: Partial<Offer> = {}): Offer => ({ supplier: shop, website: `https://${shop}.example`, product: 'P', sku: null, url: `https://${shop}.example/p`, unit_price: price, stock: 'in_stock', same_product: true, note: null, seen: true, ...x });
const supplier = (x: Partial<FitoutSupplier>) => ({ id: 's1', name: 'Shop A', website: null, ...x }) as FitoutSupplier;

describe('how many to buy', () => {
  it('is what the plan is short of', () => expect(quantityToBuy(item(), [], 0)).toBe(2));
  it('leaves out what is already in a draft', () => expect(quantityToBuy(item(), [], 2)).toBe(0));
  it('refills a place below its minimum by the reorder amount', () => expect(quantityToBuy(item({ owned_qty: 2 }), [stock(1, 5, 10)], 0)).toBe(10));
  it('refills at least to the minimum', () => expect(quantityToBuy(item({ owned_qty: 2 }), [stock(1, 5)], 0)).toBe(4));
  it('takes off what is on its way', () => expect(quantityToBuy(item({ owned_qty: 2, ordered_qty: 4 }), [stock(1, 5)], 0)).toBe(0));
  it('ignores other items and things not needed', () => {
    expect(quantityToBuy(item({ owned_qty: 2 }), [stock(0, 5, 0, 'b')], 0)).toBe(0);
    expect(quantityToBuy(item({ status: 'not_required' }), [stock(0, 5)], 0)).toBe(0);
  });
  it('counts only drafts', () => {
    const orders = [{ id: '1', status: 'draft' }, { id: '2', status: 'placed' }] as never;
    const lines = [{ order_id: '1', item_id: 'a', quantity: 3 }, { order_id: '2', item_id: 'a', quantity: 9 }] as never;
    expect(countInDrafts(orders, lines).get('a')).toBe(3);
  });
});

describe('offers', () => {
  const raw = (url: string | null, unit_price = 10) => {
    const { seen: _seen, ...rest } = offer('x', unit_price, { url });
    return rest;
  };
  it('drops shops the search never saw, and impossible prices', () => {
    expect(checkOffers([raw('https://made-up.example/p')], ['https://real.example/p'])).toEqual([]);
    expect(checkOffers([raw('https://real.example/p', 0)], ['https://real.example/p'])).toEqual([]);
    expect(checkOffers([raw('javascript:alert(1)')], ['https://real.example/p'])).toEqual([]);
    expect(checkOffers([raw(null)], ['https://real.example/p'])).toEqual([]);
  });
  it('marks a page it did not see, on a shop it did', () => {
    expect(checkOffers([raw('https://real.example/other')], ['https://www.real.example/p'])[0].seen).toBe(false);
    expect(checkOffers([raw('https://www.real.example/P/')], ['https://real.example/p?utm_source=openai'])[0].seen).toBe(true);
  });
  it('keeps one offer for each shop', () => expect(checkOffers([raw('https://real.example/a'), raw('https://real.example/b')], ['https://real.example/a'])).toHaveLength(1));
});

describe('choosing shops', () => {
  it('takes the cheapest when the saving beats another delivery', () => {
    const got = chooseOffers([{ quantity: 1, offers: [offer('a', 100), offer('b', 60)] }, { quantity: 1, offers: [offer('a', 20)] }]);
    expect(got.map((o) => o?.supplier)).toEqual(['b', 'a']);
  });
  it('puts a small saving in the same parcel instead', () => {
    const got = chooseOffers([{ quantity: 1, offers: [offer('a', 11), offer('b', 10)] }, { quantity: 1, offers: [offer('a', 20)] }]);
    expect(got.map((o) => o?.supplier)).toEqual(['a', 'a']);
  });
  it('prefers the right product, in stock', () => {
    const got = chooseOffers([{ quantity: 1, offers: [offer('a', 5, { same_product: false }), offer('b', 8, { stock: 'out' }), offer('c', 12)] }]);
    expect(got[0]?.supplier).toBe('c');
  });
  it('copes with nothing found', () => expect(chooseOffers([{ quantity: 1, offers: [] }])).toEqual([null]));
});

describe('drafts', () => {
  it('uses our own supplier record and keeps items with no price apart', () => {
    const own = supplier({ website: 'https://www.a.example' });
    const drafts = buildDrafts(
      [{ item: item(), quantity: 2 }, { item: item({ id: 'b' }), quantity: 1 }],
      new Map([['a', { n: 1, note: null, offers: [offer('a', 25)] }]]),
      [own],
      '2027-01-01T00:00:00Z'
    );
    expect(drafts).toHaveLength(2);
    expect(drafts[0]).toMatchObject({ supplier_id: 's1', supplier_name: 'Shop A', lines: [{ quantity: 2, unit_price: 25, price_source: 'web' }] });
    expect(drafts[1]).toMatchObject({ supplier_id: null, supplier_name: '', lines: [{ unit_price: 30, price_source: 'estimate' }] });
    expect(drafts[1].lines[0].note).toContain('didn’t finish');
  });
  it('warns when a price is far from what was expected', () => {
    const note = (price: number) => buildDrafts([{ item: item(), quantity: 1 }], new Map([['a', { n: 1, note: null, offers: [offer('a', price)] }]]), [], '')[0].lines[0].note;
    expect(note(5)).toContain('£30.00');
    expect(note(25)).toBeNull();
  });
  it('matches a supplier by name or website', () => {
    expect(findSupplier([supplier({})], ' shop a ', null)?.id).toBe('s1');
    expect(findSupplier([supplier({ website: 'https://www.shop.example/uk' })], 'Other', 'https://shop.example')?.id).toBe('s1');
    expect(findSupplier([supplier({})], 'Other', null)).toBeUndefined();
  });
  it('writes the order out without any price', () => {
    const words = orderText(7, [{ name: 'Chain tool', sku: 'CT-1', quantity: 2 }], null);
    expect(words).toContain('2 x Chain tool (CT-1)');
    expect(words).toContain('AV-7');
    expect(words).not.toContain('£');
  });
});

describe('paperwork', () => {
  const paper = { delivery_cost: 5, discount: null, total: 36 };
  it('adds VAT to the penny', () => {
    expect(withVat(10.99, true)).toBe(13.19);
    expect(withVat(10.99, false)).toBe(10.99);
  });
  it('is quiet when the total agrees', () => expect(totalProblem(paper, [{ quantity: 1, unit_price: 25 }], true)).toBeNull());
  it('speaks up when it does not', () => expect(totalProblem(paper, [{ quantity: 2, unit_price: 25 }], true)).toContain('£66.00'));
  it('says nothing when a price is missing', () => expect(totalProblem(paper, [{ quantity: 1, unit_price: null }], true)).toBeNull());
});

it('rounds the cost of an answer up, and charges an unknown model at the dearest rate', () => {
  expect(costPence('gpt-6.2-sol', 20_000, 2_000, 2)).toBe(7);
  expect(costPence('something-new', 1_000_000, 0, 0)).toBe(680);
});
