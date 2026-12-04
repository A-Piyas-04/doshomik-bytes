import { createElement, memo } from 'react';
import { StyleSheet, View } from 'react-native';
import type { Course, LearnItem, Quiz, Ref } from '@/api/types';
import { useFields } from '@/api/research';
import { useRuleXp } from '@/api/xp';
import { countKey, useLang, useT } from '@/i18n';
import { hostOf } from '@/lib/share';
import { go } from '@/shell/nav';
import { useArea } from '@/theme/area';
import { useColors } from '@/theme/theme';
import { layout, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { ArrowUpRight, CaretRight, Check } from '@/ui/icons';
import { ProgressBar } from '@/ui/ProgressBar';
import { Tap } from '@/ui/Tap';
import { AreaGlyph, fieldName } from '../fields';
import { KindCounts, kindIcon, useKindLine } from './kinds';

/** The mark column of a Learn row: a 24 dp glyph in a 28 dp column. */
const MARK = 28;
/** Where a divider between Learn rows starts: under the text, past the mark. */
export const ROW_TEXT_INSET = layout.screenPadding + MARK + space.md;

/** The most XP one of our courses can pay: each lesson, halfway (2 steps or more) and finishing. */
export function useCourseXp(): (steps: number) => number {
  const xpOf = useRuleXp();
  return (steps) => steps * xpOf('learn_item.completed') + (steps >= 2 ? xpOf('course.halfway') : 0) + (steps > 0 ? xpOf('course.completed') : 0);
}

/**
 * The area's name in its own colour. Takes the area by slug (topics carry only the slug) and
 * names it from the cached list of areas.
 */
export function AreaName({ slug, variant = 'caption', separator }: { slug: string | null | undefined; variant?: 'caption' | 'label'; separator?: boolean }) {
  const lang = useLang();
  const area = useArea(slug);
  const fields = useFields();
  const field: Ref | undefined = fields.data?.find((f) => f.slug === slug);
  if (!slug || !field) return null;
  return (
    <>
      <AppText variant={variant} weight="semibold" style={{ color: area.ink }} numberOfLines={1}>
        {fieldName(field, lang)}
      </AppText>
      {separator ? (
        <AppText variant={variant} tone="textTertiary">
          ·
        </AppText>
      ) : null}
    </>
  );
}

/**
 * A course's or concept's mark: its area's glyph in the area's colour, bare (no tile), so a list
 * mixing areas can be scanned by area before a word is read.
 */
export function AreaMark({ slug, size = 24 }: { slug: string | null | undefined; size?: number }) {
  const area = useArea(slug);
  return (
    <View style={styles.mark}>
      <AreaGlyph slug={slug} size={size} weight="duotone" color={area.ink} />
    </View>
  );
}

/**
 * How far through a course: a 6 dp teal bar with "5 of 12" beside it, or, once finished, a check
 * and "Completed". `onBanner` draws it in cream for the ink Continue block.
 */
export function CourseProgress({ reached, total, completed, onBanner }: { reached: number; total: number; completed?: boolean; onBanner?: boolean }) {
  const t = useT();
  const colors = useColors();
  if (completed) {
    return (
      <View style={styles.progress}>
        <Check size={14} weight="bold" color={onBanner ? colors.onBanner : colors.accent} />
        <AppText variant="caption" weight="semibold" style={{ color: onBanner ? colors.onBanner : colors.accent }}>
          {t('learn.completed')}
        </AppText>
      </View>
    );
  }
  return (
    <View style={styles.progress} accessible accessibilityLabel={t('learn.lessonsDone', { done: reached, total })}>
      <ProgressBar
        value={total ? reached / total : 0}
        color={onBanner ? colors.onBanner : undefined}
        track={onBanner ? colors.bannerTrack : undefined}
        style={styles.progressBar}
      />
      <AppText variant="caption" weight="semibold" style={{ color: onBanner ? colors.onBanner : colors.textSecondary }}>
        {t('learn.stepOf', { n: reached, total })}
      </AppText>
    </View>
  );
}

/**
 * A course. The title is serif (courses read as editorial content, like papers), with its area
 * mark and name. Ours: the lesson count and what it can pay, then how far you got. Outside: the
 * site it runs on and its XP for finishing. A finished course says so in teal.
 */
export const CourseRow = memo(function CourseRow({ course }: { course: Course }) {
  const t = useT();
  const colors = useColors();
  const courseXp = useCourseXp();
  const xpOf = useRuleXp();
  const outside = !!course.external_url;
  const done = !!course.my_progress?.completed_at;
  const reached = course.my_progress?.last_position ?? 0;
  const started = !outside && !!course.my_progress && reached > 0;
  const reward = outside ? xpOf('external_course.completed') : courseXp(course.item_count);

  return (
    <Tap feedback="fill" onPress={() => go.course(course.id)} style={styles.item} accessibilityLabel={course.title}>
      <AreaMark slug={course.field?.slug} />
      <View style={styles.text}>
        <AppText variant="paperRow" numberOfLines={2}>
          {course.title}
        </AppText>
        <AreaName slug={course.field?.slug} />
        <View style={styles.meta}>
          {outside ? (
            <>
              <AppText variant="caption" tone="textSecondary" numberOfLines={1} style={styles.shrink}>
                {hostOf(course.external_url!)}
              </AppText>
              <ArrowUpRight size={12} weight="bold" color={colors.textSecondary} />
            </>
          ) : (
            <AppText variant="caption" tone="textSecondary" numberOfLines={1}>
              {t(countKey(course.item_count, 'learn.lessonOne', 'learn.lessonCount'), { n: course.item_count })}
            </AppText>
          )}
          {reward && !done ? (
            <>
              <AppText variant="caption" tone="textTertiary">
                ·
              </AppText>
              <AppText variant="caption" weight="semibold" numberOfLines={1} style={[styles.shrink, { color: colors.highlightText }]}>
                {outside ? t('xp.gained', { n: reward }) : t('learn.upToXp', { n: reward })}
              </AppText>
            </>
          ) : null}
        </View>
        {done || started ? <CourseProgress reached={reached} total={course.item_count} completed={done} /> : null}
      </View>
      <CaretRight size={16} color={colors.textTertiary} style={styles.chevron} />
    </Tap>
  );
});

/** A concept that has lessons, with the kinds of lesson it holds, counted. */
export interface Concept {
  slug: string | null;
  name: string;
  field: string | null;
  counts: Record<string, number>;
}

/**
 * A concept: the same anatomy as a course row (area mark, name, area) so Courses and Concepts read
 * as one family, but a plain sans name and glyph counts instead of progress. Opens the topic.
 */
export const ConceptRow = memo(function ConceptRow({ concept }: { concept: Concept }) {
  const colors = useColors();
  return (
    <Tap feedback="fill" onPress={() => go.topic(concept.slug!)} style={styles.item} accessibilityLabel={concept.name}>
      <AreaMark slug={concept.field} />
      <View style={styles.text}>
        <AppText variant="bodyStrong" numberOfLines={2}>
          {concept.name}
        </AppText>
        <AreaName slug={concept.field} />
        <View style={styles.counts}>
          <KindCounts counts={concept.counts} />
        </View>
      </View>
      <CaretRight size={16} color={colors.textTertiary} style={styles.chevron} />
    </Tap>
  );
});

/** A lesson outside a course (a concept's lessons, search): its kind glyph, title, kind and length. */
export const LessonRow = memo(function LessonRow({ item, done }: { item: Pick<LearnItem, 'id' | 'title' | 'kind' | 'duration_seconds'>; done?: boolean }) {
  const t = useT();
  const colors = useColors();
  const kindLine = useKindLine();
  return (
    <Tap feedback="fill" onPress={() => go.lesson(item.id)} style={styles.lesson} accessibilityState={{ checked: !!done }}>
      <View style={styles.mark}>
        {createElement(kindIcon(item.kind), { size: 22, color: colors.textSecondary })}
      </View>
      <View style={styles.text}>
        <AppText variant="body" weight="semibold" numberOfLines={2}>
          {item.title}
        </AppText>
        <AppText variant="caption" tone="textSecondary">
          {kindLine(item)}
        </AppText>
      </View>
      {done ? (
        <View accessible accessibilityLabel={t('learn.done')}>
          <Check size={18} weight="bold" color={colors.accent} />
        </View>
      ) : (
        <CaretRight size={16} color={colors.textTertiary} />
      )}
    </Tap>
  );
});

/**
 * A quiz: its concept's area glyph (the same mark as the concept's own row), the title, the concept,
 * then the length and your record: a teal check and your best run once you've finished it, "Not
 * attempted" before. The action on the right says what a tap does: Start, or Retake.
 */
export const QuizRow = memo(function QuizRow({ quiz, best = quiz.my_best }: { quiz: Quiz; best?: { correct: number; total: number } | null }) {
  const t = useT();
  const colors = useColors();
  const action = best ? t('practice.retake') : t('practice.startQuiz');
  return (
    <Tap feedback="fill" onPress={() => go.practiceSession({ quiz: quiz.id })} style={styles.item} accessibilityLabel={`${quiz.title}. ${action}`}>
      <AreaMark slug={quiz.topic?.field} />
      <View style={styles.text}>
        <AppText variant="bodyStrong" numberOfLines={2}>
          {quiz.title}
        </AppText>
        {quiz.topic ? (
          <AppText variant="caption" tone="textSecondary" numberOfLines={1}>
            {quiz.topic.name}
          </AppText>
        ) : null}
        <View style={styles.meta}>
          <AppText variant="caption" weight="medium" tone="textSecondary">
            {t(countKey(quiz.question_count, 'practice.questionOne', 'practice.questions'), { n: quiz.question_count })}
          </AppText>
          <AppText variant="caption" tone="textTertiary">
            ·
          </AppText>
          {best ? (
            <>
              <Check size={12} weight="bold" color={colors.accent} />
              <AppText variant="caption" weight="semibold" tone="accent">
                {t('practice.best', { c: best.correct, t: best.total })}
              </AppText>
            </>
          ) : (
            <AppText variant="caption" weight="medium" tone="textTertiary">
              {t('practice.notAttempted')}
            </AppText>
          )}
        </View>
      </View>
      <View style={styles.action}>
        <AppText variant="label" weight="semibold" tone="accent">
          {action}
        </AppText>
        <CaretRight size={14} weight="bold" color={colors.accent} />
      </View>
    </Tap>
  );
});

const styles = StyleSheet.create({
  item: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md, paddingHorizontal: layout.screenPadding, paddingVertical: space.lg },
  lesson: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: layout.screenPadding, paddingVertical: space.md, minHeight: 60 },
  mark: { width: MARK, alignItems: 'center' },
  text: { flex: 1, gap: space.xs },
  meta: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  counts: { marginTop: space.xxs },
  shrink: { flexShrink: 1 },
  chevron: { alignSelf: 'center' },
  action: { flexDirection: 'row', alignItems: 'center', gap: space.xxs, alignSelf: 'center', minHeight: 44 },
  progress: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: space.xs, maxWidth: 260 },
  progressBar: { flex: 1 },
});
