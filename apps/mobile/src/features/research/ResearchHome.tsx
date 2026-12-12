import { useIsFocused } from 'expo-router';
import { forwardRef, useImperativeHandle, useRef, useState, type ComponentRef } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useFields, useInterests, useReadingStats, useUpNext } from '@/api/research';
import { useLang, useT } from '@/i18n';
import { go } from '@/shell/nav';
import { useWashBlock } from '@/theme/area';
import { useColors } from '@/theme/theme';
import { layout, radius, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Divider } from '@/ui/Bits';
import { ArrowRight, Books, CaretRight, MapTrifold, Path, type IconComponent } from '@/ui/icons';
import { block, RaisedTap } from '@/ui/Raised';
import { Bone, Pulse } from '@/ui/Skeleton';
import { Tap } from '@/ui/Tap';
import { fieldName, InterestsSheet } from '../fields';
import { paperMeta } from './paper-text';
import { HoloRing, type HoloRingHandle } from './holo/HoloRing';
import { RoadmapBody } from './RoadmapsScreen';

export interface ScrollableHandle {
  scrollToTop: () => void;
}

/**
 * The Research tab's Roadmaps pane (owner, 12 Dec 2026). Top to bottom:
 *   1. "Library" as the pane's heading, with Trails as a raised button on the same line.
 *   2. The Library itself: one ink block (deep teal in the dark theme), the one coloured block on
 *      the page, holding exactly one row that meets the user where they are (up next, this month,
 *      pick your fields, or start a roadmap) and the way into the Library.
 *   3. A divider, then Roadmaps: the fields as 3D hologram models orbiting a projector (holo/HoloRing).
 *      The field in front shows its roadmap below, and changes when the ring settles on another.
 */
export const ResearchHome = forwardRef<ScrollableHandle, { active?: boolean }>(function ResearchHome({ active = true }, ref) {
  const t = useT();
  const focused = useIsFocused();
  const fields = useFields();
  const interests = useInterests();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const ringRef = useRef<HoloRingHandle>(null);
  const ringY = useRef(0);
  const roadmapY = useRef(0);
  const [front, setFront] = useState<string | undefined>(undefined);
  const field = front ?? interests.data?.[0]?.slug ?? fields.data?.[0]?.slug;
  // The ring opens on the user's first field, so it waits for their interests too.
  const ready = !!fields.data?.length && !interests.isPending;

  useImperativeHandle(ref, () => ({ scrollToTop: () => scrollRef.current?.scrollTo({ y: 0, animated: true }) }), []);

  const scrollTo = (y: number) => scrollRef.current?.scrollTo({ y: Math.max(0, y - space.md), animated: true });
  /** From the desk's "Start the … roadmap": turn the ring to that field and bring it into view. */
  const startRoadmap = (slug: string) => {
    ringRef.current?.spinTo(slug);
    setFront(slug);
    scrollTo(ringY.current);
  };

  return (
    <ScrollView ref={scrollRef} contentContainerStyle={styles.scroll}>
      <View style={styles.libraryHead}>
        <AppText variant="display" accessibilityRole="header" style={styles.flex}>
          {t('research.library')}
        </AppText>
        <TrailsButton />
      </View>
      <LibraryBlock onStartRoadmap={startRoadmap} />

      <Divider inset={0} style={styles.divider} />

      <View onLayout={(e) => (ringY.current = e.nativeEvent.layout.y)}>
        <View style={styles.roadmapsHead}>
          <AppText variant="display" accessibilityRole="header">
            {t('research.roadmaps')}
          </AppText>
          <AppText variant="caption" tone="textSecondary">
            {t('research.ringHint')}
          </AppText>
        </View>
        {ready ? (
          <HoloRing ref={ringRef} fields={fields.data!} initial={field} onFront={setFront} onOpen={() => scrollTo(roadmapY.current)} active={active && focused} />
        ) : (
          <View style={styles.ringPlaceholder} />
        )}
      </View>

      <View onLayout={(e) => (roadmapY.current = e.nativeEvent.layout.y)}>
        {field ? (
          <Animated.View key={field} entering={FadeIn.duration(240)}>
            <RoadmapBody field={field} />
          </Animated.View>
        ) : null}
      </View>
    </ScrollView>
  );
});

export function CardGap() {
  return <View style={styles.cardGap} />;
}

/** Trails, beside the Library heading: a raised amber-washed button that presses in. */
function TrailsButton() {
  const t = useT();
  const colors = useColors();
  const { face, edge } = useWashBlock()(colors.highlight);
  return (
    <RaisedTap onPress={go.trails} face={face} edge={edge} style={styles.trails} accessibilityLabel={t('research.trails')} accessibilityHint={t('research.trailsHint')}>
      <Path size={18} weight="bold" color={colors.highlightText} />
      <AppText variant="label" weight="semibold">
        {t('research.trails')}
      </AppText>
    </RaisedTap>
  );
}

/** One row inside the ink Library block: a glyph, what it is, one line more, and the way on. */
function BlockRow({ icon: Icon, title, subtitle, onPress }: { icon: IconComponent; title: string; subtitle: string; onPress: () => void }) {
  const colors = useColors();
  return (
    <Tap onPress={onPress} style={styles.blockRow} accessibilityLabel={title} accessibilityHint={subtitle}>
      <Icon size={22} weight="bold" color={colors.bannerAccent} />
      <View style={styles.flex}>
        <AppText variant="bodyStrong" style={{ color: colors.onBanner }}>
          {title}
        </AppText>
        <AppText variant="caption" style={{ color: colors.onBanner, opacity: 0.72 }}>
          {subtitle}
        </AppText>
      </View>
      <CaretRight size={16} color={colors.onBanner} />
    </Tap>
  );
}

/** The Library: the one ink block on the page. */
function LibraryBlock({ onStartRoadmap }: { onStartRoadmap: (slug: string) => void }) {
  const t = useT();
  const lang = useLang();
  const colors = useColors();
  const upNext = useUpNext();
  const stats = useReadingStats();
  const interests = useInterests();
  const fields = useFields();
  const [picking, setPicking] = useState(false);

  let row: React.ReactElement;
  if (upNext.isPending || stats.isPending || interests.isPending) {
    row = (
      <Pulse style={styles.skeleton}>
        <Bone width="30%" height={10} style={styles.bone} />
        <Bone width="85%" height={18} style={styles.bone} />
      </Pulse>
    );
  } else if (upNext.data) {
    const paper = upNext.data;
    row = (
      <Tap onPress={() => go.paper(paper.id)} style={styles.upNext} accessibilityHint={t('research.upNext')}>
        <View style={styles.flex}>
          <AppText variant="meta" style={{ color: colors.bannerAccent }}>
            {t('research.upNext')}
          </AppText>
          <AppText variant="paperRow" numberOfLines={2} style={{ color: colors.onBanner }}>
            {paper.title}
          </AppText>
          <AppText variant="caption" numberOfLines={1} style={{ color: colors.onBanner, opacity: 0.72 }}>
            {paperMeta(paper, lang)}
          </AppText>
        </View>
        <CaretRight size={16} color={colors.onBanner} />
      </Tap>
    );
  } else if ((stats.data?.total.explored ?? 0) > 0) {
    row = (
      <BlockRow
        icon={Books}
        title={t('research.monthStats', { explored: stats.data!.this_month.explored, studied: stats.data!.this_month.studied })}
        subtitle={t('research.monthStatsHint')}
        onPress={go.library}
      />
    );
  } else if (!interests.data?.length) {
    row = <BlockRow icon={MapTrifold} title={t('research.pickFields')} subtitle={t('research.pickFieldsHint')} onPress={() => setPicking(true)} />;
  } else {
    const first = interests.data[0]!;
    const field = fields.data?.find((f) => f.slug === first.slug) ?? first;
    row = (
      <BlockRow
        icon={MapTrifold}
        title={t('research.startRoadmap', { field: fieldName(field, lang) })}
        subtitle={t('research.startRoadmapHint')}
        onPress={() => onStartRoadmap(first.slug)}
      />
    );
  }

  return (
    <View style={[styles.library, block(colors.banner, colors.bannerEdge)]}>
      {row}
      <View style={[styles.blockRule, { backgroundColor: colors.bannerTrack }]} />
      <Tap onPress={go.library} style={styles.openLibrary} accessibilityRole="link">
        <AppText variant="label" weight="semibold" style={{ color: colors.bannerAccent }}>
          {t('research.openLibrary')}
        </AppText>
        <ArrowRight size={16} weight="bold" color={colors.bannerAccent} />
      </Tap>
      <InterestsSheet visible={picking} onClose={() => setPicking(false)} onSaved={(picked) => picked[0] && onStartRoadmap(picked[0])} />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: { paddingBottom: space.x5 },
  cardGap: { height: space.md },
  libraryHead: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: layout.screenPadding, paddingTop: space.xl, paddingBottom: space.md },
  trails: { flexDirection: 'row', alignItems: 'center', gap: space.xs, height: 40, paddingHorizontal: space.md, borderRadius: radius.sm },
  library: { marginHorizontal: layout.screenPadding, borderRadius: radius.md, paddingHorizontal: space.lg, paddingTop: space.lg, paddingBottom: space.xs },
  upNext: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingBottom: space.md },
  blockRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingBottom: space.md, minHeight: 48 },
  blockRule: { height: StyleSheet.hairlineWidth },
  openLibrary: { flexDirection: 'row', alignItems: 'center', gap: space.xs, height: 44 },
  skeleton: { gap: space.sm, paddingBottom: space.md },
  bone: { opacity: 0.25 },
  divider: { marginTop: space.x3 },
  roadmapsHead: { paddingHorizontal: layout.screenPadding, paddingTop: space.xl, paddingBottom: space.lg, gap: space.xxs },
  ringPlaceholder: { height: 380, backgroundColor: '#02050b' },
});
