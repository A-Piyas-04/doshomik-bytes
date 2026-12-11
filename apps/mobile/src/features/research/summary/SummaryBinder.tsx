import { Image } from 'expo-image';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  interpolateColor,
  useAnimatedStyle,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import type { CardContent } from '@/api/types';
import { useT } from '@/i18n';
import { useLedgeOf } from '@/theme/area';
import { useColors, useTheme } from '@/theme/theme';
import { layout, radius, space, type AreaColor } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { block } from '@/ui/Raised';
import { CaretRight } from '@/ui/icons';
import { PART_COUNT, PARTS, partHasContent, partNumber, type SummaryPart } from './sections';

// "The bound paper": the paper taken apart into its 11 parts, ring-bound on a spine in the area's
// colour. Each page turns about its hinge (the spine side) in real perspective; the page at the
// reading line, 42% down the screen, swings flat to face the reader, and the pages above and
// below fan away the further they are from it, like a flip-book held open. Not a flowchart: the
// order is the binding. Everything moves on the UI thread from the page's own scroll position.
// docs/frontend-implementation-notes.md §20.

const SPINE_W = 14;
/** The gap between the spine and the pages, which the rings cross. */
const RING_GAP = 14;
const PAGE_LEFT = SPINE_W + RING_GAP;
const READING_LINE = 0.42;
/** Over the last half-screen of scroll the line moves down to here, so part 11 lands flat at the end. */
const END_LINE = 0.85;
const DEG_PER_PAGE = 24;
const MAX_DEG = 64;
const MAX_SHADE = 0.1;
const INDICES = PARTS.map((_, index) => index);

export interface BinderScroll {
  /** The page's scroll offset. */
  y: SharedValue<number>;
  /** The scroll view's visible height. */
  viewportH: number;
  /** The scroll content's height. */
  contentH: number;
  /** Where the binder starts in the scroll content. */
  originY: number;
}

interface SummaryBinderProps {
  card: CardContent;
  area: AreaColor;
  scroll: BinderScroll;
  onOpen: (index: number) => void;
}

export function SummaryBinder({ card, area, scroll, onOpen }: SummaryBinderProps) {
  const ledgeOf = useLedgeOf();
  const reduced = useReducedMotion();
  const [rows, setRows] = useState<{ y: number; h: number }[]>([]);
  const centers = useSharedValue<number[]>([]);

  const onRowLayout = useCallback((index: number, event: LayoutChangeEvent) => {
    const { y, height } = event.nativeEvent.layout;
    setRows((current) => {
      if (current[index]?.y === y && current[index]?.h === height) return current;
      const next = [...current];
      next[index] = { y, h: height };
      return next;
    });
  }, []);

  useEffect(() => {
    if (rows.filter(Boolean).length !== PART_COUNT) return;
    centers.value = rows.map((row) => scroll.originY + row.y + row.h / 2);
  }, [rows, scroll.originY, centers]);

  // The fractional page at the reading line: 0 is part 01, 10 is part 11.
  const { y, viewportH, contentH } = scroll;
  const focus = useDerivedValue(() => {
    const c = centers.value;
    if (c.length !== PART_COUNT) return 0;
    const maxScroll = Math.max(contentH - viewportH, 0);
    const line = interpolate(y.value, [maxScroll - viewportH / 2, maxScroll], [READING_LINE, END_LINE], Extrapolation.CLAMP);
    return interpolate(y.value + viewportH * line, c, INDICES, Extrapolation.CLAMP);
  }, [viewportH, contentH]);

  const spine = block(area.solid, ledgeOf(area.solid));
  return (
    <View style={styles.binder}>
      <View pointerEvents="none" style={[styles.spine, spine]} />
      <View pointerEvents="none" style={[styles.cap, styles.capTop, spine]} />
      <View pointerEvents="none" style={[styles.cap, styles.capFoot, spine]} />
      {PARTS.map((part, index) => (
        <View key={part.key} onLayout={(event) => onRowLayout(index, event)} style={styles.row}>
          <Ring position="top" />
          <Ring position="bottom" />
          <BinderPage part={part} index={index} card={card} area={area} focus={focus} reduced={reduced} onOpen={onOpen} />
        </View>
      ))}
    </View>
  );
}

/** A binder ring: an ink arch from the spine over the gap into a punched hole near the page's edge. */
function Ring({ position }: { position: 'top' | 'bottom' }) {
  const colors = useColors();
  const width = PAGE_LEFT - SPINE_W / 2 + 12;
  return (
    <View pointerEvents="none" style={[styles.ring, position === 'top' ? styles.ringTop : styles.ringBottom, { width }]}>
      <Svg width={width} height={16}>
        <Circle cx={width - 4} cy={12} r={3} fill={colors.bg} stroke={colors.text} strokeWidth={1.5} />
        <Path d={`M2 12 C 2 1, ${width - 4} 1, ${width - 4} 11`} stroke={colors.text} strokeWidth={2.5} fill="none" strokeLinecap="round" />
      </Svg>
    </View>
  );
}

interface BinderPageProps {
  part: SummaryPart;
  index: number;
  card: CardContent;
  area: AreaColor;
  focus: SharedValue<number>;
  reduced: boolean;
  onOpen: (index: number) => void;
}

function BinderPage({ part, index, card, area, focus, reduced, onOpen }: BinderPageProps) {
  const t = useT();
  const colors = useColors();
  const { scheme } = useTheme();
  const pressed = useSharedValue(0);
  const filled = partHasContent(card, part);
  const thumbs = part.key === 'figures' ? card.figures.filter((figure) => figure.thumbnail_url ?? figure.url).slice(0, 3) : [];
  // The page's printed edge: ink on white; a soft light grey on the dark page, where white ink glares.
  const edgeInk = scheme === 'dark' ? colors.textSecondary : colors.text;
  const restLedge = colors.edge;

  const turn = useAnimatedStyle(() => {
    const away = Math.abs(index - focus.value);
    const angle = reduced ? 0 : Math.min(away * DEG_PER_PAGE, MAX_DEG);
    return { transform: [{ perspective: 900 }, { rotateY: `${angle}deg` }, { translateY: pressed.value * 2 }] };
  });
  const shade = useAnimatedStyle(() => ({ opacity: reduced ? 0 : Math.min(Math.abs(index - focus.value) * 0.05, MAX_SHADE) }));
  // The page at the reading line stands on a ledge of the area's colour; the rest on the grey one.
  const ledge = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(Math.min(Math.abs(index - focus.value), 1), [0, 1], [area.solid, restLedge]),
    top: 3 - pressed.value * 2,
  }));

  return (
    <Pressable
      onPress={() => onOpen(index)}
      onPressIn={() => {
        pressed.value = withTiming(1, { duration: 90 });
      }}
      onPressOut={() => {
        pressed.value = withTiming(0, { duration: 140 });
      }}
      accessibilityRole="button"
      accessibilityLabel={`${t('part.position', { n: part.n, total: PART_COUNT })}, ${t(part.title)}`}
      accessibilityHint={t(part.guide)}
      style={styles.pageHit}
    >
      <Animated.View style={[styles.page, turn]}>
        <Animated.View style={[styles.ledge, ledge]} />
        <View style={[styles.face, { backgroundColor: colors.surface, borderColor: edgeInk }]}>
          <View style={styles.faceRow}>
            <AppText variant="mono" style={[styles.numeral, { color: filled ? area.ink : colors.textTertiary }]}>
              {partNumber(part.n)}
            </AppText>
            <View style={styles.faceText}>
              <AppText variant="title" numberOfLines={2}>
                {t(part.title)}
              </AppText>
              <AppText variant="caption" tone="textSecondary" numberOfLines={2}>
                {filled ? t(part.guide) : t('part.notWrittenShort')}
              </AppText>
            </View>
            <CaretRight size={18} color={colors.textTertiary} />
          </View>
          {thumbs.length ? (
            <View style={styles.thumbs}>
              {thumbs.map((figure) => (
                <Image key={figure.id} source={{ uri: figure.thumbnail_url ?? figure.url! }} style={[styles.thumb, { borderColor: colors.border }]} contentFit="contain" />
              ))}
              {card.figures.length > thumbs.length ? (
                <AppText variant="caption" tone="textTertiary">
                  {`+${card.figures.length - thumbs.length}`}
                </AppText>
              ) : null}
            </View>
          ) : null}
        </View>
        <Animated.View pointerEvents="none" style={[styles.shade, { backgroundColor: '#000000' }, shade]} />
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  binder: { paddingHorizontal: layout.screenPadding, paddingVertical: space.xl, gap: space.md },
  spine: { position: 'absolute', left: layout.screenPadding, top: space.sm, bottom: space.sm, width: SPINE_W, borderRadius: radius.xs },
  cap: { position: 'absolute', left: layout.screenPadding - 5, width: SPINE_W + 10, height: 10, borderRadius: radius.xs },
  capTop: { top: 0 },
  capFoot: { bottom: 0 },
  row: { paddingLeft: PAGE_LEFT },
  ring: { position: 'absolute', left: SPINE_W / 2 - 2, height: 16, zIndex: 2 },
  ringTop: { top: 10 },
  ringBottom: { bottom: 14 },
  pageHit: { borderRadius: radius.xs },
  // Turns about its spine-side edge.
  page: { transformOrigin: 'left center', marginBottom: 3 },
  ledge: { position: 'absolute', left: 0, right: 0, bottom: -3, borderRadius: radius.xs },
  face: { borderWidth: 2, borderRadius: radius.xs, paddingVertical: space.lg, paddingLeft: space.xl, paddingRight: space.md, gap: space.md },
  faceRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  numeral: { fontSize: 26, lineHeight: 30, minWidth: 40 },
  faceText: { flex: 1, gap: space.xxs },
  thumbs: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingLeft: 40 + space.md },
  // Figures keep their white paper in both themes.
  thumb: { width: 64, height: 44, borderRadius: radius.xs, borderWidth: StyleSheet.hairlineWidth, backgroundColor: '#FFFFFF' },
  shade: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, borderRadius: radius.xs },
});
