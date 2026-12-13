import { Fragment, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useCourse, usePracticeTopics } from '@/api/learn';
import type { CourseDetail } from '@/api/types';
import { useRuleXp } from '@/api/xp';
import { useT } from '@/i18n';
import { go } from '@/shell/nav';
import { useColors } from '@/theme/theme';
import { layout, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Button } from '@/ui/Button';
import { ArrowRight, Check, Exam, Question, Target } from '@/ui/icons';
import { ProgressBar } from '@/ui/ProgressBar';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { RowsSkeleton } from '@/ui/Skeleton';
import { ErrorState } from '@/ui/States';
import { Tap } from '@/ui/Tap';
import { ChapterQuizStop, ExamStop } from './exam';
import { type Chapter, ChapterMark, chaptersOf, JourneyStep, MilestoneIndicator, type StepState } from './journey';
import { LessonTypeIndicator } from './kinds';
import { OutsideCourse } from './OutsideCourseScreen';
import { AreaName, useCourseXp } from './rows';
import { EDGE, SheetGap } from '@/ui/Raised';
import { Wash } from '@/ui/Wash';
import { useArea } from '@/theme/area';
import { SmoothHeight } from '@/ui/Reveal';

/** A course: ours shows its steps; a free outside course gets its own page (OutsideCourse). */
export function CourseScreen({ id }: { id: string }) {
  const colors = useColors();
  const course = useCourse(id);

  if (course.isPending || course.isError || !course.data) {
    return (
      <View style={[styles.root, { backgroundColor: colors.bg }]}>
        <ScreenHeader />
        {course.isPending ? <RowsSkeleton rows={4} /> : <ErrorState onRetry={() => void course.refetch()} />}
      </View>
    );
  }
  return course.data.external_url ? <OutsideCourse course={course.data} /> : <OurCourse course={course.data} />;
}

type Entry =
  | { kind: 'step'; item: CourseDetail['items'][number]; state: StepState; passed: boolean }
  | { kind: 'milestone'; key: string; label: string; xp: number; passed: boolean }
  | { kind: 'chapter'; chapter: Chapter; passed: boolean }
  | { kind: 'quiz'; chapter: Chapter; quiz: NonNullable<Chapter['quiz']>; passed: boolean }
  | { kind: 'exam'; exam: NonNullable<CourseDetail['exam']>; passed: boolean };

/**
 * One of our courses, as a journey: what it is and how far you got (with what it can still pay),
 * then the steps on a rail, headed by chapter wherever the concept changes (watch, work it through,
 * try it, one concept at a time), each chapter ending on its quiz, with the two XP moments (halfway
 * and finish) where they happen, and the course's exam as the last stop (open at any time). The bar
 * at the bottom names the next lesson and continues it, or, right after a chapter whose quiz you
 * haven't taken, offers that quiz first; once the course is done it offers the exam and practice.
 */
function OurCourse({ course }: { course: CourseDetail }) {
  const t = useT();
  const colors = useColors();
  const xpOf = useRuleXp();
  const courseXp = useCourseXp();
  const area = useArea(course.field?.slug);
  const [expanded, setExpanded] = useState(false);
  // A chapter quiz skipped from the bar on this visit: the bar goes on to the next lesson instead.
  const [skippedQuiz, setSkippedQuiz] = useState<string | null>(null);
  const total = course.items.length;
  const reached = course.my_progress?.last_position ?? 0;
  const done = !!course.my_progress?.completed_at;
  const halfwayAfter = total >= 2 ? Math.ceil(total / 2) : 0;
  const next = done ? course.items[0] : course.items[Math.min(reached, total - 1)];
  const exam = course.exam;
  const examPassed = !!exam?.my_best?.passed;
  // A finished course leads into practice when its concepts have questions (an exam means they do).
  const practiceTopics = usePracticeTopics(undefined, done && !exam);
  const practisable =
    done && (!!exam || course.items.some((item) => item.topic && practiceTopics.data?.some((topic) => topic.slug === item.topic!.slug)));
  const open = (step: number) => {
    const item = course.items[step - 1];
    if (item) go.lesson(item.id, { id: course.id, step });
  };

  // The rail in order: each step under its chapter's heading, with the bonuses placed after the
  // step that earns them and the chapter's quiz after its last step and bonuses. A chapter counts
  // as passed once you've reached its first step, so the rail stays teal as far as you've come.
  const { chapters, headed } = chaptersOf(course);
  const startsAt = new Map(headed ? chapters.map((chapter) => [chapter.first, chapter]) : []);
  const quizAfter = new Map(chapters.flatMap((chapter) => (chapter.quiz ? [[chapter.last, chapter] as const] : [])));
  // Just finished a chapter whose quiz you haven't taken: the bar offers the quiz before going on.
  const quizNext = !done && reached > 0 ? quizAfter.get(reached) : undefined;
  const pendingQuiz = quizNext?.quiz && !quizNext.quiz.my_best && quizNext.quiz.id !== skippedQuiz ? quizNext : undefined;
  const entries: Entry[] = [];
  for (const item of course.items) {
    const chapter = startsAt.get(item.step);
    if (chapter) entries.push({ kind: 'chapter', chapter, passed: done || reached >= chapter.first - 1 });
    const passed = done || item.step <= reached;
    entries.push({ kind: 'step', item, passed, state: passed ? 'done' : item.step === reached + 1 ? 'current' : 'upcoming' });
    if (item.step === halfwayAfter && xpOf('course.halfway')) {
      entries.push({ kind: 'milestone', key: 'halfway', label: t('learn.halfway'), xp: xpOf('course.halfway'), passed: done || reached >= halfwayAfter });
    }
    if (item.step === total && xpOf('course.completed')) {
      entries.push({ kind: 'milestone', key: 'finish', label: t('learn.finishLine'), xp: xpOf('course.completed'), passed: done });
    }
    const ending = quizAfter.get(item.step);
    if (ending?.quiz) entries.push({ kind: 'quiz', chapter: ending, quiz: ending.quiz, passed: done || reached >= ending.last });
  }
  if (exam) entries.push({ kind: 'exam', exam, passed: examPassed });
  // Each chapter is its own sheet (owner, 5 Dec 2026: sections must tell apart), so the entries
  // split wherever a chapter starts; the bonuses and the exam stay in the sheet they follow.
  const groups: { start: number; end: number }[] = [];
  entries.forEach((entry, i) => {
    if (i === 0 || entry.kind === 'chapter') groups.push({ start: i, end: i });
    else groups[groups.length - 1]!.end = i;
  });
  const starts = new Set(groups.map((group) => group.start));
  const ends = new Set(groups.map((group) => group.end));
  // A segment of the rail is teal once the entry above it has been passed. The rail stops at a
  // sheet's edge.
  const above = (i: number) => (starts.has(i) ? null : entries[i - 1]!.passed);
  const below = (i: number) => (ends.has(i) ? null : entries[i]!.passed);

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <ScreenHeader />
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.intro}>
          <Wash color={area.solid} until={1} />
          <AreaName slug={course.field?.slug} variant="label" />
          <AppText variant="paperTitle" accessibilityRole="header">
            {course.title}
          </AppText>
          {course.description ? (
            <Tap feedback="none" onPress={() => setExpanded((value) => !value)} accessibilityHint={t('common.more')}>
              <SmoothHeight>
                <AppText variant="body" tone="textSecondary" numberOfLines={expanded ? undefined : 3}>
                  {course.description}
                </AppText>
              </SmoothHeight>
            </Tap>
          ) : null}
          <View style={styles.status}>
            {done ? (
              <View style={styles.doneLine}>
                <Check size={16} weight="bold" color={colors.accent} />
                <AppText variant="label" weight="semibold" tone="accent">
                  {t('learn.courseDone')}
                </AppText>
              </View>
            ) : (
              <AppText variant="label" weight="semibold">
                {t('learn.lessonsDone', { done: reached, total })}
              </AppText>
            )}
            {!done && courseXp(total) ? (
              <AppText variant="label" weight="semibold" style={{ color: colors.highlightText }}>
                {t('learn.upToXp', { n: courseXp(total) })}
              </AppText>
            ) : null}
          </View>
          <ProgressBar value={done ? 1 : total ? reached / total : 0} />
        </View>

        {groups.map((group, g) => (
          <Fragment key={group.start}>
            {g > 0 ? <SheetGap /> : null}
            <View
              style={[
                styles.steps,
                { backgroundColor: colors.surface, borderColor: colors.border },
                g === 0 ? styles.firstSheet : null,
                g === groups.length - 1 ? { borderBottomColor: colors.edge, borderBottomWidth: EDGE.bottom } : null,
              ]}
            >
              {entries.slice(group.start, group.end + 1).map((entry, k) => {
                const i = group.start + k;
                return (
                  <Fragment
                    key={
                      entry.kind === 'step'
                        ? entry.item.id
                        : entry.kind === 'exam'
                          ? 'exam'
                          : entry.kind === 'chapter'
                            ? `chapter-${entry.chapter.n}`
                            : entry.kind === 'quiz'
                              ? `quiz-${entry.quiz.id}`
                              : entry.key
                    }
                  >
                    {entry.kind === 'step' ? (
                      <JourneyStep item={entry.item} state={entry.state} above={above(i)} below={below(i)} onPress={() => open(entry.item.step)} />
                    ) : entry.kind === 'chapter' ? (
                      <ChapterMark chapter={entry.chapter} above={above(i)} below={below(i)} />
                    ) : entry.kind === 'quiz' ? (
                      <ChapterQuizStop
                        quiz={entry.quiz}
                        n={entry.chapter.n}
                        chapterDone={entry.passed}
                        above={above(i)}
                        below={below(i)}
                        onPress={() => go.exam(entry.quiz.id)}
                      />
                    ) : entry.kind === 'exam' ? (
                      <ExamStop exam={entry.exam} courseDone={done} onPress={() => go.exam(entry.exam.id)} />
                    ) : (
                      <MilestoneIndicator label={entry.label} xp={entry.xp} reached={entry.passed} above={above(i)} below={below(i)} />
                    )}
                  </Fragment>
                );
              })}
            </View>
          </Fragment>
        ))}
      </ScrollView>
      {next ? (
        <View style={[styles.bar, { backgroundColor: colors.surface, borderTopColor: colors.border }]}>
          {done ? (
            exam ? (
              // The exam leads until it is passed; then practice does, with the exam a tap away.
              examPassed ? (
                <>
                  <Button kind="practice" icon={Target} label={t('learn.practiseCourse')} style={styles.flex} onPress={() => go.practiceSession({ course: course.id })} />
                  <Button kind="secondary" icon={Exam} label={t('exam.retakeShort')} onPress={() => go.exam(exam.id)} />
                </>
              ) : (
                <>
                  <Button kind="practice" icon={Exam} label={exam.my_best ? t('exam.retake') : t('exam.take')} style={styles.flex} onPress={() => go.exam(exam.id)} />
                  <Button kind="secondary" icon={Target} label={t('learn.practiseShort')} onPress={() => go.practiceSession({ course: course.id })} />
                </>
              )
            ) : practisable ? (
              <>
                <Button kind="practice" icon={Target} label={t('learn.practiseCourse')} style={styles.flex} onPress={() => go.practiceSession({ course: course.id })} />
                <Button kind="secondary" label={t('learn.reviewShort')} onPress={() => open(next.step)} />
              </>
            ) : (
              <Button block kind="secondary" label={t('learn.reviewCourse')} onPress={() => open(next.step)} />
            )
          ) : pendingQuiz?.quiz ? (
            // The chapter you just finished has a quiz you haven't taken: it comes before the next lesson.
            <>
              <Button
                kind="practice"
                icon={Question}
                label={t('quiz.takeChapter', { n: pendingQuiz.n })}
                style={styles.flex}
                onPress={() => go.practiceSession({ quiz: pendingQuiz.quiz!.id })}
              />
              <Button
                kind="secondary"
                label={t('quiz.skip')}
                accessibilityHint={t('learn.nextLesson')}
                onPress={() => {
                  setSkippedQuiz(pendingQuiz.quiz!.id);
                  open(next.step);
                }}
              />
            </>
          ) : (
            <>
              <View style={styles.nextText}>
                <LessonTypeIndicator kind={next.kind} extra={t('learn.lessonN', { n: next.step })} />
                <AppText variant="bodyStrong" numberOfLines={1}>
                  {next.title}
                </AppText>
              </View>
              <Button label={reached > 0 ? t('learn.continue') : t('learn.start')} trailingIcon={ArrowRight} onPress={() => open(next.step)} />
            </>
          )}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { paddingBottom: space.x4 },
  // The area's colour washes down the head and fades into the page.
  intro: { paddingHorizontal: layout.screenPadding, paddingTop: space.sm, paddingBottom: space.xxl, gap: space.sm, overflow: 'hidden' },
  status: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: space.md },
  doneLine: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  // A chapter's sheet. The first starts on a hairline under the intro; the gaps between sheets
  // (SheetGap) draw their own edges; the last ends on the ledge.
  steps: { paddingBottom: space.xs },
  firstSheet: { borderTopWidth: StyleSheet.hairlineWidth },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: layout.screenPadding,
    paddingVertical: space.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  nextText: { flex: 1, gap: space.xxs },
  flex: { flex: 1 },
});
