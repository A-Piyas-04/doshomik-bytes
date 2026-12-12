import { readFileSync } from 'node:fs';
import { familyKeys, spellingVariants } from './text';

let table: Map<string, Set<string>> | undefined;

function load(): Map<string, Set<string>> {
  if (!table) {
    table = new Map();
    for (const line of readFileSync(new URL('../data/en-links.txt', import.meta.url), 'utf8').split(/\r?\n/)) {
      if (!line || line.startsWith('#')) continue;
      const [word, ...linked] = line.split(' ');
      table.set(word!, new Set(linked));
    }
  }
  return table;
}

/** The base forms WordNet may list a word under: itself, its family's stems ("pictures" → "picture"), its other spelling. */
function forms(word: string): string[] {
  const links = load();
  return [...new Set([word, ...spellingVariants(word), ...familyKeys(word)])].filter((form) => links.has(form));
}

function overlaps(a: Set<string>, b: Set<string>): boolean {
  const [small, large] = a.size <= b.size ? [a, b] : [b, a];
  for (const word of small) if (large.has(word)) return true;
  return false;
}

/**
 * Whether WordNet relates two English words within two steps: one is linked to the other, or both
 * to a third ("delivery" → "consignment" ← "shipment"). Loose on its own (every sense counts, so
 * "delivery" also reaches "speech"); paper search uses it only to confirm a word the embedding
 * model already ranks close (data/build-links.py).
 */
export function lexicallyLinked(a: string, b: string): boolean {
  const links = load();
  const formsB = forms(b);
  for (const fa of forms(a)) {
    const linksA = links.get(fa)!;
    for (const fb of formsB) {
      const linksB = links.get(fb)!;
      if (fa === fb || linksA.has(fb) || linksB.has(fa) || overlaps(linksA, linksB)) return true;
    }
  }
  return false;
}

/** Reads the table now, so the first search doesn't. */
export function loadLexicalLinks(): void {
  load();
}
