import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useT } from '@/i18n';
import { hasBengali } from '@/lib/script';
import { displayFamily } from '@/theme/fonts';
import { useColors } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';
import { AppText } from './AppText';
import { Check } from './icons';

/** The card's layers, as the paper brief's (research/brief/parts.tsx), a touch shallower for a list. */
const BACK = 6;
const RIM = 2;
const LEDGE = 5;

/**
 * A layered card (owner, 14 Dec 2026: the course, concept and roadmap pages read like the paper page).
 * The same layered depth as the paper brief's section cards, in an area's colour instead of the
 * brief's yellow: a white face on a 2 dp rim and a 5 dp ledge, with a solid back layer offset
 * down and right. `edge` colours the rim, ledge and back (an area's ledge shade from useWashBlock,
 * or practiceEdge for the exam). Cards rise in one after another (`order`).
 */
export function LayerCard({ edge, order = 0, children }: { edge: string; order?: number; children: ReactNode }) {
  const colors = useColors();
  return (
    <Animated.View entering={FadeInDown.duration(280).delay(Math.min(order, 6) * 60)} style={styles.cardWrap}>
      <View style={[styles.cardBack, { backgroundColor: edge }]} />
      <View style={[styles.cardFront, { backgroundColor: colors.surface, borderColor: edge }]}>{children}</View>
    </Animated.View>
  );
}

/**
 * A card's heading band, its top: the colour's wash, ruled off from the rows by the rim colour. An
 * optional `kicker` in small mono caps ("CHAPTER 2"), then the title centred in the display face
 * with a hard coloured emboss, like the paper brief's section titles. A teal check sits in the
 * corner when `complete`. A band with no title holds its `children` instead (a roadmap's progress).
 */
export function CardBand({
  kicker,
  title,
  face,
  edge,
  complete = false,
  accessibilityLabel,
  children,
}: {
  kicker?: string;
  title?: string;
  face: string;
  edge: string;
  complete?: boolean;
  accessibilityLabel?: string;
  children?: ReactNode;
}) {
  const t = useT();
  const colors = useColors();
  const bengali = !!title && hasBengali(title);
  if (!title) {
    return <View style={[styles.band, styles.bandPlain, { backgroundColor: face, borderBottomColor: edge }]}>{children}</View>;
  }
  return (
    <View
      style={[styles.band, { backgroundColor: face, borderBottomColor: edge }]}
      accessible
      accessibilityRole="header"
      accessibilityLabel={`${accessibilityLabel ?? title}${complete ? `, ${t('learn.done')}` : ''}`}
    >
      {kicker ? (
        <AppText variant="meta" tone="textSecondary" align="center">
          {kicker}
        </AppText>
      ) : null}
      <AppText
        variant="title"
        align="center"
        style={[bengali ? styles.bandTitleBn : styles.bandTitle, { fontFamily: displayFamily(bengali ? 'bengali' : 'latin'), textShadowColor: edge }]}
      >
        {title}
      </AppText>
      {complete ? (
        <View style={[styles.bandCheck, { backgroundColor: colors.accent }]}>
          <Check size={13} weight="bold" color={colors.onAccent} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  // The wrapper reserves the back layer's offset, so nothing overflows the column.
  cardWrap: { paddingRight: BACK, paddingBottom: BACK },
  cardBack: { position: 'absolute', top: BACK, left: BACK, right: 0, bottom: 0, borderRadius: radius.md },
  cardFront: { borderRadius: radius.md, borderWidth: RIM, borderBottomWidth: LEDGE, overflow: 'hidden', paddingBottom: space.xs },
  band: { alignItems: 'center', gap: space.xs, paddingHorizontal: space.x4, paddingTop: space.md + 2, paddingBottom: space.md + 2, borderBottomWidth: RIM, marginBottom: space.xs },
  // A band that holds content, not a title: full width, its content laid out by the caller.
  bandPlain: { alignItems: 'stretch', paddingHorizontal: space.lg },
  bandTitle: { fontSize: 16, lineHeight: 22, letterSpacing: 0.4, textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 0 },
  bandTitleBn: { fontSize: 22, lineHeight: 32, textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 0 },
  bandCheck: { position: 'absolute', top: space.md, right: space.md, width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
});
