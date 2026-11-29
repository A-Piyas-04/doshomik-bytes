import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useQuiz, useQuizzes, useTopic } from '@/api/learn';
import type { Quiz } from '@/api/types';
import { countKey, useT } from '@/i18n';
import { go } from '@/shell/nav';
import { useColors } from '@/theme/theme';
import { layout, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Divider } from '@/ui/Bits';
import { Button } from '@/ui/Button';
import { CaretRight, Exam } from '@/ui/icons';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { RowsSkeleton } from '@/ui/Skeleton';
import { ErrorState } from '@/ui/States';
import { Tap } from '@/ui/Tap';
import { AreaName, LessonRow } from './rows';
import { Heading, Rows } from './Section';

/** A concept: what it is, its lessons and its quizzes, and practice on it. */
export function TopicScreen({ slug }: { slug: string }) {
  const t = useT();
  const colors = useColors();
  const topic = useTopic(slug);
  const quizzes = useQuizzes({ topic: slug });
  const [expanded, setExpanded] = useState(false);

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <ScreenHeader />
      {topic.isPending ? <RowsSkeleton rows={3} /> : null}
      {topic.isError ? <ErrorState onRetry={() => void topic.refetch()} /> : null}
      {topic.data ? (
        <ScrollView contentContainerStyle={styles.scroll}>
          <View style={styles.intro}>
            <AreaName slug={topic.data.field?.slug} variant="label" />
            <AppText variant="display" accessibilityRole="header">
              {topic.data.name}
            </AppText>
            {topic.data.summary ? (
              <Tap feedback="none" onPress={() => setExpanded((value) => !value)} accessibilityHint={t('common.more')}>
                <AppText variant="body" tone="textSecondary" numberOfLines={expanded ? undefined : 4}>
                  {topic.data.summary}
                </AppText>
              </Tap>
            ) : null}
            <Button label={t('learn.practiseConcept')} icon={Exam} kind="secondary" onPress={() => go.practiceSession({ topic: slug })} style={styles.practice} />
          </View>
          {topic.data.learn_items.length ? (
            <>
              <Heading label={t('learn.lessons')} />
              <Rows>
                {topic.data.learn_items.map((item, index) => (
                  <View key={item.id}>
                    {index > 0 ? <Divider inset={layout.screenPadding + 32} /> : null}
                    <LessonRow item={item} />
                  </View>
                ))}
              </Rows>
            </>
          ) : null}
          {quizzes.items.length ? (
            <>
              <Heading label={t('learn.quizzes')} />
              <Rows>
                {quizzes.items.map((quiz, index) => (
                  <View key={quiz.id}>
                    {index > 0 ? <Divider /> : null}
                    <QuizRow quiz={quiz} />
                  </View>
                ))}
              </Rows>
            </>
          ) : null}
        </ScrollView>
      ) : null}
    </View>
  );
}

/** A quiz with the viewer's best finished run, if any. */
function QuizRow({ quiz }: { quiz: Quiz }) {
  const t = useT();
  const colors = useColors();
  const detail = useQuiz(quiz.id);
  const best = detail.data?.my_best;
  return (
    <Tap feedback="fill" onPress={() => go.practiceSession({ quiz: quiz.id })} style={styles.quiz}>
      <View style={styles.flex}>
        <AppText variant="bodyStrong">{quiz.title}</AppText>
        <AppText variant="caption" tone="textSecondary">
          {t(countKey(quiz.question_count, 'practice.questionOne', 'practice.questions'), { n: quiz.question_count })}
        </AppText>
      </View>
      {best ? (
        <AppText variant="mono" tone="text">
          {t('practice.best', { c: best.correct, t: best.total })}
        </AppText>
      ) : null}
      <CaretRight size={16} color={colors.textTertiary} />
    </Tap>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1, gap: 2 },
  scroll: { paddingBottom: space.x5 },
  intro: { paddingHorizontal: layout.screenPadding, paddingTop: space.sm, gap: space.sm },
  practice: { alignSelf: 'flex-start', marginTop: space.sm },
  quiz: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: layout.screenPadding, paddingVertical: space.md, minHeight: 56 },
});
