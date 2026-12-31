import type { ReactNode } from 'react';

const LINK = /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g;

function withLinks(text: string): ReactNode[] {
  const out: ReactNode[] = [];
  let at = 0;
  for (const m of text.matchAll(LINK)) {
    out.push(text.slice(at, m.index));
    out.push(
      <a key={m.index} href={m[2]} target="_blank" rel="noreferrer" className="underline">
        {m[1]}
      </a>
    );
    at = m.index + m[0].length;
  }
  return [...out, text.slice(at)];
}

/** Sam's words: paragraphs, simple lists and links. Nothing else is turned into HTML. */
export function SamWords({ text }: { text: string }) {
  const lines = text.replace(/\*\*/g, '').split('\n').map((l) => l.trim()).filter(Boolean);
  const blocks: Array<string | string[]> = [];
  lines.forEach((l) => {
    const item = /^[-•*] (.*)/.exec(l)?.[1];
    const last = blocks[blocks.length - 1];
    if (item === undefined) blocks.push(l);
    else if (Array.isArray(last)) last.push(item);
    else blocks.push([item]);
  });
  return (
    <div className="space-y-2 text-sm leading-relaxed break-words">
      {blocks.map((b, i) =>
        Array.isArray(b) ? (
          <ul key={i} className="list-disc pl-5 space-y-1">
            {b.map((t, j) => (
              <li key={j}>{withLinks(t)}</li>
            ))}
          </ul>
        ) : (
          <p key={i}>{withLinks(b)}</p>
        )
      )}
    </div>
  );
}
