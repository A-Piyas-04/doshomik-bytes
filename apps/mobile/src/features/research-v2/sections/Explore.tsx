import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useTopics } from '@/api/learn';
import { useArea, useWashBlock } from '@/theme/area';
import { useColors } from '@/theme/theme';
import { layout, radius, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { SectionLabel, SectionTitle } from '@/ui/Bits';
import { ChipRow, type ChipOption } from '@/ui/Chips';
import { IconButton } from '@/ui/IconButton';
import { ArrowLeft, ArrowRight, Compass, MagnifyingGlass, X } from '@/ui/icons';
import { RaisedTap } from '@/ui/Raised';
import { EmptyState } from '@/ui/States';
import { AreaGlyph } from '../../fields';
import { FollowChip, RxPaperCard, Shelf, useDomainName, useTopicNames } from '../components';
import { useRxCatalog } from '../data';
import { APPLICATIONS, DIFFICULTIES, DOMAINS, type Application, type Difficulty, type Domain, type RxPaper } from '../model';
import { rxGo } from '../nav';
import { explore, related } from '../recommend';
import { useRx } from '../store';
import { useRxT, type RxKey } from '../strings';

const ANY = 'any' as const;

/**
 * Explore: active exploration. One search box over the whole collection, domain tiles to browse
 * (a domain opens in place: its topics, each followable, and its papers), and difficulty and
 * application filters. Browsing a domain never requires following it.
 */
export function ExploreSection({ focusSignal }: { focusSignal: number }) {
  const t = useRxT();
  const colors = useColors();
  const catalog = useRxCatalog();
  const topicName = useTopicNames();
  const domainName = useDomainName();
  const history = useRx((s) => s.history);
  const [q, setQ] = useState('');
  const [domain, setDomain] = useState<Domain | null>(null);
  const [difficulty, setDifficulty] = useState<Difficulty | typeof ANY>(ANY);
  const [application, setApplication] = useState<Application | typeof ANY>(ANY);
  const input = useRef<ComponentRef<typeof TextInput>>(null);

  // The header's search glyph lands here with the keyboard up.
  useEffect(() => {
    if (focusSignal > 0) input.current?.focus();
  }, [focusSignal]);

  const results = useMemo(
    () => explore(catalog.papers, { q, domain, difficulty: difficulty === ANY ? null : difficulty, application: application === ANY ? null : application }, topicName),
    [catalog.papers, q, domain, difficulty, application, topicName],
  );
  const filtering = q.trim().length > 0 || domain !== null || difficulty !== ANY || application !== ANY;

  // "Related to what you read": papers sharing topics with the last few you opened.
  const relatedToReading = useMemo(() => {
    const recent = history.slice(0, 3).map((h) => catalog.byKey.get(h.key)).filter(Boolean) as RxPaper[];
    const seen = new Set(history.map((h) => h.key));
    const out: RxPaper[] = [];
    for (const paper of recent) for (const r of related(paper, catalog.papers, 4)) if (!seen.has(r.key) && !out.includes(r)) out.push(r);
    return out.slice(0, 8);
  }, [history, catalog.byKey, catalog.papers]);

  const difficultyOptions: ChipOption<Difficulty | typeof ANY>[] = [{ value: ANY, label: t('rx.all') }, ...DIFFICULTIES.map((d) => ({ value: d, label: t(`rx.diff.${d}` as RxKey) }))];
  const applicationOptions: ChipOption<Application | typeof ANY>[] = [{ value: ANY, label: t('rx.all') }, ...APPLICATIONS.map((a) => ({ value: a, label: t(`rx.app.${a}` as RxKey) }))];

  return (
    <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
      <View style={[styles.search, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <MagnifyingGlass size={18} color={colors.textSecondary} />
        <TextInput
          ref={input}
          value={q}
          onChangeText={setQ}
          placeholder={t('rx.searchPlaceholder')}
          placeholderTextColor={colors.textTertiary}
          returnKeyType="search"
          accessibilityLabel={t('rx.search')}
          style={[styles.input, { color: colors.text }]}
        />
        {q ? <IconButton icon={X} size={18} label={t('rx.clear')} onPress={() => setQ('')} /> : null}
      </View>

      {domain ? <DomainHead domain={domain} name={domainName(domain, catalog.papers.find((p) => p.domain === domain)?.domainName)} onBack={() => setDomain(null)} /> : null}

      {!domain && !q.trim() ? (
        <>
          <SectionTitle icon={Compass} color={colors.accent} title={t('rx.browse')} />
          <View style={styles.grid}>
            {DOMAINS.map((slug) => (
              <DomainTile
                key={slug}
                slug={slug}
                name={domainName(slug, catalog.papers.find((p) => p.domain === slug)?.domainName)}
                count={catalog.papers.filter((p) => p.domain === slug).length}
                onPress={() => setDomain(slug)}
              />
            ))}
          </View>
        </>
      ) : null}

      <SectionLabel label={t('rx.difficulty')} />
      <ChipRow options={difficultyOptions} value={difficulty} onChange={setDifficulty} style={styles.chips} />
      <SectionLabel label={t('rx.applications')} />
      <ChipRow options={applicationOptions} value={application} onChange={setApplication} style={styles.chips} />

      {!filtering && relatedToReading.length ? (
        <>
          <SectionTitle icon={ArrowRight} color={colors.accent} title={t('rx.relatedToReading')} />
          <Shelf>
            {relatedToReading.map((p) => (
              <RxPaperCard key={p.key} paper={p} variant="rail" onOpen={rxGo.paper} />
            ))}
          </Shelf>
        </>
      ) : null}

      <SectionLabel label={results.length === 1 ? t('rx.resultOne') : t('rx.results', { n: results.length })} style={styles.count} />
      {results.length ? (
        <View style={styles.list}>
          {results.map((p) => (
            <RxPaperCard key={p.key} paper={p} onOpen={rxGo.paper} />
          ))}
        </View>
      ) : (
        <EmptyState icon={MagnifyingGlass} message={t('rx.noResults')} />
      )}
    </ScrollView>
  );
}

function DomainTile({ slug, name, count, onPress }: { slug: string; name: string; count: number; onPress: () => void }) {
  const area = useArea(slug);
  const { face, edge } = useWashBlock()(area.solid);
  const t = useRxT();
  return (
    <RaisedTap onPress={onPress} face={face} edge={edge} style={styles.tile} accessibilityLabel={name}>
      <AreaGlyph slug={slug} size={24} weight="bold" color={area.ink} />
      <AppText variant="bodyStrong" numberOfLines={2}>
        {name}
      </AppText>
      <AppText variant="caption" tone="textSecondary">
        {t('rx.results', { n: count })}
      </AppText>
    </RaisedTap>
  );
}

/** A domain opened in place: back to all domains, its name, and its topics to follow. */
function DomainHead({ domain, name, onBack }: { domain: Domain; name: string; onBack: () => void }) {
  const t = useRxT();
  const area = useArea(domain);
  const topics = useTopics(domain);
  return (
    <View style={styles.domainHead}>
      <View style={styles.domainTitle}>
        <IconButton icon={ArrowLeft} label={t('rx.allDomains')} onPress={onBack} />
        <AreaGlyph slug={domain} size={22} weight="bold" color={area.ink} />
        <AppText variant="display" style={styles.flex} numberOfLines={2}>
          {name}
        </AppText>
      </View>
      <SectionLabel label={t('rx.topics')} />
      <View style={styles.topicWrap}>
        {(topics.data ?? []).map((topic) => (
          <FollowChip key={topic.slug} slug={topic.slug} name={topic.name} />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: { paddingBottom: space.x5 },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    marginHorizontal: layout.screenPadding,
    marginTop: space.md,
    paddingLeft: space.md,
    height: 44,
    borderRadius: radius.sm,
    borderWidth: 1,
  },
  input: { flex: 1, fontSize: 15, paddingVertical: 0 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md, paddingHorizontal: layout.screenPadding },
  tile: { width: '47%', flexGrow: 1, padding: space.lg, gap: space.xs, minHeight: 112 },
  chips: { flexGrow: 0 },
  count: { paddingTop: space.xl },
  list: { gap: space.md },
  domainHead: { paddingTop: space.sm },
  domainTitle: { flexDirection: 'row', alignItems: 'center', gap: space.xs, paddingHorizontal: layout.screenPadding - 10 },
  topicWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, paddingHorizontal: layout.screenPadding },
});
