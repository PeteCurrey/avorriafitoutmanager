/** The OpenAI models Sam can use, best value first. Prices are pence per million tokens, rounded up. */
export const MODELS = [
  { id: 'gpt-6.2-sol', label: 'GPT-6.2 Sol (the best balance)', read: 170, write: 850 },
  { id: 'gpt-6.3-astra', label: 'GPT-6.3 Astra (the most able, about four times the cost)', read: 680, write: 3400 },
  { id: 'gpt-6.1-terra', label: 'GPT-6.1 Terra (the cheapest, about half the cost)', read: 85, write: 425 },
];
/** OpenAI charges for each web search as well. */
const SEARCH_PENCE = 0.85;

export function costPence(model: string, read: number, written: number, searches: number): number {
  const price = MODELS.find((m) => m.id === model) ?? MODELS[1];
  return Math.ceil((read * price.read + written * price.write) / 1_000_000 + searches * SEARCH_PENCE);
}
