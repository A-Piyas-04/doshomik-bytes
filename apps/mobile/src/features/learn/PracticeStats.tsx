import { StyleSheet, View } from 'react-native';
import type { PracticeStats as Stats } from '@/api/types';
import { countKey, useT } from '@/i18n';
import { useColors } from '@/theme/theme';
import { space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Fire } from '@/ui/icons';
import { ProgressBar } from '@/ui/ProgressBar';
import { Raised } from '@/ui/Raised';
import { Bone, Pulse } from '@/ui/Skeleton';
import { Tap } from '@/ui/Tap';

const pct = (correct: number, attempts: number) => Math.round((correct / attempts) * 100);

/**
 * How practice is going, as one raised panel under the actions (it informs; it isn't the point of
 * the screen). Accuracy is named with its sample ("of 118 answers") and split into this week and
 * all time, so a fresh slump or a lucky start reads for what it is. The streak sits on its own line
 * with its flame; XP is not here (it lives on Progress), so the three numbers never blur together.
 */
export function PracticeStats({ stats, loading, onHistory }: { stats: Stats | undefined; loading: boolean; onHistory: () => void }) {
  const t = useT();
  const colors = useColors();
  const week = stats?.week;

  return (
    <Raised style={styles.panel}>
      <View style={styles.head}>
        <AppText variant="title" accessibilityRole="header" style={styles.flex}>
          {t('practice.performance')}
        </AppText>
        {stats && stats.attempts > 0 ? (
          <Tap onPress={onHistory} hitSlop={12} style={styles.link}>
            <AppText variant="label" weight="semibold" tone="accent">
              {t('practice.history')}
            </AppText>
          </Tap>
        ) : null}
      </View>

      {loading ? (
        <Pulse style={styles.body}>
          <Bone width={120} height={40} />
          <Bone width="100%" height={6} />
          <Bone width="60%" height={12} />
        </Pulse>
      ) : stats && stats.attempts > 0 ? (
        <View style={styles.body}>
          <View
            style={styles.figures}
            accessible
            accessibilityLabel={`${t('practice.accuracy')} ${pct(stats.correct, stats.attempts)}%. ${t(countKey(stats.attempts, 'practice.ofAnswersOne', 'practice.ofAnswers'), { n: stats.attempts })}`}
          >
            <AppText variant="stat">{`${pct(stats.correct, stats.attempts)}%`}</AppText>
            <View style={styles.flex}>
              <AppText variant="label" weight="semibold">
                {t('practice.accuracyAllTime')}
              </AppText>
              <AppText variant="caption" tone="textSecondary">
                {t(countKey(stats.attempts, 'practice.ofAnswersOne', 'practice.ofAnswers'), { n: stats.attempts })}
              </AppText>
            </View>
          </View>
          <ProgressBar value={stats.correct / stats.attempts} />
          <View style={styles.lines}>
            <AppText variant="label" tone="textSecondary">
              {week && week.attempts > 0
                ? t('practice.thisWeek', { c: week.correct, n: week.attempts, p: pct(week.correct, week.attempts) })
                : t('practice.thisWeekNone')}
            </AppText>
            {stats.streak_days >= 2 ? (
              <View style={styles.streak}>
                <Fire size={16} weight="fill" color={colors.highlight} />
                <AppText variant="label" weight="semibold">
                  {t('practice.streakDays', { n: stats.streak_days })}
                </AppText>
              </View>
            ) : null}
          </View>
        </View>
      ) : (
        <AppText variant="body" tone="textSecondary" style={styles.body}>
          {t('practice.statsNone')}
        </AppText>
      )}
    </Raised>
  );
}

const styles = StyleSheet.create({
  panel: { padding: space.lg, gap: space.md },
  head: { flexDirection: 'row', alignItems: 'center', minHeight: 24 },
  link: { minHeight: 24, justifyContent: 'center' },
  flex: { flex: 1 },
  body: { gap: space.md },
  figures: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  lines: { gap: space.sm },
  streak: { flexDirection: 'row', alignItems: 'center', gap: space.xs + space.xxs },
});
