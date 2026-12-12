import pino from 'pino';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { resetSearchIndex } from '../src/modules/search/papers/search-index';
import { minimumShouldMatch } from '../src/modules/search/papers/paper-search';
import { editCost, SpellChecker } from '../src/modules/search/papers/spell';
import { lexicallyLinked } from '../src/modules/search/papers/links';
import { familyKeys, sameFamily, spellingVariants, tokenize } from '../src/modules/search/papers/text';
import { providers, type Embedder } from '../src/providers';
import { LocalEmbedder } from '../src/providers/embedder';
import { db } from '../src/db';
import { embedDuePapers, embedTerms, forgetFailedPapers } from '../src/worker/search';
import { call, createUser, useTestApp, type TestUser } from './helpers';

const ctx = useTestApp();
const silent = pino({ level: 'silent' });

async function ok(user: TestUser, method: string, url: string, payload?: object) {
  const result = await call(ctx.app, user, method, url, payload);
  expect(result.status, JSON.stringify(result.body)).toBeLessThan(300);
  return result.body;
}

// ---------- A stand-in for the embedding model ----------

/**
 * Words of one concept share a dimension, so their texts are close; every other word gets its own
 * dimension. Like e5, every vector also leans on one shared direction, so unrelated texts still
 * score about 0.64 and related ones 0.85 to 1: the same shape the real thresholds are tuned for.
 */
const CONCEPTS: Record<string, string[]> = {
  logistics: ['delivery', 'deliver', 'delivered', 'deliveries', 'shipping', 'shipment', 'shipments', 'courier', 'parcel', 'parcels', 'freight'],
  vision: ['image', 'images', 'picture', 'pictures', 'photo', 'photos', 'vision', 'ছবি'],
  language: ['translation', 'translate', 'অনুবাদ', 'language'],
};
const DIM = 512;
const conceptOf = new Map(Object.entries(CONCEPTS).flatMap(([concept, words]) => words.map((w) => [w, concept] as const)));
// Dimension 0 is the shared direction; each concept, and each word outside one, gets its own.
const slots = new Map<string, number>();
const slot = (key: string) => {
  if (!slots.has(key)) slots.set(key, 1 + (slots.size % (DIM - 1)));
  return slots.get(key)!;
};

class ConceptEmbedder implements Embedder {
  readonly model = 'test/concepts@1';
  calls = 0;
  async embed(texts: string[]): Promise<Float32Array[]> {
    this.calls++;
    return texts.map((text) => {
      const topic = new Float32Array(DIM);
      for (const word of tokenize(text)) topic[slot(conceptOf.has(word) ? `concept:${conceptOf.get(word)}` : word)]! += 1;
      const norm = Math.hypot(...topic) || 1;
      const vector = new Float32Array(DIM);
      vector[0] = 0.8; // the shared direction
      for (let i = 1; i < DIM; i++) vector[i] = (0.6 * topic[i]!) / norm;
      return vector;
    });
  }
}

// ---------- The collection ----------

interface Fixture {
  admin: TestUser;
  user: TestUser;
  ids: Record<'drones' | 'ports' | 'resnet' | 'translation' | 'draft', string>;
}

async function seed(): Promise<Fixture> {
  const admin = await createUser(ctx.app, 'staff', { role: 'admin' });
  const user = await createUser(ctx.app, 'reader');
  await ok(admin, 'POST', '/v1/admin/fields', { name: 'Logistics', position: 1 });
  await ok(admin, 'POST', '/v1/admin/fields', { name: 'Computer Vision', position: 2 });
  const paper = async (field: string, title: string, questions: string[], idea: string, results: string, publish = true) => {
    const created = await ok(admin, 'POST', '/v1/admin/papers', {
      field,
      title,
      authors: 'Ada Lovelace, Grace Hopper',
      paper_url: `https://example.com/${encodeURIComponent(title)}`,
      research_questions: questions,
      main_idea: idea,
      results,
    });
    if (publish) await ok(admin, 'PUT', `/v1/admin/papers/${created.id}/status`, { status: 'published' });
    return created.id as string;
  };
  const ids = {
    drones: await paper('logistics', 'Last-mile parcel shipping with drones', ['Can drones carry parcels across a city?'], 'A courier network of small drones.', 'Shipping times fell by half.'),
    ports: await paper('logistics', 'Freight shipment scheduling in busy ports', ['How should a port order its freight?'], 'Scheduling every shipment as one optimisation.', 'Ships waited less.'),
    resnet: await paper('computer-vision', 'Deep residual learning for image recognition', ['How deep can an image classifier go?'], 'Residual connections make very deep networks trainable.', 'Better accuracy on photos.'),
    translation: await paper('computer-vision', 'Attention for neural machine translation', ['Can attention alone translate sentences?'], 'Attention replaces recurrence for translation.', 'Faster to train.'),
    draft: await paper('logistics', 'Unpublished courier routing draft', ['Is this visible?'], 'A delivery draft nobody should see.', 'None.', false),
  };
  return { admin, user, ids };
}

async function indexAll(embedder: Embedder) {
  while ((await embedDuePapers(embedder, silent)) > 0);
  while ((await embedTerms(embedder, silent)) > 0);
}

const titles = (body: { items: { title: string }[] }) => body.items.map((item) => item.title);
const search = (user: TestUser, params: Record<string, string>) => ok(user, 'GET', `/v1/papers/search?${new URLSearchParams(params)}`);

let previous: Embedder | null;
beforeEach(() => {
  previous = providers.embedder;
  resetSearchIndex();
  forgetFailedPapers();
});
afterEach(() => {
  providers.embedder = previous;
});

// ---------- Pieces ----------

describe('paper search text, spelling and word families', () => {
  it('cuts English and Bangla into normalised words', () => {
    expect(tokenize('Café BERT: Pre-training — নিউরাল নেটওয়ার্ক। GPT-3')).toEqual(['cafe', 'bert', 'pre', 'training', 'নিউরাল', 'নেটওয়ার্ক', 'gpt', '3']);
  });

  it('charges less for the slips people make', () => {
    expect(editCost('shep', 'ship')).toBe(0.6); // a vowel for a vowel
    expect(editCost('shep', 'sheep')).toBe(0.5); // a doubled letter
    expect(editCost('netwrok', 'network')).toBe(0.7); // two letters swapped
    expect(editCost('অনুবাধ', 'অনুবাদ')).toBe(1);
    expect(editCost('নিউরাল', 'নিউরল')).toBe(1);
    expect(editCost('banana', 'network', 2)).toBe(Infinity);
  });

  it('corrects typos, preferring the collection, and leaves known and technical words alone', () => {
    const spell = new SpellChecker(new Map([['attention', 2], ['transformer', 3], ['ship', 1], ['neural', 2], ['network', 2], ['অনুবাদ', 1]]));
    expect(spell.suggest('shep')[0]).toMatchObject({ word: 'ship', inCollection: true });
    expect(spell.suggest('atention')[0]!.word).toBe('attention');
    expect(spell.suggest('transfomer')[0]!.word).toBe('transformer');
    expect(spell.suggest('অনুবাধ')[0]!.word).toBe('অনুবাদ');
    expect(spell.suggest('delivry')[0]!.word).toBe('delivery'); // a common word the collection lacks
    expect(spell.split('neuralnetwork')).toEqual(['neural', 'network']);
    for (const word of ['relu', 'softmax', 'recognise', 'colour', 'optimisation']) expect(spell.isKnown(word), word).toBe(true);
  });

  it('knows word families and British spellings', () => {
    expect(sameFamily('delivery', 'deliver')).toBe(true);
    expect(sameFamily('delivery', 'deliveries')).toBe(true);
    expect(sameFamily('ship', 'shipping')).toBe(true);
    expect(sameFamily('ship', 'shipment')).toBe(true);
    expect(sameFamily('model', 'modelling')).toBe(true);
    expect(sameFamily('general', 'generation')).toBe(false);
    expect(sameFamily('ship', 'shop')).toBe(false);
    expect(familyKeys('generated').has('generate')).toBe(true);
    expect(spellingVariants('recognise')).toContain('recognize');
    expect(spellingVariants('optimization')).toContain('optimisation');
    expect(spellingVariants('modelling')).toContain('modeling');
  });

  it('relates words through WordNet, in any of their forms', () => {
    expect(lexicallyLinked('delivery', 'shipping')).toBe(true); // delivery → transport ← shipping
    expect(lexicallyLinked('delivery', 'shipment')).toBe(true); // delivery → consignment ← shipment
    expect(lexicallyLinked('pictures', 'images')).toBe(true);
    expect(lexicallyLinked('recognise', 'recognition')).toBe(true);
    expect(lexicallyLinked('delivery', 'deep')).toBe(false);
    expect(lexicallyLinked('sheep', 'word')).toBe(false);
    expect(lexicallyLinked('attention', 'towards')).toBe(false);
  });

  it('needs half of a long query to match', () => {
    expect([1, 2, 3, 4, 5].map(minimumShouldMatch)).toEqual([1, 1, 2, 2, 3]);
  });
});

// ---------- The endpoints ----------

describe('GET /v1/papers/search', () => {
  it('finds papers by meaning and names the related words it also searched', async () => {
    const embedder = new ConceptEmbedder();
    providers.embedder = embedder;
    const { user, ids } = await seed();
    await indexAll(embedder);

    const result = await search(user, { q: 'delivery' });
    // Neither paper says "delivery": one ships parcels, the other schedules freight shipments.
    expect(result.items.map((i: { id: string }) => i.id).sort()).toEqual([ids.drones, ids.ports].sort());
    expect(result.query).toMatchObject({ text: 'delivery', corrected: null, semantic: true });
    // Synonyms first, then the model's nearest words; each one a word the collection uses.
    const related = result.query.related as { term: string; from: string; source: string }[];
    expect(related.slice(0, 4)).toEqual([
      { term: 'shipping', from: 'delivery', source: 'synonym' },
      { term: 'shipment', from: 'delivery', source: 'synonym' },
      { term: 'courier', from: 'delivery', source: 'synonym' },
      { term: 'parcel', from: 'delivery', source: 'synonym' },
    ]);
    expect(related.find((r) => r.source === 'meaning')).toMatchObject({ term: 'parcels', from: 'delivery' });
    for (const r of related) expect([...CONCEPTS.logistics!, 'logistics']).toContain(r.term);
    for (const item of result.items) {
      expect(item.match.kind).not.toBe('exact');
      expect(item.match.highlight.length).toBeGreaterThan(0);
    }
    // The draft also talks about delivery, but it isn't published.
    expect(result.items.map((i: { id: string }) => i.id)).not.toContain(ids.draft);
    // Bangla finds English papers through meaning.
    expect(titles(await search(user, { q: 'ছবি' }))).toContain('Deep residual learning for image recognition');
  });

  it('drops a paper archived after it was indexed, at once, from results and suggestions', async () => {
    const embedder = new ConceptEmbedder();
    providers.embedder = embedder;
    const { admin, user, ids } = await seed();
    await indexAll(embedder);
    expect((await ok(user, 'GET', '/v1/papers/search/suggest?q=last-mile')).papers.map((p: { id: string }) => p.id)).toEqual([ids.drones]);

    // The in-memory index still holds its vectors; every answer is checked against the database.
    await ok(admin, 'PUT', `/v1/admin/papers/${ids.drones}/status`, { status: 'archived' });
    expect((await search(user, { q: 'delivery' })).items.map((i: { id: string }) => i.id)).toEqual([ids.ports]);
    expect((await search(user, { q: 'drones' })).items).toEqual([]);
    expect((await ok(user, 'GET', '/v1/papers/search/suggest?q=last-mile')).papers).toEqual([]);
  });

  it('keeps indexing when one paper cannot be embedded, and tries that one again later', async () => {
    class Flaky extends ConceptEmbedder {
      broken = true;
      override async embed(texts: string[]) {
        if (this.broken && texts.some((t) => t.includes('Freight shipment'))) throw new Error('model failed');
        return super.embed(texts);
      }
    }
    const embedder = new Flaky();
    providers.embedder = embedder;
    await seed();
    await indexAll(embedder);
    const embedded = async () => (await db.selectFrom('paper_search_docs').select('paper_id').execute()).length;
    expect(await embedded()).toBe(3); // every published paper but the ports one
    expect((await db.selectFrom('search_terms').select('term').execute()).length).toBeGreaterThan(0);

    embedder.broken = false;
    await indexAll(embedder);
    expect(await embedded()).toBe(3); // still waiting out its retry delay
    forgetFailedPapers();
    await indexAll(embedder);
    expect(await embedded()).toBe(4);
  });

  it('corrects a typo that finds nothing, can search the typo instead, and suggests one that does find something', async () => {
    const { user, ids } = await seed();

    const typo = await search(user, { q: 'shiping' });
    expect(typo.query).toMatchObject({ original: 'shiping', corrected: 'shipping', text: 'shipping', did_you_mean: null });
    expect(typo.items[0].id).toBe(ids.drones);

    const asTyped = await search(user, { q: 'shiping', exact: 'true' });
    expect(asTyped.query.corrected).toBeNull();
    expect(asTyped.items).toEqual([]);

    // "parsel" finds nothing as typed; a run-together pair is split.
    expect((await search(user, { q: 'parsel' })).query.corrected).toBe('parcel');
    expect((await search(user, { q: 'imagerecognition' })).query.corrected).toBe('image recognition');
  });

  it('works without the model, widens words with their family and acronyms, and honours exclusions and the area', async () => {
    providers.embedder = null;
    const { user, ids } = await seed();

    const family = await search(user, { q: 'shipments' });
    expect(family.query.semantic).toBe(false);
    expect(family.items.map((i: { id: string }) => i.id).sort()).toEqual([ids.drones, ids.ports].sort());

    // Synonyms need no model: "deliveries" → delivery → shipping, shipment, courier…
    const synonyms = await search(user, { q: 'deliveries' });
    expect(synonyms.items.map((i: { id: string }) => i.id).sort()).toEqual([ids.drones, ids.ports].sort());
    expect(synonyms.query.related.filter((r: { source: string }) => r.source === 'synonym').map((r: { term: string }) => r.term)).toContain('shipment');

    expect(titles(await search(user, { q: 'nmt' }))).toEqual(['Attention for neural machine translation']);
    expect(titles(await search(user, { q: 'shipping -drones' }))).toEqual(['Freight shipment scheduling in busy ports']);
    expect(titles(await search(user, { q: 'learning', field: 'logistics' }))).toEqual([]);
    expect(titles(await search(user, { q: 'resid' }))).toEqual(['Deep residual learning for image recognition']);
  });

  it('pages through one ranking with a cursor, even when the collection changes between pages', async () => {
    const { admin, user, ids } = await seed();
    const first = await search(user, { q: 'ada lovelace', limit: '3' });
    expect(first.items).toHaveLength(3);
    // A fifth paper by the same authors is published (the index is rebuilt) before "load more".
    await ok(admin, 'PUT', `/v1/admin/papers/${ids.draft}/status`, { status: 'published' });
    const second = await search(user, { q: 'ada lovelace', limit: '3', cursor: first.next_cursor });
    expect(second.items).toHaveLength(1);
    expect(second.next_cursor).toBeNull();
    expect(new Set([...titles(first), ...titles(second)]).size).toBe(4);
    // A new search sees it.
    expect((await search(user, { q: 'ada lovelace', limit: '10' })).items).toHaveLength(5);
    expect((await call(ctx.app, user, 'GET', '/v1/papers/search?q=x&cursor=nonsense')).status).toBe(400);
    expect((await call(ctx.app, user, 'GET', '/v1/papers/search?q=')).status).toBe(400);
  });

  it('is what the Explore search uses for papers', async () => {
    const { user } = await seed();
    expect(titles({ items: (await ok(user, 'GET', '/v1/search?q=shiping&type=papers')).papers })).toContain('Last-mile parcel shipping with drones');
  });
});

describe('GET /v1/papers/search/suggest', () => {
  it('completes phrases, fixes typos while typing, and offers matching papers', async () => {
    const { user, ids } = await seed();

    const partial = await ok(user, 'GET', '/v1/papers/search/suggest?q=residual%20le');
    expect(partial.completions[0]).toEqual({ text: 'residual learning', kind: 'phrase' });
    expect(partial.papers).toEqual([{ id: ids.resnet, title: 'Deep residual learning for image recognition', field: { slug: 'computer-vision', name: 'Computer Vision' } }]);
    expect(partial.correction).toBeNull();

    const typo = await ok(user, 'GET', '/v1/papers/search/suggest?q=frieght%20sch');
    expect(typo.correction).toBe('freight scheduling');
    expect(typo.completions[0]).toEqual({ text: 'freight scheduling', kind: 'correction' });
    expect(typo.papers.map((p: { id: string }) => p.id)).toEqual([ids.ports]);

    // A trailing space finishes the last word: phrases go on after it, and a typo in it is corrected.
    const finished = await ok(user, 'GET', '/v1/papers/search/suggest?q=residual%20');
    expect(finished.completions.length).toBeGreaterThan(0);
    for (const c of finished.completions) expect(c.text).toMatch(/^residual \S/);
    const finishedTypo = await ok(user, 'GET', '/v1/papers/search/suggest?q=frieght%20');
    expect(finishedTypo.correction).toBe('freight');
    expect(finishedTypo.completions.slice(0, 2)).toEqual([
      { text: 'freight', kind: 'correction' },
      { text: 'freight shipment scheduling in busy ports', kind: 'phrase' },
    ]);

    // A drafted paper is never suggested.
    expect((await ok(user, 'GET', '/v1/papers/search/suggest?q=unpublished')).papers).toEqual([]);
    expect((await call(ctx.app, user, 'GET', '/v1/papers/search/suggest?q=a')).status).toBe(400);
  });
});

// The real model (about 120 MB): run with SEARCH_TEST_REAL_MODEL=1 once it is in SEARCH_MODEL_DIR (`pnpm search:model`).
describe.runIf(process.env.SEARCH_TEST_REAL_MODEL === '1')('with the real embedding model', () => {
  it('relates delivery to shipping, and Bangla to English', { timeout: 120_000 }, async () => {
    const embedder = new LocalEmbedder();
    providers.embedder = embedder;
    const { user, ids } = await seed();
    await indexAll(embedder);

    const result = await search(user, { q: 'delivery' });
    expect(result.items.map((i: { id: string }) => i.id)).toEqual(expect.arrayContaining([ids.drones, ids.ports]));
    expect(result.items.map((i: { id: string }) => i.id)).not.toContain(ids.resnet);
    expect(titles(await search(user, { q: 'how do computers recognise pictures' }))[0]).toBe('Deep residual learning for image recognition');
    expect(titles(await search(user, { q: 'অনুবাদ' }))[0]).toBe('Attention for neural machine translation');
  });
});
