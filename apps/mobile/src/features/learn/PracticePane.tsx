import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { usePracticeStats, useQuizzes } from '@/api/learn';
import { useT } from '@/i18n';
import { tick } from '@/lib/haptics';
import { go } from '@/shell/nav';
import { useColors } from '@/theme/theme';
import { layout, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Divider } from '@/ui/Bits';
import { Button } from '@/ui/Button';
import { ArrowRight, Exam, Shuffle } from '@/ui/icons';
import { RowsSkeleton } from '@/ui/Skeleton';
import { PracticeStats } from './PracticeStats';
import { QuizRow, ROW_TEXT_INSET } from './rows';
import { Heading, Rows } from './Section';

/**
 * Practice: how you're doing (accuracy, right and wrong, the streak; History from its head), the
 * one big action (10 questions from the chosen area, or Random), then the named quizzes.
 */
export function PracticePane({ field }: { field: string | undefined }) {
  const t = useT();
  const colors = useColors();
  const stats = usePracticeStats();
  const quizzes = useQuizzes({ field });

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
      <PracticeStats stats={stats.data} loading={stats.isPending} onHistory={go.practiceHistory} />

      <View style={styles.actions}>
        <Button size="lg" label={t('practice.startSet')} icon={Exam} trailingIcon={ArrowRight} style={styles.flex} onPress={() => go.practiceSession({ field })} />
        {field ? <Button size="lg" label={t('practice.random')} icon={Shuffle} kind="secondary" onPress={() => go.practiceSession({})} /> : null}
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
              {index > 0 ? <Divider inset={ROW_TEXT_INSET} /> : null}
              <QuizRow quiz={quiz} />
            </View>
          ))}
        </Rows>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingBottom: space.x5 },
  flex: { flex: 1 },
  pad: { paddingHorizontal: layout.screenPadding },
  actions: { flexDirection: 'row', gap: space.sm, paddingHorizontal: layout.screenPadding, paddingTop: space.xl },
});
