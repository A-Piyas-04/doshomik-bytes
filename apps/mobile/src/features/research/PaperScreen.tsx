import { paperBrief } from '@doshomik/shared/papers';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { runOnJS, useAnimatedRef, useAnimatedScrollHandler, useSharedValue } from 'react-native-reanimated';
import { ApiError } from '@/api/client';
import { useLearnFirst, useToggleSave } from '@/api/research';
import { useComments } from '@/api/social';
import { compactNumber, useLang, useT } from '@/i18n';
import type { Lang } from '@/lib/prefs';
import { copyLink, openExternal, shareLink } from '@/lib/share';
import { useColors, useTheme } from '@/theme/theme';
import { layout, radius, space } from '@/theme/tokens';
import { showActions } from '@/ui/ActionSheet';
import { AppText } from '@/ui/AppText';
import { Tag } from '@/ui/Bits';
import { Button } from '@/ui/Button';
import { IconButton } from '@/ui/IconButton';
import { ArrowUpRight, BookmarkSimple, CaretRight, Code, DotsThree, FilePdf, FileText, LinkGlyph, PaperPlaneTilt, Path, Notebook, PlayCircle, TextAlignLeft, TreeStructure } from '@/ui/icons';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { SegmentedTabs } from '@/ui/SegmentedTabs';
import { Bone, Pulse } from '@/ui/Skeleton';
import { EmptyState, ErrorState } from '@/ui/States';
import { Tap } from '@/ui/Tap';
import { go } from '@/shell/nav';
import { AreaGlyph, fieldName } from '../fields';
import { useArea, useWashBlock } from '@/theme/area';
import { BLOCK, RaisedTap } from '@/ui/Raised';
import { StatusBar } from 'expo-status-bar';
import { AddToTrailSheet } from './AddToTrailSheet';
import { BriefHero, BriefTabs } from './brief/BriefHeader';
import { BriefSummary } from './brief/BriefSummary';
import { DiscussionPanel } from './brief/DiscussionPanel';
import { useTabSwap } from './brief/useTabSwap';
import { VideoTab } from './brief/VideoTab';
import { DotMeter } from './DotMeter';
import { usePaperDetail } from './library';
import { pickCard } from './paper-text';
import { ConnectionsTab, DiscussionTab, SummaryTab } from './PaperSections';
import { NoteSheet } from './NoteSheet';
import { SmoothHeight } from '@/ui/Reveal';

type Tab = 'video' | 'summary' | 'connections' | 'discussion';

const BRIEF_TABS: readonly Tab[] = ['video', 'summary', 'connections'];
const CARD_TABS: readonly Tab[] = ['summary', 'connections', 'discussion'];

/**
 * The paper: one scrolling page in layers. First what it is (meta, title, authors) on a block
 * washed in the paper's area colour, which carries on from the header and ends on a 4 dp ledge of
 * the same colour, deeper (owner, 5 Dec 2026: blocks read as raised, no shadow). Then the one
 * prominent secondary action, "Before you read", as a raised card. Below, three in-page tabs keep
 * the rest out of the way: Summary (the paper in 11 parts, on a tree that grows with this page's scroll),
 * Connections, Discussion; the reading itself stays calm on the white page. The bar at the bottom holds the primary action (open the
 * paper), raised. (The reading tracker that sat beside it, Mark read and its three steps, was
 * removed on 13 Dec 2026; the private note moved to the options menu.)
 *
 * A paper with a brief (the five-section summary, `@doshomik/shared/papers` briefs) opens on Video
 * instead, with Video | Summary | Connections: the Summary is its five sections, all open, with the
 * discussion at the end. Every other paper keeps the tabs and the tree above. On every paper the tab
 * content slides out and in on each change (§27.1; all papers since 14 Dec 2026). §27.
 */
export function PaperScreen({ id }: { id: string }) {
  const t = useT();
  const lang = useLang();
  const colors = useColors();
  const paper = usePaperDetail(id);
  const learnFirst = useLearnFirst(id);
  const area = useArea(paper.data?.field.slug);
  const washBlock = useWashBlock();
  const { scheme } = useTheme();
  const { face: heroBg, edge: heroEdge } = washBlock(area.solid);
  const discussion = useComments({ kind: 'papers', id });
  const toggleSave = useToggleSave();
  const brief = paperBrief(id);
  const swap = useTabSwap<Tab>(brief ? 'video' : 'summary', brief ? BRIEF_TABS : CARD_TABS, true);
  const tab = swap.tab;
  const scrollRef = useAnimatedRef<Animated.ScrollView>();
  const [tabsY, setTabsY] = useState(0);
  const [cardLang, setCardLang] = useState<Lang | null>(null);
  const [showAllAuthors, setShowAllAuthors] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);
  const [trailOpen, setTrailOpen] = useState(false);
  const [titleInHeader, setTitleInHeader] = useState(false);
  const [viewportH, setViewportH] = useState(0);
  const scrollY = useSharedValue(0);
  const titleShown = useSharedValue(false);

  const data = paper.data;
  const picked = useMemo(() => (data ? pickCard(data, cardLang ?? lang) : null), [data, cardLang, lang]);
  const tabs = useMemo(() => {
    if (brief) {
      return [
        { value: 'video' as const, label: t('paper.tabVideo'), icon: PlayCircle },
        { value: 'summary' as const, label: t('paper.tabSummary'), icon: TextAlignLeft },
        { value: 'connections' as const, label: t('paper.tabConnections'), icon: TreeStructure },
      ];
    }
    const count = discussion.items.length;
    const discussionLabel = count && !discussion.hasNextPage ? t('paper.tabDiscussionCount', { n: count }) : t('paper.tabDiscussion');
    return [
      { value: 'summary' as const, label: t('paper.tabSummary') },
      { value: 'connections' as const, label: t('paper.tabConnections') },
      { value: 'discussion' as const, label: discussionLabel },
    ];
  }, [brief, discussion.items.length, discussion.hasNextPage, t]);

  // On the UI thread: the summary's tree grows with scrollY; the header title flips only when it crosses.
  const onScroll = useAnimatedScrollHandler((event) => {
    scrollY.value = event.contentOffset.y;
    const past = event.contentOffset.y > 120;
    if (past !== titleShown.value) {
      titleShown.value = past;
      runOnJS(setTitleInHeader)(past);
    }
  });

  if (paper.isPending) return <PaperSkeleton />;
  if (paper.isError || !data) {
    const missing = paper.error instanceof ApiError && paper.error.status === 404;
    return (
      <View style={[styles.root, { backgroundColor: colors.surface }]}>
        <ScreenHeader />
        {missing ? <EmptyState icon={FileText} message={t('post.unavailable')} /> : <ErrorState onRetry={() => void paper.refetch()} />}
      </View>
    );
  }

  const card = picked?.card ?? null;
  const both = !!data.cards.en && !!data.cards.bn;

  const openMenu = () =>
    showActions({
      actions: [
        { label: t('reading.note'), icon: Notebook, onPress: () => setNoteOpen(true) },
        // A brief's header has no link row: the PDF and code live here (§31).
        ...(brief && data.links.pdf_url ? [{ label: t('paper.pdf'), icon: FilePdf, onPress: () => void openExternal(data.links.pdf_url!) }] : []),
        ...(brief && data.links.code_url ? [{ label: t('paper.code'), icon: Code, onPress: () => void openExternal(data.links.code_url!) }] : []),
        { label: t('paper.addToTrail'), icon: Path, onPress: () => setTrailOpen(true) },
        { label: t('common.share'), icon: PaperPlaneTilt, onPress: () => void shareLink(data.share_url, data.title) },
        { label: t('common.copyLink'), icon: LinkGlyph, onPress: () => void copyLink(data.share_url) },
      ],
    });

  const links = [
    { label: t('paper.abstractPage'), url: data.links.open_url },
    data.links.pdf_url ? { label: t('paper.pdf'), url: data.links.pdf_url } : null,
    data.links.code_url ? { label: t('paper.code'), url: data.links.code_url } : null,
  ].filter((link): link is { label: string; url: string } => !!link);

  const metrics = [
    data.citation_count ? t('research.citations', { n: compactNumber(data.citation_count) }) : null,
    data.hf_upvotes ? t('research.upvotes', { n: compactNumber(data.hf_upvotes) }) : null,
    data.arxiv_id ? `arXiv ${data.arxiv_id}` : null,
  ].filter(Boolean);

  const lf = learnFirst.data;

  return (
    <View style={[styles.root, { backgroundColor: colors.surface }]}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <ScreenHeader
        tint={{ bg: heroBg, fg: colors.text }}
        title={titleInHeader ? data.title : ''}
        right={
          <>
            <IconButton
              icon={BookmarkSimple}
              weight={data.saved_by_me ? 'fill' : 'regular'}
              color={data.saved_by_me ? colors.accent : colors.text}
              label={data.saved_by_me ? t('research.unsave') : t('research.save')}
              selected={data.saved_by_me}
              onPress={() => toggleSave.mutate({ id, save: !data.saved_by_me })}
            />
            <IconButton icon={DotsThree} weight="bold" color={colors.text} label={t('paper.options')} onPress={openMenu} />
          </>
        }
      />
      <Animated.ScrollView
        ref={scrollRef}
        stickyHeaderIndices={[1]}
        onScroll={onScroll}
        scrollEventThrottle={16}
        onLayout={(event) => setViewportH(event.nativeEvent.layout.height)}
        contentContainerStyle={{ paddingBottom: brief ? 0 : space.x4 }}
      >
        {brief ? (
          <BriefHero
            paper={data}
            areaInk={area.ink}
            face={heroBg}
            edge={heroEdge}
            learnFirst={learnFirst.data}
            onLearnFirst={() => go.learnFirst(id)}
          />
        ) : (
        <View>
        <View style={[styles.hero, { backgroundColor: heroBg, borderBottomColor: heroEdge }]}>
          <View style={styles.metaLine}>
            <View style={[styles.areaPill, { borderColor: area.ink, backgroundColor: colors.surface }]}>
              <AreaGlyph slug={data.field.slug} size={13} weight="fill" color={area.ink} />
              <AppText variant="micro" tone="text">
                {fieldName(data.field, lang)}
              </AppText>
            </View>
            <AppText variant="meta" tone="textSecondary">
              {String(data.venue ?? data.year ?? '')}
            </AppText>
            {data.is_new ? <Tag label={t('common.new')} tone="highlight" /> : data.is_trending ? <Tag label={t('common.trending')} tone="highlight" /> : null}
          </View>
          <AppText variant="paperTitle" accessibilityRole="header">
            {data.title}
          </AppText>
          {data.authors ? (
            <Tap feedback="none" onPress={() => setShowAllAuthors((v) => !v)} accessibilityState={{ expanded: showAllAuthors }}>
              <SmoothHeight>
                <AppText variant="caption" numberOfLines={showAllAuthors ? undefined : 2} tone="textSecondary">
                  {data.authors}
                </AppText>
              </SmoothHeight>
            </Tap>
          ) : null}
          {metrics.length ? (
            <AppText variant="caption" tone="textTertiary">
              {metrics.join(' · ')}
            </AppText>
          ) : null}
          <View style={styles.links}>
            {links.map((link, index) => (
              <Tap key={link.label} onPress={() => void openExternal(link.url)} style={styles.link} accessibilityRole="link" accessibilityHint={t('common.opensOutside')}>
                {index > 0 ? (
                  <AppText variant="label" tone="textTertiary">
                    {'·  '}
                  </AppText>
                ) : null}
                <AppText variant="label" weight="semibold" tone="text">
                  {link.label}
                </AppText>
                <ArrowUpRight size={12} color={colors.text} weight="bold" />
              </Tap>
            ))}
          </View>
        </View>
        <View style={styles.below}>

          {/* The one prominent secondary action: get ready to read. */}
          {lf && lf.total > 0 ? (
            <View style={styles.readyWrap}>
            <RaisedTap onPress={() => go.learnFirst(id)} style={styles.ready} accessibilityHint={t('lf.title')}>
              <View style={styles.flex}>
                <AppText variant="bodyStrong">{t('paper.beforeRead')}</AppText>
                <View style={styles.readyMeter}>
                  <DotMeter filled={lf.ready} total={lf.total} />
                  <AppText variant="caption" tone={lf.ready === lf.total ? 'accent' : 'textSecondary'}>
                    {lf.ready === lf.total ? t('lf.ready') : t('paper.readyCount', { ready: lf.ready, total: lf.total })}
                  </AppText>
                </View>
              </View>
              <CaretRight size={18} color={colors.textTertiary} />
            </RaisedTap>
            </View>
          ) : null}
        </View>
        </View>
        )}

        <View style={{ backgroundColor: colors.surface }} onLayout={(event) => setTabsY(event.nativeEvent.layout.y)}>
          {brief ? (
            <BriefTabs options={tabs as { value: Tab; label: string; icon: typeof PlayCircle }[]} value={swap.selected} onChange={swap.change} />
          ) : (
            <SegmentedTabs options={tabs} value={swap.selected} onChange={swap.change} />
          )}
        </View>

        {brief ? (
          // The page colour stays put while the content slides over it.
          <View style={{ backgroundColor: tab === 'connections' ? undefined : colors.bg }}>
            <Animated.View style={swap.style}>
              {tab === 'video' ? (
                <View style={styles.briefPage}>
                  <VideoTab
                    video={brief.video}
                    // The card in the reader's language if it has a video, else whichever card does.
                    explainer={data.cards[cardLang ?? lang]?.explainer ?? data.cards.en?.explainer ?? data.cards.bn?.explainer ?? null}
                    onReadSummary={() => {
                      swap.change('summary');
                      if (scrollY.get() > tabsY) scrollRef.current?.scrollTo({ y: tabsY, animated: true });
                    }}
                  />
                </View>
              ) : null}
              {tab === 'summary' ? (
                <>
                  <View style={[styles.briefPage, styles.briefSummary]}>
                    <BriefSummary brief={brief} pdfUrl={data.links.pdf_url} />
                  </View>
                  {/* Not a sixth card: a full-width comment section on the plain surface. */}
                  <DiscussionPanel paperId={id} />
                </>
              ) : null}
              {tab === 'connections' ? <ConnectionsTab paperId={id} /> : null}
            </Animated.View>
          </View>
        ) : null}
        {!brief ? (
        <Animated.View style={swap.style}>
        {tab === 'summary' ? (
          <SummaryTab
            paper={data}
            card={card}
            cardLang={
              picked
                ? {
                    lang: picked.lang,
                    both,
                    onChange: setCardLang,
                    note: !both && picked.lang !== lang ? t(picked.lang === 'en' ? 'paper.onlyEnglish' : 'paper.onlyBangla') : null,
                  }
                : undefined
            }
            scroll={viewportH ? { y: scrollY, viewportH } : undefined}
          />
        ) : null}
        {tab === 'connections' ? <ConnectionsTab paperId={id} /> : null}
        {tab === 'discussion' ? <DiscussionTab paperId={id} /> : null}
        </Animated.View>
        ) : null}
      </Animated.ScrollView>

      <View style={[styles.bar, { backgroundColor: colors.surface, borderTopColor: colors.border, paddingBottom: space.sm }]}>
        <Button label={t('paper.openPaper')} trailingIcon={ArrowUpRight} onPress={() => void openExternal(data.links.open_url)} style={styles.flex} accessibilityHint={t('common.opensOutside')} />
      </View>

      <NoteSheet paperId={id} saved={data.my_reading?.note ?? null} visible={noteOpen} onClose={() => setNoteOpen(false)} />
      <AddToTrailSheet paperId={id} visible={trailOpen} onClose={() => setTrailOpen(false)} />
    </View>
  );
}

function PaperSkeleton() {
  const colors = useColors();
  return (
    <View style={[styles.root, { backgroundColor: colors.surface }]}>
      <ScreenHeader />
      <Pulse style={styles.skeleton}>
        <Bone width="45%" height={10} />
        <Bone width="95%" height={26} />
        <Bone width="70%" height={26} />
        <Bone width="60%" height={12} />
        <Bone width="100%" height={18} style={styles.skeletonGap} />
        <Bone width="85%" height={18} />
        <Bone width="100%" height={64} style={styles.skeletonGap} />
      </Pulse>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  // Flush with the tinted header above, so only the ledge underneath: the block stands on it.
  hero: { paddingHorizontal: layout.screenPadding, paddingTop: space.md, paddingBottom: space.lg, gap: space.sm, borderBottomWidth: BLOCK.bottom },
  below: { paddingHorizontal: layout.screenPadding, paddingBottom: space.lg },
  areaPill: { flexDirection: 'row', alignItems: 'center', gap: 4, borderWidth: 1, borderRadius: radius.xs, paddingHorizontal: 6, height: 22 },
  metaLine: { flexDirection: 'row', alignItems: 'center', gap: space.sm, flexWrap: 'wrap' },
  links: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' },
  link: { flexDirection: 'row', alignItems: 'center', gap: 3, minHeight: 36, paddingRight: space.sm },
  // The space above sits on a wrapper: a pressed RaisedTap owns its own top margin.
  readyWrap: { marginTop: space.lg },
  ready: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg },
  readyMeter: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: space.xs },
  bar: { flexDirection: 'row', gap: space.sm, paddingHorizontal: layout.screenPadding, paddingTop: space.sm, borderTopWidth: StyleSheet.hairlineWidth },
  // The brief's tabs sit on the page colour so their yellow slabs stand out; it runs on to the
  // bottom bar, however short the tab.
  briefPage: { paddingHorizontal: layout.screenPadding, paddingTop: space.xl, paddingBottom: space.x4, minHeight: 480 },
  // The discussion below brings its own bottom space and surface.
  briefSummary: { paddingBottom: space.xxl, minHeight: 0 },
  skeleton: { padding: layout.screenPadding, gap: space.md },
  skeletonGap: { marginTop: space.lg },
});
