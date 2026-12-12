import { forwardRef, useImperativeHandle, useRef, useState, type ComponentRef } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useFields, useInterests, useReadingStats, useUpNext } from '@/api/research';
import { useLang, useT } from '@/i18n';
import { go } from '@/shell/nav';
import { useWashBlock } from '@/theme/area';
import { useColors } from '@/theme/theme';
import { layout, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { NavRow, SectionLabel } from '@/ui/Bits';
import { ArrowRight, Books, CaretRight, MapTrifold, Path, type IconComponent } from '@/ui/icons';
import { Bone, Pulse } from '@/ui/Skeleton';
import { fieldName, InterestsSheet } from '../fields';
import { paperMeta } from './paper-text';
import { RaisedTap, Sheet } from '@/ui/Raised';

export interface ScrollableHandle {
  scrollToTop: () => void;
}

/**
 * The Research tab's Roadmaps pane (owner, 12 Dec 2026: the tab splits into Papers and Roadmaps;
 * Papers is V2's Explore, see ResearchTab). Two zones, so the first view offers only a few choices:
 *   1. Reading paths: Roadmaps (staff, by field) and Trails (made by people).
 *   2. Your desk: exactly one row that depends on where the user is (up next, this month,
 *      pick your fields, or start a roadmap), plus the way into the Library.
 */
export const ResearchHome = forwardRef<ScrollableHandle>(function ResearchHome(_props, ref) {
  const t = useT();
  const colors = useColors();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);

  useImperativeHandle(ref, () => ({ scrollToTop: () => scrollRef.current?.scrollTo({ y: 0, animated: true }) }), []);

  return (
    <ScrollView ref={scrollRef} contentContainerStyle={styles.scroll}>
      <SectionLabel label={t('research.paths')} style={styles.firstLabel} />
      <View style={styles.paths}>
        <PathTile icon={MapTrifold} title={t('research.roadmaps')} hint={t('research.roadmapsHint')} color={colors.accent} ink={colors.accent} onPress={() => go.roadmaps()} />
        <PathTile icon={Path} title={t('research.trails')} hint={t('research.trailsHint')} color={colors.highlight} ink={colors.highlightText} onPress={go.trails} />
      </View>
      <Desk />
    </ScrollView>
  );
});

export function CardGap() {
  return <View style={styles.cardGap} />;
}

/**
 * A reading path: a tile washed in its colour, standing on a ledge of the same colour, deeper, and
 * pressing in like every raised block (owner, 5 Dec 2026). Its glyph, name and one line on what it
 * is; the glyph stands on its own (only avatars are circles), with the arrow across from it.
 */
function PathTile({ icon: Icon, title, hint, color, ink, onPress }: { icon: IconComponent; title: string; hint: string; color: string; ink: string; onPress: () => void }) {
  const colors = useColors();
  const { face, edge } = useWashBlock()(color);
  return (
    <RaisedTap onPress={onPress} face={face} edge={edge} style={styles.pathTile} accessibilityLabel={title} accessibilityHint={hint}>
      <Icon size={26} weight="bold" color={ink} />
      <View style={styles.pathText}>
        <AppText variant="title">{title}</AppText>
        <AppText variant="caption" tone="textSecondary" numberOfLines={2}>
          {hint}
        </AppText>
      </View>
      <ArrowRight size={18} weight="bold" color={colors.text} style={styles.pathArrow} />
    </RaisedTap>
  );
}

/** Zone 1: one row that meets the user where they are. */
function Desk() {
  const t = useT();
  const lang = useLang();
  const colors = useColors();
  const upNext = useUpNext();
  const washBlock = useWashBlock();
  const stats = useReadingStats();
  const interests = useInterests();
  const fields = useFields();
  const [picking, setPicking] = useState(false);

  let row: React.ReactElement;
  if (upNext.isPending || stats.isPending || interests.isPending) {
    row = (
      <Pulse style={styles.deskSkeleton}>
        <Bone width="40%" height={10} />
        <Bone width="85%" height={18} />
      </Pulse>
    );
  } else if (upNext.data) {
    const paper = upNext.data;
    const { face, edge } = washBlock(colors.accent);
    // Where to pick up again: the one washed block at the top of the page, raised on a teal ledge.
    row = (
      <RaisedTap onPress={() => go.paper(paper.id)} face={face} edge={edge} style={styles.banner} accessibilityHint={t('research.upNext')}>
        <View style={styles.flex}>
          <AppText variant="meta" tone="accent">
            {t('research.upNext')}
          </AppText>
          <AppText variant="paperRow" numberOfLines={2}>
            {paper.title}
          </AppText>
          <AppText variant="caption" tone="textSecondary" numberOfLines={1}>
            {paperMeta(paper, lang)}
          </AppText>
        </View>
        <CaretRight size={16} color={colors.text} />
      </RaisedTap>
    );
  } else if ((stats.data?.total.explored ?? 0) > 0) {
    row = (
      <NavRow
        icon={Books}
        title={t('research.monthStats', { explored: stats.data!.this_month.explored, studied: stats.data!.this_month.studied })}
        subtitle={t('research.monthStatsHint')}
        onPress={go.library}
      />
    );
  } else if (!interests.data?.length) {
    row = <NavRow icon={MapTrifold} title={t('research.pickFields')} subtitle={t('research.pickFieldsHint')} onPress={() => setPicking(true)} />;
  } else {
    const first = interests.data[0]!;
    const field = fields.data?.find((f) => f.slug === first.slug) ?? first;
    row = (
      <NavRow
        icon={MapTrifold}
        title={t('research.startRoadmap', { field: fieldName(field, lang) })}
        subtitle={t('research.startRoadmapHint')}
        onPress={() => go.roadmaps(first.slug)}
      />
    );
  }

  const onSurface = !upNext.data;
  return (
    <View>
      <SectionLabel label={t('research.library')} action={t('common.seeAll')} onAction={go.library} />
      {onSurface ? <Sheet>{row}</Sheet> : row}
      <InterestsSheet visible={picking} onClose={() => setPicking(false)} onSaved={(picked) => picked[0] && go.roadmaps(picked[0])} />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: { paddingBottom: space.x5 },
  firstLabel: { paddingTop: space.lg },
  banner: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginHorizontal: layout.screenPadding, padding: space.lg },
  cardGap: { height: space.md },
  // The tiles line up with the paper cards and the banner, at the screen margin.
  paths: { flexDirection: 'row', gap: space.md, paddingHorizontal: layout.screenPadding },
  pathTile: { flex: 1, minHeight: 132, padding: space.lg, justifyContent: 'space-between', gap: space.md },
  pathText: { gap: 2 },
  pathArrow: { position: 'absolute', top: space.lg, right: space.lg },
  deskSkeleton: { paddingHorizontal: layout.screenPadding, paddingVertical: space.md, gap: space.sm },
});
