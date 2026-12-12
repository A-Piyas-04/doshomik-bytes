"""
Builds en-links.txt: for each common English word, the words WordNet links it to in one step.

Paper search widens a query word with the collection's words nearest in meaning by the embedding
model, but e5 scores single words close together whatever they mean ("delivery" ~ "shipping"
0.889, ~ "carry" 0.885, ~ "deep" 0.876). A word below the model's sure threshold is kept only when
WordNet also relates the two within two steps (search-index.ts, `lexicallyLinked`): the model
supplies the sense, WordNet the relation, and neither alone is enough.

One step: the other words of each sense (synonyms), the senses just above and below it (hypernyms,
hyponyms, instances), derivationally related forms ("deliver" / "delivery"), similar adjectives
and "see also". Only single words of en-words.txt are kept, in their base form (search looks up a
plural through its word family).

Run once, offline; the output is committed:

    python -I build-links.py <wordnet dict dir> [out]

    wordnet dict dir  data.noun, data.verb, data.adj (Princeton WordNet 3.0, e.g. NLTK's wordnet.zip)
"""

import sys
from collections import defaultdict
from pathlib import Path

HERE = Path(__file__).resolve().parent
RELATIONS = {'@', '@i', '~', '~i', '+', '&', '^'}

NOTICE = """# WordNet 3.0 Copyright 2006 by Princeton University. All rights reserved.
# THIS SOFTWARE AND DATABASE IS PROVIDED "AS IS" AND PRINCETON UNIVERSITY MAKES NO REPRESENTATIONS OR
# WARRANTIES, EXPRESS OR IMPLIED. BY WAY OF EXAMPLE, BUT NOT LIMITATION, PRINCETON UNIVERSITY MAKES NO
# REPRESENTATIONS OR WARRANTIES OF MERCHANTABILITY OR FITNESS FOR ANY PARTICULAR PURPOSE OR THAT THE USE OF
# THE LICENSED SOFTWARE, DATABASE OR DOCUMENTATION WILL NOT INFRINGE ANY THIRD PARTY PATENTS, COPYRIGHTS,
# TRADEMARKS OR OTHER RIGHTS. (Full licence: https://wordnet.princeton.edu/license-and-commercial-use)
# Derived from WordNet 3.0 by build-links.py: each line is a word, then the words linked to it in one step."""


def main() -> None:
    root = Path(sys.argv[1])
    out = Path(sys.argv[2]) if len(sys.argv) > 2 else HERE / 'en-links.txt'
    ranked = (HERE / 'en-words.txt').read_text(encoding='utf-8').split()
    vocab = set(ranked)

    synsets: dict[tuple[str, str], tuple[list[str], list[tuple[str, str]]]] = {}
    for pos, name in [('n', 'noun'), ('v', 'verb'), ('a', 'adj')]:
        for line in (root / f'data.{name}').read_text(encoding='latin-1').splitlines():
            if line.startswith('  '):
                continue  # the licence header
            head = line.split(' | ')[0].split()
            offset, count = head[0], int(head[3], 16)
            lemmas = [head[4 + 2 * i].lower().split('(')[0] for i in range(count)]
            i = 4 + 2 * count
            links = []
            for _ in range(int(head[i])):
                symbol, target, target_pos = head[i + 1:i + 4]
                i += 4
                if symbol in RELATIONS:
                    links.append(('a' if target_pos == 's' else target_pos, target))
            synsets[(pos, offset)] = (lemmas, links)

    senses = defaultdict(list)
    for key, (lemmas, _) in synsets.items():
        for lemma in lemmas:
            senses[lemma].append(key)

    lines = []
    for word in ranked:
        if len(word) < 3:
            continue
        linked = set()
        for key in senses.get(word, []):
            lemmas, links = synsets[key]
            linked.update(lemmas)
            for target in links:
                linked.update(synsets.get(target, ([], []))[0])
        linked = sorted(w for w in linked if w != word and w in vocab and w.isalpha() and len(w) >= 3)
        if linked:
            lines.append(f'{word} {" ".join(linked)}')
    out.write_text(NOTICE + '\n' + '\n'.join(lines) + '\n', encoding='utf-8')
    print(f'{len(lines)} words written to {out}', file=sys.stderr)


if __name__ == '__main__':
    main()
