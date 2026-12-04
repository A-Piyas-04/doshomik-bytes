import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { usePracticeStats, useQuizzes } from '@/api/learn';
import { countKey, useT } from '@/i18n';
import { tick } from '@/lib/haptics';
import { go } from '@/shell/nav';
import { useColors } from '@/theme/theme';
import { layout, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Divider, NavRow } from '@/ui/Bits';
import { Button } from '@/ui/Button';
import { Fire, Shuffle } from '@/ui/icons';
import { Bone, Pulse, RowsSkeleton } from '@/ui/Skeleton';
import { Heading, Rows } from './Section';

/**
 * Practice: how you're doing in one line, a set of 10 questions from the chosen area (or Random),
 * the named quizzes, and your history.
 */
export function PracticePane({ field }: { field: string | undefined }) {
  const t = useT();
  const colors = useColors();
  const stats = usePracticeStats();
  const quizzes = useQuizzes({ field });
  const s = stats.data;
  const accuracy = s?.accuracy != null ? Math.round(s.accuracy * 100) : null;

  return (
    <ScrollView
      contentContainerStyle={styles.scroll}
      refreshControl={
        <RefreshControl
          refreshing={stats.isRefetching || quizzes.isRefetching}
          onRefresh={() => {
            tick();
            void stats.refetch();
            void quizzes.refetch();
          }}
          tintColor={colors.accent}
        />
      }
    >
      <View style={styles.stats}>
        {stats.isPending ? (
          <Pulse style={styles.statsSkeleton}>
            <Bone width={90} height={30} />
            <Bone width="50%" height={12} />
          </Pulse>
        ) : accuracy !== null && s ? (
          <>
            <View style={styles.accuracy}>
              <AppText variant="display">{`${accuracy}%`}</AppText>
              <AppText variant="body" tone="textSecondary" style={styles.flex}>
                {t(countKey(s.attempts, 'practice.accuracyLineOne', 'practice.accuracyLine'), { n: s.attempts })}
              </AppText>
            </View>
            {s.streak_days >= 2 ? (
              <View style={styles.streak}>
                <Fire size={16} weight="fill" color={colors.highlight} />
                <AppText variant="label" weight="semibold">
                  {t('practice.streakDays', { n: s.streak_days })}
                </AppText>
              </View>
            ) : null}
          </>
        ) : (
          <AppText variant="body" tone="textSecondary">
            {t('practice.statsNone')}
          </AppText>
        )}
      </View>

      <View style={styles.actions}>
        <Button label={t('practice.startSet')} style={styles.flex} onPress={() => go.practiceSession({ field })} />
        {field ? <Button label={t('practice.random')} icon={Shuffle} kind="secondary" onPress={() => go.practiceSession({})} /> : null}
      </View>

      <Heading label={t('practice.quizzes')} />
      {quizzes.isPending ? <RowsSkeleton rows={2} /> : null}
      {!quizzes.isPending && quizzes.items.length === 0 ? (
        <AppText variant="body" tone="textSecondary" style={styles.pad}>
          {field ? t('practice.noQuizzes') : t('practice.empty')}
        </AppText>
      ) : null}
      {quizzes.items.length ? (
        <Rows>
          {quizzes.items.map((quiz, index) => (
            <View key={quiz.id}>
              {index > 0 ? <Divider /> : null}
              <NavRow
                title={quiz.title}
                subtitle={[quiz.topic?.name, t(countKey(quiz.question_count, 'practice.questionOne', 'practice.questions'), { n: quiz.question_count })].filter(Boolean).join(' · ')}
                onPress={() => go.practiceSession({ quiz: quiz.id })}
              />
            </View>
          ))}
        </Rows>
      ) : null}

      <Heading label={t('practice.history')} />
      <Rows>
        <NavRow title={t('practice.historyLink')} subtitle={s ? t('practice.score', { c: s.correct, t: s.attempts }) : undefined} onPress={go.practiceHistory} />
      </Rows>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingBottom: space.x5 },
  flex: { flex: 1 },
  pad: { paddingHorizontal: layout.screenPadding },
  stats: { paddingHorizontal: layout.screenPadding, paddingTop: space.xl, gap: space.sm },
  statsSkeleton: { gap: space.sm },
  accuracy: { flexDirection: 'row', alignItems: 'baseline', gap: space.md },
  streak: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  actions: { flexDirection: 'row', gap: space.sm, paddingHorizontal: layout.screenPadding, paddingTop: space.lg },
});
