/**
 * Shows how paper search understands and ranks a set of queries against the current database, with
 * the model's raw scores: the evidence behind the thresholds in modules/search/papers/paper-search.ts.
 *
 *   pnpm search:calibrate                 the built-in query set
 *   pnpm search:calibrate "your query"    one query
 *
 * Read-only. Needs the vectors (`pnpm search:index`).
 */
import { db } from '../db';
import { providers } from '../providers';
import { searchPapers, suggestPapers } from '../modules/search/papers/paper-search';
import { getSearchIndex, nearestTerms, paperScores } from '../modules/search/papers/search-index';
import { lexicallyLinked } from '../modules/search/papers/links';
import { contentWords } from '../modules/search/papers/text';

const QUERIES = process.argv.slice(2).length
  ? process.argv.slice(2)
  : [
      'attention',
      'atention is all you need',
      'transfomer',
      'how do computers recognise pictures',
      'converting english to french',
      'stop the model memorising training data',
      'gradient descent that adapts step size',
      'word vectors',
      'cnn',
      'delivery',
      'shep',
      'banana bread recipe',
      'ছবি চেনা',
      'অনুবাদ',
      'মনযোগ',
      'neuralnetwork',
      'vasvani',
    ];

const index = await getSearchIndex();
const embedder = providers.embedder;
console.log(`papers ${index.papers.size}, words ${index.words.size}, vectors: ${index.model ?? 'none'}`);

for (const q of QUERIES) {
  const result = await searchPapers(0, { q }, { limit: 10 });
  const info = result.query;
  console.log(`\n=== ${q}`);
  if (info.corrected) console.log(`  corrected → ${info.corrected}`);
  if (info.did_you_mean) console.log(`  did you mean → ${info.did_you_mean}`);
  if (info.related.length) console.log(`  related: ${info.related.map((r) => `${r.term} (${r.source} of ${r.from})`).join(', ')}`);
  if (embedder && index.model) {
    const text = info.corrected ?? q;
    const [vector, ...wordVectors] = await embedder.embed([text, ...contentWords(text)], 'query');
    const all = paperScores(index, vector!);
    const mean = all.reduce((sum, s) => sum + s.score, 0) / Math.max(all.length, 1);
    console.log(`  meaning (mean ${mean.toFixed(3)}): ${all.slice(0, 4).map((s) => `${s.score.toFixed(3)} ${index.papers.get(s.paperId)!.title.slice(0, 28)}`).join(' | ')}`);
    contentWords(text).forEach((word, i) => {
      // Score, standard deviations above the vocabulary's mean, and + when WordNet relates the two.
      const near = nearestTerms(index, wordVectors[i]!, { floor: 0, z: 0, limit: 12 });
      console.log(`  near "${word}": ${near.map((n) => `${n.word} ${n.score.toFixed(3)}/${n.z.toFixed(1)}${lexicallyLinked(word, n.word) ? '+' : ''}`).join(', ')}`);
    });
  }
  result.items.forEach((item, i) => console.log(`  ${i + 1}. [${item.match.kind}] ${item.title}  {${item.match.highlight.join(', ')}}`));
  if (!result.items.length) console.log('  (no results)');
  const suggestions = await suggestPapers(q.slice(0, Math.max(2, q.length - 2)));
  console.log(`  suggest "${q.slice(0, Math.max(2, q.length - 2))}": ${suggestions.completions.map((c) => `${c.text} (${c.kind})`).join(' · ')}${suggestions.papers.length ? ` | papers: ${suggestions.papers.map((p) => p.title.slice(0, 30)).join('; ')}` : ''}`);
}

await db.destroy();
