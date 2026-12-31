import type { Paperwork } from './contract';

const VAT = 1.2;
const round = (n: number) => Math.round(n * 100) / 100;

/** What was really paid for one, with VAT. */
export const withVat = (price: number, addVat: boolean) => round(addVat ? price * VAT : price);

/** Says when the lines don't add up to the printed total, which usually means one was misread. */
export function totalProblem(p: Pick<Paperwork, 'delivery_cost' | 'discount' | 'total'>, lines: Array<{ quantity: number; unit_price: number | null }>, addVat: boolean): string | null {
  if (p.total === null || lines.some((l) => l.unit_price === null)) return null;
  const net = lines.reduce((sum, l) => sum + l.quantity * l.unit_price!, 0) + (p.delivery_cost ?? 0) - Math.abs(p.discount ?? 0);
  const sum = round(addVat ? net * VAT : net);
  // A penny or so on each line is only rounding.
  return Math.abs(sum - p.total) <= 0.02 * Math.max(1, lines.length) + 0.01 ? null : `The lines come to £${sum.toFixed(2)} but the paper says £${p.total.toFixed(2)}. Check the quantities and prices.`;
}

/** Shrinks a photo so it sends quickly on a phone. Returns null if the browser can't open it. */
export async function shrinkPhoto(file: File, longest = 2200): Promise<Blob | null> {
  try {
    const image = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const scale = Math.min(1, longest / Math.max(image.width, image.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(image.width * scale);
    canvas.height = Math.round(image.height * scale);
    canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height);
    image.close();
    return await new Promise((done) => canvas.toBlob(done, 'image/jpeg', 0.85));
  } catch {
    return null;
  }
}

export async function toBase64(blob: Blob): Promise<string> {
  const url = await new Promise<string>((done, fail) => {
    const reader = new FileReader();
    reader.onload = () => done(reader.result as string);
    reader.onerror = () => fail(reader.error);
    reader.readAsDataURL(blob);
  });
  return url.slice(url.indexOf(',') + 1);
}
