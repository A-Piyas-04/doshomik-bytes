import { Image } from 'expo-image';
import { useRef, useState, type ComponentRef } from 'react';
import { Pressable, StyleSheet, View, type AccessibilityActionEvent, type GestureResponderEvent } from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  runOnJS,
  useAnimatedReaction,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';
import type { CardContent } from '@/api/types';
import { useT } from '@/i18n';
import { useWashBlock } from '@/theme/area';
import { useColors } from '@/theme/theme';
import { radius, space, type AreaColor } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { IconButton } from '@/ui/IconButton';
import { ArrowRight, CaretLeft, CaretRight } from '@/ui/icons';
import { block } from '@/ui/Raised';
import { Tap } from '@/ui/Tap';
import { PART_COUNT, PARTS, partCounts, partHasContent, partNumber, type SummaryPart } from './sections';

// "The ring": the 11 parts stand on a carousel that turns about its centre. The part in front faces
// the reader at full size; its neighbours stand to either side, turned along the ring's curve and
// smaller with distance, and the rest are behind it. Swipe to turn it one part at a time (it snaps),
// tap the front card to open that part, tap a side card or the arrows to bring it round. Replaces
// the bound paper (pivoted on its left spine), which the owner found hard to read: here the card
// you read is always flat and whole. docs/frontend-implementation-notes.md §20.

/** The angle between neighbouring cards on the ring. */
const STEP_DEG = 34;
/** Cards past this angle are behind the ring's centre and hidden. */
const HIDDEN_DEG = 100;
const CARD_H = 252;
const MAX_CARD_W = 280;
const PERSPECTIVE = 900;
/** How far the far side of the ring is, for the scale of the cards on it. */
const DEPTH = 640;
const MAX_SHADE = 0.14;

interface PartsCarouselProps {
  card: CardContent;
  area: AreaColor;
  onOpen: (index: number) => void;
}

export function PartsCarousel({ card, area, onOpen }: PartsCarouselProps) {
  const t = useT();
  const colors = useColors();
  const reduced = useReducedMotion();
  const [width, setWidth] = useState(0);
  const [current, setCurrent] = useState(0);
  const scrollRef = useAnimatedRef<Animated.ScrollView>();
  const x = useSharedValue(0);
  const stageRef = useRef<ComponentRef<typeof View>>(null);
  const stageLeft = useRef(0);

  const cardW = Math.min(Math.round(width * 0.64), MAX_CARD_W);
  // One swipe step: how far a neighbour stands from the centre.
  const slot = Math.max(Math.round(cardW * 0.58), 1);
  const ringR = slot / Math.sin((STEP_DEG * Math.PI) / 180);
  const side = (width - slot) / 2;

  const onScroll = useAnimatedScrollHandler((event) => {
    x.value = event.contentOffset.x;
  });
  useAnimatedReaction(
    () => Math.min(Math.max(Math.round(x.value / slot), 0), PART_COUNT - 1),
    (index, previous) => {
      if (index !== previous) runOnJS(setCurrent)(index);
    },
    [slot],
  );

  const turnTo = (index: number) => {
    const target = Math.min(Math.max(index, 0), PART_COUNT - 1);
    scrollRef.current?.scrollTo({ x: target * slot, animated: !reduced });
  };

  // One press target over the whole ring: the front card opens, a side card comes round.
  const onPress = (event: GestureResponderEvent) => {
    // From the ring's centre on screen (pageX: react-native-web gives no locationX here).
    const fromCentre = event.nativeEvent.pageX - stageLeft.current - width / 2;
    if (Math.abs(fromCentre) <= cardW / 2) onOpen(current);
    else turnTo(current + (fromCentre > 0 ? 1 : -1));
  };
  const onAction = (event: AccessibilityActionEvent) => {
    if (event.nativeEvent.actionName === 'increment') turnTo(current + 1);
    if (event.nativeEvent.actionName === 'decrement') turnTo(current - 1);
    if (event.nativeEvent.actionName === 'activate') onOpen(current);
  };

  const front = PARTS[current]!;
  return (
    <View style={styles.root}>
      <View
        ref={stageRef}
        style={styles.stage}
        onLayout={(event) => {
          setWidth(event.nativeEvent.layout.width);
          stageRef.current?.measureInWindow((left) => {
            stageLeft.current = left;
          });
        }}
      >
        {width ? (
          <>
            <View pointerEvents="none" style={StyleSheet.absoluteFill}>
              {PARTS.map((part, index) => (
                <RingCard
                  key={part.key}
                  part={part}
                  index={index}
                  card={card}
                  area={area}
                  x={x}
                  slot={slot}
                  ringR={ringR}
                  left={(width - cardW) / 2}
                  width={cardW}
                  reduced={reduced}
                />
              ))}
            </View>
            <Animated.ScrollView
              ref={scrollRef}
              horizontal
              onScroll={onScroll}
              scrollEventThrottle={16}
              snapToInterval={slot}
              decelerationRate="fast"
              disableIntervalMomentum
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: side }}
              style={StyleSheet.absoluteFill}
            >
              <Pressable
                onPress={onPress}
                style={{ width: slot * PART_COUNT, height: CARD_H + space.xl * 2 }}
                accessibilityRole="adjustable"
                accessibilityLabel={`${t('part.position', { n: front.n, total: PART_COUNT })}, ${t(front.title)}`}
                accessibilityHint={t('part.ringHint')}
                accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }, { name: 'activate' }]}
                onAccessibilityAction={onAction}
              />
            </Animated.ScrollView>
          </>
        ) : null}
      </View>

      <View style={styles.controls}>
        <IconButton icon={CaretLeft} label={t('part.previous')} disabled={current === 0} onPress={() => turnTo(current - 1)} />
        <View style={styles.track}>
          {PARTS.map((part, index) => (
            <Tap
              key={part.key}
              onPress={() => turnTo(index)}
              accessibilityRole="button"
              accessibilityLabel={`${t('part.position', { n: part.n, total: PART_COUNT })}, ${t(part.title)}`}
              hitSlop={{ top: 14, bottom: 14 }}
              style={styles.tick}
            >
              <View
                style={[
                  styles.tickBar,
                  { backgroundColor: index === current ? area.solid : index < current ? area.ink : colors.border },
                  index === current ? styles.tickNow : null,
                ]}
              />
            </Tap>
          ))}
        </View>
        <IconButton icon={CaretRight} label={t('part.next')} disabled={current === PART_COUNT - 1} onPress={() => turnTo(current + 1)} />
      </View>
    </View>
  );
}

interface RingCardProps {
  part: SummaryPart;
  index: number;
  card: CardContent;
  area: AreaColor;
  x: SharedValue<number>;
  slot: number;
  ringR: number;
  left: number;
  width: number;
  reduced: boolean;
}

/** One part on the ring, placed by its angle from the front: across, back and turned along the curve. */
function RingCard({ part, index, card, area, x, slot, ringR, left, width, reduced }: RingCardProps) {
  const t = useT();
  const colors = useColors();
  const washBlock = useWashBlock();
  const filled = partHasContent(card, part);
  const { face, edge } = filled ? washBlock(area.solid) : { face: colors.surface, edge: colors.edge };
  const counts = partCounts(card, part);
  const thumbs = part.key === 'figures' ? card.figures.filter((figure) => figure.thumbnail_url ?? figure.url).slice(0, 3) : [];

  const place = useAnimatedStyle(() => {
    const away = index - x.value / slot;
    const deg = away * STEP_DEG;
    const rad = (deg * Math.PI) / 180;
    const back = ringR * (1 - Math.cos(rad));
    return {
      opacity: interpolate(Math.abs(deg), [HIDDEN_DEG - 30, HIDDEN_DEG], [1, 0], Extrapolation.CLAMP),
      zIndex: Math.round(100 - Math.abs(away) * 10),
      transform: [
        { perspective: PERSPECTIVE },
        { translateX: ringR * Math.sin(rad) },
        // Turned along the ring's outside: a card to the right faces right, its far edge away.
        { rotateY: `${reduced ? 0 : deg}deg` },
        { scale: DEPTH / (DEPTH + back) },
      ],
    };
  });
  const shade = useAnimatedStyle(() => ({ opacity: Math.min(Math.abs(index - x.value / slot) * 0.08, MAX_SHADE) }));

  const meta = [
    counts.items ? t(counts.items === 1 ? 'part.countPoint' : 'part.countPoints', { n: counts.items }) : null,
    counts.figures ? t(counts.figures === 1 ? 'part.countFigure' : 'part.countFigures', { n: counts.figures }) : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <Animated.View style={[styles.card, { left, width }, place]}>
      <View style={[styles.face, block(face, edge)]}>
        <View style={styles.cardTop}>
          <AppText variant="mono" style={[styles.numeral, { color: filled ? area.ink : colors.textTertiary }]}>
            {partNumber(part.n)}
          </AppText>
          <AppText variant="mono" tone="textTertiary">
            {`/ ${PART_COUNT}`}
          </AppText>
        </View>
        <View style={styles.cardText}>
          <AppText variant="headline" numberOfLines={3}>
            {t(part.title)}
          </AppText>
          {thumbs.length ? null : (
            <AppText variant="body" tone="textSecondary" numberOfLines={3}>
              {t(part.guide)}
            </AppText>
          )}
        </View>
        {thumbs.length ? (
          <View style={styles.thumbs}>
            {thumbs.map((figure) => (
              <Image key={figure.id} source={{ uri: figure.thumbnail_url ?? figure.url! }} style={[styles.thumb, { borderColor: colors.border }]} contentFit="contain" />
            ))}
          </View>
        ) : null}
        <View style={[styles.cardFoot, { borderTopColor: filled ? edge : colors.divider }]}>
          <AppText variant="label" tone={filled ? 'textSecondary' : 'textTertiary'} numberOfLines={1} style={styles.flex}>
            {filled ? meta : t('part.notWrittenShort')}
          </AppText>
          {filled ? <ArrowRight size={18} color={area.ink} weight="bold" /> : null}
        </View>
      </View>
      <Animated.View pointerEvents="none" style={[styles.shade, shade]} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { paddingTop: space.lg },
  stage: { height: CARD_H + space.xl * 2, overflow: 'hidden' },
  card: { position: 'absolute', top: space.xl, height: CARD_H },
  face: { flex: 1, borderRadius: radius.md, padding: space.lg, gap: space.md },
  cardTop: { flexDirection: 'row', alignItems: 'baseline', gap: space.xs },
  numeral: { fontSize: 40, lineHeight: 44 },
  cardText: { flex: 1, gap: space.sm },
  thumbs: { flexDirection: 'row', gap: space.sm },
  // Figures keep their white paper in both themes.
  thumb: { flex: 1, height: 64, borderRadius: radius.xs, borderWidth: StyleSheet.hairlineWidth, backgroundColor: '#FFFFFF' },
  cardFoot: { flexDirection: 'row', alignItems: 'center', gap: space.sm, borderTopWidth: 1.5, paddingTop: space.md },
  flex: { flex: 1 },
  shade: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, borderRadius: radius.md, backgroundColor: '#000000' },
  controls: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.sm },
  track: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 4 },
  tick: { flex: 1, height: 20, justifyContent: 'center' },
  tickBar: { height: 4, borderRadius: 1 },
  tickNow: { height: 8 },
});
