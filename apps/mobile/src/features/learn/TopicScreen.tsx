import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { usePracticeTopics, useQuizzes, useTopic } from '@/api/learn';
import { useT } from '@/i18n';
import { go } from '@/shell/nav';
import { useColors } from '@/theme/theme';
import { layout, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Divider } from '@/ui/Bits';
import { Button } from '@/ui/Button';
import { Target } from '@/ui/icons';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { RowsSkeleton } from '@/ui/Skeleton';
import { ErrorState } from '@/ui/States';
import { Tap } from '@/ui/Tap';
import { Wash } from '@/ui/Wash';
import { useArea } from '@/theme/area';
import { AreaName, ExamRow, LessonRow, ROW_TEXT_INSET } from './rows';
import { Heading, Rows } from './Section';
import { SmoothHeight } from '@/ui/Reveal';

/**
 * A concept: what it is (its head washed in its area's colour, fading into the page, as a course's
 * is), its lessons and its exams on sheets, and practice on it.
 */
export function TopicScreen({ slug }: { slug: string }) {
  const t = useT();
  const colors = useColors();
  const topic = useTopic(slug);
  const quizzes = useQuizzes({ kind: 'concept', topic: slug });
  // Offer practice only when the concept has questions (from the cached list of practisable concepts).
  const practisable = usePracticeTopics().data?.some((topic) => topic.slug === slug);
  const [expanded, setExpanded] = useState(false);
  const area = useArea(topic.data?.field?.slug);

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <ScreenHeader />
      {topic.isPending ? <RowsSkeleton rows={3} /> : null}
      {topic.isError ? <ErrorState onRetry={() => void topic.refetch()} /> : null}
      {topic.data ? (
        <ScrollView contentContainerStyle={styles.scroll}>
          <View style={styles.intro}>
            <Wash color={area.solid} until={1} />
            <AreaName slug={topic.data.field?.slug} variant="label" />
            <AppText variant="display" accessibilityRole="header">
              {topic.data.name}
            </AppText>
            {topic.data.summary ? (
              <Tap feedback="none" onPress={() => setExpanded((value) => !value)} accessibilityHint={t('common.more')}>
                <SmoothHeight>
                  <AppText variant="body" tone="textSecondary" numberOfLines={expanded ? undefined : 4}>
                    {topic.data.summary}
                  </AppText>
                </SmoothHeight>
              </Tap>
            ) : null}
            {practisable ? (
              <Button label={t('learn.practiseConcept')} icon={Target} kind="secondary" onPress={() => go.practiceSession({ topic: slug })} style={styles.practice} />
            ) : null}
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
              <Heading label={t('exam.conceptExams')} />
              <Rows>
                {quizzes.items.map((quiz, index) => (
                  <View key={quiz.id}>
                    {index > 0 ? <Divider inset={ROW_TEXT_INSET} /> : null}
                    <ExamRow quiz={quiz} />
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

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { paddingBottom: space.x5 },
  // The area's colour washes down the head and fades into the page.
  intro: { paddingHorizontal: layout.screenPadding, paddingTop: space.sm, paddingBottom: space.sm, gap: space.sm, overflow: 'hidden' },
  practice: { alignSelf: 'flex-start', marginTop: space.sm },
});
