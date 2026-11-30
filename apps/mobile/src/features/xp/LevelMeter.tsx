import { useEffect } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useMyXp } from '@/api/xp';
import { useT } from '@/i18n';
import { go } from '@/shell/nav';
import { useColors } from '@/theme/theme';
import { motion, radius, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Tap } from '@/ui/Tap';
import { Emblem } from './Emblem';

/**
 * A thin progress bar: teal on the light track. The one motion in Learn: it fills to its new
 * value when XP or progress changes (still with reduced motion on).
 */
export function ProgressBar({
  value,
  color,
  track,
  height = 4,
  style,
}: {
  value: number;
  color?: string;
  /** The empty part; the light track by default (set it on dark blocks). */
  track?: string;
  height?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const colors = useColors();
  const reduced = useReducedMotion();
  const width = useSharedValue(Math.max(0, Math.min(1, value)));
  useEffect(() => {
    const next = Math.max(0, Math.min(1, value));
    width.set(reduced ? next : withTiming(next, { duration: motion.state }));
  }, [value, reduced, width]);
  const fill = useAnimatedStyle(() => ({ width: `${width.get() * 100}%` }));
  return (
    <View style={[styles.track, { height, backgroundColor: track ?? colors.elevated }, style]}>
      <Animated.View style={[styles.fill, { backgroundColor: color ?? colors.accent }, fill]} />
    </View>
  );
}

/**
 * The level in the Learn header: the level's emblem beside "LEVEL 3 · 340 XP" over a short bar to
 * the next level. Opens Progress. Hidden until the first load, so the header never jumps from a
 * placeholder.
 */
export function LevelMeter() {
  const t = useT();
  const colors = useColors();
  const xp = useMyXp();
  if (!xp.data) return null;
  const { level, total, progress } = xp.data;
  return (
    <Tap onPress={go.progress} hitSlop={8} accessibilityLabel={t('xp.openProgress', { n: level.level, xp: total })} style={styles.meter}>
      <Emblem slug={level.title.slug} level={level.level} size={30} />
      <View style={styles.stack}>
        <View style={styles.line}>
          <AppText variant="meta" style={{ color: colors.highlightText }}>
            {t('xp.levelN', { n: level.level })}
          </AppText>
          <AppText variant="meta" tone="textSecondary">
            {` · ${t('xp.amount', { n: total })}`}
          </AppText>
        </View>
        <ProgressBar value={progress} height={3} style={styles.bar} />
      </View>
    </Tap>
  );
}

const styles = StyleSheet.create({
  track: { borderRadius: radius.xs, overflow: 'hidden', width: '100%' },
  fill: { height: '100%' },
  meter: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: space.xs },
  stack: { alignItems: 'flex-end', gap: space.xs },
  line: { flexDirection: 'row', alignItems: 'center' },
  bar: { width: 88 },
});
