import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useCourse } from '@/api/learn';
import type { CourseDetail } from '@/api/types';
import { useRuleXp } from '@/api/xp';
import { useT } from '@/i18n';
import { go } from '@/shell/nav';
import { useColors } from '@/theme/theme';
import { layout, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Divider } from '@/ui/Bits';
import { Button } from '@/ui/Button';
import { Check } from '@/ui/icons';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { RowsSkeleton } from '@/ui/Skeleton';
import { ErrorState } from '@/ui/States';
import { Tap } from '@/ui/Tap';
import { ProgressBar } from '../xp/LevelMeter';
import { OutsideCourse } from './OutsideCourseScreen';
import { AreaName, useCourseXp, useKindLine } from './rows';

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

/**
 * One of our courses: what it is, how far you got and what it pays, then the steps in order with
 * the two XP moments (halfway and finish) marked where they happen. The bar at the bottom opens
 * the next step.
 */
function OurCourse({ course }: { course: CourseDetail }) {
  const t = useT();
  const colors = useColors();
  const xpOf = useRuleXp();
  const courseXp = useCourseXp();
  const kindLine = useKindLine();
  const [expanded, setExpanded] = useState(false);
  const total = course.items.length;
  const reached = course.my_progress?.last_position ?? 0;
  const done = !!course.my_progress?.completed_at;
  const halfwayAfter = total >= 2 ? Math.ceil(total / 2) : 0;
  const next = done ? course.items[0] : course.items[Math.min(reached, total - 1)];
  const open = (step: number) => {
    const item = course.items[step - 1];
    if (item) go.lesson(item.id, { id: course.id, step });
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <ScreenHeader />
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.intro}>
          <AreaName slug={course.field?.slug} variant="label" />
          <AppText variant="display" accessibilityRole="header">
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
            <AppText variant="label" tone={done ? 'accent' : 'text'} weight="semibold">
              {done ? t('learn.courseDone') : t('learn.progress', { done: reached, total })}
            </AppText>
            {!done && courseXp(total) ? (
              <AppText variant="label" style={{ color: colors.highlightText }}>
                {t('learn.upToXp', { n: courseXp(total) })}
              </AppText>
            ) : null}
          </View>
          <ProgressBar value={total ? reached / total : 0} />
        </View>

        <View style={[styles.steps, { backgroundColor: colors.surface, borderColor: colors.divider }]}>
          {course.items.map((item, index) => {
            const stepDone = item.step <= reached;
            const isNext = !done && item.step === reached + 1;
            return (
              <View key={item.id}>
                {index > 0 ? <Divider inset={layout.screenPadding + STEP_WIDTH} /> : null}
                <Tap feedback="fill" onPress={() => open(item.step)} style={styles.step} accessibilityState={{ checked: stepDone }}>
                  <AppText variant="mono" tone={stepDone || isNext ? 'text' : 'textTertiary'} style={styles.stepNumber}>
                    {String(item.step).padStart(2, '0')}
                  </AppText>
                  <View style={styles.flex}>
                    <AppText variant="body" weight={isNext ? 'semibold' : 'medium'}>
                      {item.title}
                    </AppText>
                    <AppText variant="caption" tone="textSecondary">
                      {kindLine(item)}
                    </AppText>
                  </View>
                  {stepDone ? (
                    <Check size={18} weight="bold" color={colors.accent} />
                  ) : isNext ? (
                    <AppText variant="micro" tone="text">
                      {t('learn.next')}
                    </AppText>
                  ) : null}
                </Tap>
                {item.step === halfwayAfter && xpOf('course.halfway') ? (
                  <Milestone label={t('learn.halfway')} xp={xpOf('course.halfway')} reached={reached >= halfwayAfter} />
                ) : null}
                {item.step === total && xpOf('course.completed') ? <Milestone label={t('learn.finishLine')} xp={xpOf('course.completed')} reached={done} /> : null}
              </View>
            );
          })}
        </View>
      </ScrollView>
      {next ? (
        <View style={[styles.bar, { backgroundColor: colors.surface, borderTopColor: colors.divider }]}>
          <Button
            block
            kind={done ? 'secondary' : 'primary'}
            label={done ? t('learn.reviewCourse') : reached > 0 ? t('learn.continueStep', { n: next.step, title: next.title }) : t('learn.startCourse')}
            onPress={() => open(next.step)}
          />
        </View>
      ) : null}
    </View>
  );
}

const STEP_WIDTH = 36;

/** Where a course pays its bonus: a quiet line between steps, the amount in the reward colour. */
function Milestone({ label, xp, reached }: { label: string; xp: number; reached: boolean }) {
  const colors = useColors();
  return (
    <View style={[styles.milestone, { borderTopColor: colors.divider }]}>
      <AppText variant="meta" tone={reached ? 'text' : 'textTertiary'}>
        {label}
      </AppText>
      <AppText variant="mono" style={{ color: colors.highlightText }}>
        {`+${xp} XP`}
      </AppText>
      {reached ? <Check size={14} weight="bold" color={colors.accent} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  scroll: { paddingBottom: space.x4 },
  intro: { paddingHorizontal: layout.screenPadding, paddingTop: space.sm, paddingBottom: space.xl, gap: space.sm },
  status: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: space.sm },
  steps: { borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth },
  step: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: layout.screenPadding, paddingVertical: space.md, minHeight: 56 },
  stepNumber: { width: STEP_WIDTH - space.md },
  milestone: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingLeft: layout.screenPadding + STEP_WIDTH,
    paddingRight: layout.screenPadding,
    paddingVertical: space.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  bar: { paddingHorizontal: layout.screenPadding, paddingVertical: space.sm, borderTopWidth: StyleSheet.hairlineWidth },
});
