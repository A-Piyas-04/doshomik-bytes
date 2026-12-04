import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useQuiz, useQuizzes, useTopic } from '@/api/learn';
import type { Quiz } from '@/api/types';
import { useT } from '@/i18n';
import { go } from '@/shell/nav';
import { useColors } from '@/theme/theme';
import { layout, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Divider } from '@/ui/Bits';
import { Button } from '@/ui/Button';
import { Exam } from '@/ui/icons';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { RowsSkeleton } from '@/ui/Skeleton';
import { ErrorState } from '@/ui/States';
import { Tap } from '@/ui/Tap';
import { AreaName, LessonRow, QuizRow, ROW_TEXT_INSET } from './rows';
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
                    {index > 0 ? <Divider inset={ROW_TEXT_INSET} /> : null}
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
                    {index > 0 ? <Divider inset={ROW_TEXT_INSET} /> : null}
                    <QuizWithBest quiz={quiz} />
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

/** A concept's quiz, with the viewer's best finished run (a concept has few quizzes, so each is fetched). */
function QuizWithBest({ quiz }: { quiz: Quiz }) {
  const detail = useQuiz(quiz.id);
  return <QuizRow quiz={quiz} best={detail.data?.my_best} />;
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { paddingBottom: space.x5 },
  intro: { paddingHorizontal: layout.screenPadding, paddingTop: space.sm, gap: space.sm },
  practice: { alignSelf: 'flex-start', marginTop: space.sm },
});
