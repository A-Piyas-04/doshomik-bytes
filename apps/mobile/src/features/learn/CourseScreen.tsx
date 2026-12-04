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
import { ArrowRight, Check, Target } from '@/ui/icons';
import { ProgressBar } from '@/ui/ProgressBar';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { RowsSkeleton } from '@/ui/Skeleton';
import { ErrorState } from '@/ui/States';
import { Tap } from '@/ui/Tap';
import { JourneyStep, MilestoneIndicator, type StepState } from './journey';
import { LessonTypeIndicator } from './kinds';
import { OutsideCourse } from './OutsideCourseScreen';
import { AreaName, useCourseXp } from './rows';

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
  | { kind: 'milestone'; key: string; label: string; xp: number; passed: boolean };

/**
 * One of our courses, as a journey: what it is and how far you got (with what it can still pay),
 * then the steps on a rail with the two XP moments (halfway and finish) where they happen. The bar
 * at the bottom names the next lesson and continues it.
 */
function OurCourse({ course }: { course: CourseDetail }) {
  const t = useT();
  const colors = useColors();
  const xpOf = useRuleXp();
  const courseXp = useCourseXp();
  const [expanded, setExpanded] = useState(false);
  const total = course.items.length;
  const reached = course.my_progress?.last_position ?? 0;
  const done = !!course.my_progress?.completed_at;
  const halfwayAfter = total >= 2 ? Math.ceil(total / 2) : 0;
  const next = done ? course.items[0] : course.items[Math.min(reached, total - 1)];
  // A finished course leads into practice when its concepts have questions.
  const practiceTopics = usePracticeTopics(undefined, done);
  const practisable = done && course.items.some((item) => item.topic && practiceTopics.data?.some((topic) => topic.slug === item.topic!.slug));
  const open = (step: number) => {
    const item = course.items[step - 1];
    if (item) go.lesson(item.id, { id: course.id, step });
  };

  // The rail in order: each step, with the bonuses placed after the step that earns them.
  const entries: Entry[] = [];
  for (const item of course.items) {
    const passed = done || item.step <= reached;
    entries.push({ kind: 'step', item, passed, state: passed ? 'done' : item.step === reached + 1 ? 'current' : 'upcoming' });
    if (item.step === halfwayAfter && xpOf('course.halfway')) {
      entries.push({ kind: 'milestone', key: 'halfway', label: t('learn.halfway'), xp: xpOf('course.halfway'), passed: done || reached >= halfwayAfter });
    }
    if (item.step === total && xpOf('course.completed')) {
      entries.push({ kind: 'milestone', key: 'finish', label: t('learn.finishLine'), xp: xpOf('course.completed'), passed: done });
    }
  }
  // A segment of the rail is teal once the entry above it has been passed.
  const above = (i: number) => (i === 0 ? null : entries[i - 1]!.passed);
  const below = (i: number) => (i === entries.length - 1 ? null : entries[i]!.passed);

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <ScreenHeader />
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.intro}>
          <AreaName slug={course.field?.slug} variant="label" />
          <AppText variant="paperTitle" accessibilityRole="header">
            {course.title}
          </AppText>
          {course.description ? (
            <Tap feedback="none" onPress={() => setExpanded((value) => !value)} accessibilityHint={t('common.more')}>
              <AppText variant="body" tone="textSecondary" numberOfLines={expanded ? undefined : 3}>
                {course.description}
              </AppText>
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

        <View style={[styles.steps, { backgroundColor: colors.surface, borderColor: colors.divider }]}>
          {entries.map((entry, i) => (
            <Fragment key={entry.kind === 'step' ? entry.item.id : entry.key}>
              {entry.kind === 'step' ? (
                <JourneyStep item={entry.item} state={entry.state} above={above(i)} below={below(i)} onPress={() => open(entry.item.step)} />
              ) : (
                <MilestoneIndicator label={entry.label} xp={entry.xp} reached={entry.passed} above={above(i)} below={below(i)} />
              )}
            </Fragment>
          ))}
        </View>
      </ScrollView>
      {next ? (
        <View style={[styles.bar, { backgroundColor: colors.surface, borderTopColor: colors.divider }]}>
          {done ? (
            practisable ? (
              <>
                <Button icon={Target} label={t('learn.practiseCourse')} style={styles.flex} onPress={() => go.practiceSession({ course: course.id })} />
                <Button kind="secondary" label={t('learn.reviewShort')} onPress={() => open(next.step)} />
              </>
            ) : (
              <Button block kind="secondary" label={t('learn.reviewCourse')} onPress={() => open(next.step)} />
            )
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
  intro: { paddingHorizontal: layout.screenPadding, paddingTop: space.sm, paddingBottom: space.xxl, gap: space.sm },
  status: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: space.md },
  doneLine: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  steps: { borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth, paddingVertical: space.xs },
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
