import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import type { PracticeStats as Stats } from '@/api/types';
import { countKey, useT } from '@/i18n';
import { useColors } from '@/theme/theme';
import { layout, radius, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { CheckCircle, Fire, XCircle } from '@/ui/icons';
import { Bone, Pulse } from '@/ui/Skeleton';
import { Tap } from '@/ui/Tap';

/**
 * Right against wrong as one bar: teal for right, red for wrong, in proportion, with a 2 dp gap
 * between. A bar, not a ring: two amounts side by side read faster as lengths, and only avatars
 * are circles.
 */
export function AccuracyBar({ correct, wrong, style }: { correct: number; wrong: number; style?: StyleProp<ViewStyle> }) {
  const colors = useColors();
  if (correct + wrong === 0) return <View style={[styles.bar, { backgroundColor: colors.elevated }, style]} />;
  return (
    <View style={[styles.bar, style]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {correct > 0 ? <View style={{ flex: correct, backgroundColor: colors.accent }} /> : null}
      {wrong > 0 ? <View style={{ flex: wrong, backgroundColor: colors.danger }} /> : null}
    </View>
  );
}

/**
 * How practice is going: the accuracy as a large number, right and wrong counted beside it in
 * their colours, the split bar under both, and the streak once it is two days or more. History
 * opens from the section's head. Before any answer, one line says what will appear here.
 */
export function PracticeStats({ stats, loading, onHistory }: { stats: Stats | undefined; loading: boolean; onHistory: () => void }) {
  const t = useT();
  const colors = useColors();
  const accuracy = stats?.accuracy != null ? Math.round(stats.accuracy * 100) : null;
  const wrong = stats ? stats.attempts - stats.correct : 0;

  return (
    <View style={styles.root}>
      <View style={styles.head}>
        <AppText variant="title" accessibilityRole="header" style={styles.flex}>
          {t('practice.accuracy')}
        </AppText>
        {stats && stats.attempts > 0 ? (
          <Tap onPress={onHistory} hitSlop={12}>
            <AppText variant="label" weight="semibold" tone="accent">
              {t('practice.history')}
            </AppText>
          </Tap>
        ) : null}
      </View>

      {loading ? (
        <Pulse style={styles.skeleton}>
          <Bone width={110} height={40} />
          <Bone width="100%" height={8} />
        </Pulse>
      ) : accuracy !== null && stats ? (
        <>
          <View
            style={styles.figures}
            accessible
            accessibilityLabel={`${accuracy}%. ${t('practice.correctN', { n: stats.correct })}, ${t('practice.wrongN', { n: wrong })}`}
          >
            <AppText variant="stat">{`${accuracy}%`}</AppText>
            <View style={styles.counts}>
              <View style={styles.count}>
                <CheckCircle size={18} weight="fill" color={colors.accent} />
                <AppText variant="label" weight="semibold">
                  {t('practice.correctN', { n: stats.correct })}
                </AppText>
              </View>
              <View style={styles.count}>
                <XCircle size={18} weight="fill" color={colors.danger} />
                <AppText variant="label" weight="semibold">
                  {t('practice.wrongN', { n: wrong })}
                </AppText>
              </View>
            </View>
          </View>
          <AccuracyBar correct={stats.correct} wrong={wrong} />
          {stats.streak_days >= 2 ? (
            <View style={styles.count}>
              <Fire size={16} weight="fill" color={colors.highlight} />
              <AppText variant="label" weight="semibold">
                {t('practice.streakDays', { n: stats.streak_days })}
              </AppText>
            </View>
          ) : (
            <AppText variant="caption" tone="textSecondary">
              {t(countKey(stats.attempts, 'practice.answeredOne', 'practice.answered'), { n: stats.attempts })}
            </AppText>
          )}
        </>
      ) : (
        <AppText variant="body" tone="textSecondary">
          {t('practice.statsNone')}
        </AppText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { paddingHorizontal: layout.screenPadding, paddingTop: space.xl, gap: space.md },
  head: { flexDirection: 'row', alignItems: 'baseline' },
  flex: { flex: 1 },
  skeleton: { gap: space.md },
  figures: { flexDirection: 'row', alignItems: 'center', gap: space.xl },
  counts: { gap: space.xs },
  count: { flexDirection: 'row', alignItems: 'center', gap: space.xs + space.xxs },
  bar: { flexDirection: 'row', height: 8, borderRadius: radius.xs, overflow: 'hidden', gap: 2 },
});
