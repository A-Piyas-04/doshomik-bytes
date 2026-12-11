import { memo, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import type { CourseDetail, LearnItem } from '@/api/types';
import { useT } from '@/i18n';
import { useArea } from '@/theme/area';
import { useColors } from '@/theme/theme';
import { layout, radius, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { ArrowRight, Check, Play } from '@/ui/icons';
import { Tap } from '@/ui/Tap';
import { Wash } from '@/ui/Wash';
import { LessonTypeIndicator, minutesOf } from './kinds';

export type StepState = 'done' | 'current' | 'upcoming';

/**
 * A segment of the rail between two entries: `true` once the path has passed through it (teal),
 * `false` ahead of you (the soft outline), `null` where there is no neighbour.
 */
export type Segment = boolean | null;

const RAIL = 24;
const MARKER = 24;

/**
 * One step of a course on the journey rail. The marker says where you are: a filled teal square
 * with a check once done, a teal outline with a play mark on the step you're on (its whole row
 * washed in teal), and an empty outline for the steps ahead. The rail between markers fills teal
 * as far as you've come. The kind of lesson shows as its glyph and name under the title, and the
 * step number sits on the right (the current step gets an arrow instead).
 */
export const JourneyStep = memo(function JourneyStep({
  item,
  state,
  above,
  below,
  onPress,
}: {
  item: Pick<LearnItem, 'title' | 'kind' | 'duration_seconds'> & { step: number };
  state: StepState;
  above: Segment;
  below: Segment;
  onPress: () => void;
}) {
  const t = useT();
  const colors = useColors();
  const current = state === 'current';
  const label = [`${item.step}. ${item.title}`, state === 'done' ? t('learn.done') : current ? t('learn.upNext') : null].filter(Boolean).join(', ');
  return (
    <Tap
      feedback="fill"
      onPress={onPress}
      accessibilityLabel={label}
      accessibilityState={{ checked: state === 'done' }}
      style={[styles.step, current ? { backgroundColor: colors.accentWash } : null]}
    >
      <Rail above={above} below={below}>
        <View
          style={[
            styles.marker,
            state === 'done'
              ? { backgroundColor: colors.accent, borderColor: colors.accent }
              : current
                ? { backgroundColor: colors.surface, borderColor: colors.accent }
                : { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          {state === 'done' ? (
            <Check size={14} weight="bold" color={colors.onAccent} />
          ) : current ? (
            <Play size={11} weight="fill" color={colors.accent} style={styles.playNudge} />
          ) : null}
        </View>
      </Rail>
      <View style={styles.text}>
        <AppText variant="body" weight={current ? 'bold' : 'semibold'} numberOfLines={2}>
          {item.title}
        </AppText>
        <LessonTypeIndicator kind={item.kind} extra={minutesOf(item, t)} />
      </View>
      <View style={styles.trailing}>
        {current ? (
          <ArrowRight size={18} weight="bold" color={colors.accent} />
        ) : (
          <AppText variant="mono" tone="textTertiary">
            {String(item.step).padStart(2, '0')}
          </AppText>
        )}
      </View>
    </Tap>
  );
});

/**
 * Where a course pays a bonus (halfway, the finish), on the same rail as the steps: a small gold
 * diamond, filled once reached, then its name and "+20 XP" in gold. Gold is XP's colour, so the
 * reward reads as a reward and not as another step.
 */
export function MilestoneIndicator({ label, xp, reached, above, below }: { label: string; xp: number; reached: boolean; above: Segment; below: Segment }) {
  const t = useT();
  const colors = useColors();
  return (
    <View style={styles.milestone} accessible accessibilityLabel={`${label}, ${t('xp.gained', { n: xp })}${reached ? `, ${t('learn.reached')}` : ''}`}>
      <Rail above={above} below={below}>
        <View style={[styles.diamond, { borderColor: colors.highlight, backgroundColor: reached ? colors.highlight : colors.surface }]} />
      </Rail>
      <View style={styles.milestoneText}>
        <AppText variant="label" weight="semibold" tone={reached ? 'text' : 'textSecondary'}>
          {label}
        </AppText>
        <AppText variant="mono" weight="semibold" style={{ color: colors.highlightText }}>
          {t('xp.gained', { n: xp })}
        </AppText>
        {reached ? <Check size={14} weight="bold" color={colors.accent} /> : null}
      </View>
    </View>
  );
}

/** A chapter of a course: a run of steps on one concept, from step `first` to `last`, and its quiz. */
export interface Chapter {
  n: number;
  first: number;
  last: number;
  name: string;
  field: string | null;
  quiz: NonNullable<CourseDetail['chapters']>[number]['quiz'];
}

/**
 * A course's chapters as the server reads them: runs of consecutive steps that share a concept
 * (courses are written as chapters: watch, work it through, try it), each with its quiz.
 * `headed` says whether the rail heads them: not when it wouldn't help (one chapter only, or every
 * step its own chapter), unless a chapter has a quiz: "Chapter 1 quiz" needs its Chapter 1 above it.
 */
export function chaptersOf(course: Pick<CourseDetail, 'chapters' | 'items'>): { chapters: Chapter[]; headed: boolean } {
  const chapters = (course.chapters ?? []).map((chapter) => ({
    n: chapter.n,
    first: chapter.first_step,
    last: chapter.last_step,
    name: chapter.topic?.name ?? '',
    field: chapter.topic?.field ?? null,
    quiz: chapter.quiz && chapter.quiz.question_count > 0 ? chapter.quiz : null,
  }));
  const helps = chapters.length > 1 && chapters.length < course.items.length;
  return { chapters, headed: helps || chapters.some((chapter) => chapter.quiz) };
}

/**
 * Where a chapter starts: the head of its sheet, washed in the area's colour (fading down), with a
 * short tick on the rail and the concept's name in the area's colour under "Chapter 2" in small
 * type. It is a heading, not a stop, so it has no marker to fill; the rail runs on from it.
 */
export function ChapterMark({ chapter, above, below }: { chapter: Chapter; above: Segment; below: Segment }) {
  const t = useT();
  const area = useArea(chapter.field);
  return (
    <View style={styles.chapter} accessible accessibilityRole="header" accessibilityLabel={t('learn.chapterLabel', { n: chapter.n, name: chapter.name })}>
      <Wash color={area.solid} until={1} />
      <Rail above={above} below={below}>
        <View style={[styles.tick, { backgroundColor: area.ink }]} />
      </Rail>
      <View style={styles.chapterText}>
        <AppText variant="caption" weight="semibold" tone="textTertiary">
          {t('learn.chapterN', { n: chapter.n })}
        </AppText>
        <AppText variant="bodyStrong" style={{ color: area.ink }} numberOfLines={1}>
          {chapter.name}
        </AppText>
      </View>
    </View>
  );
}

/** The rail through a row: the segment above, the row's marker, the segment below. */
export function Rail({ above, below, children }: { above: Segment; below: Segment; children: ReactNode }) {
  const colors = useColors();
  const tone = (segment: Segment) => (segment === null ? 'transparent' : segment ? colors.accent : colors.border);
  return (
    <View style={styles.rail}>
      <View style={[styles.line, { backgroundColor: tone(above) }]} />
      {children}
      <View style={[styles.line, { backgroundColor: tone(below) }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  step: { flexDirection: 'row', alignItems: 'stretch', gap: space.md, paddingHorizontal: layout.screenPadding, minHeight: 68 },
  rail: { width: RAIL, alignItems: 'center' },
  line: { width: 2, flex: 1 },
  marker: { width: MARKER, height: MARKER, borderRadius: radius.xs, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  // A triangle's weight sits left of its box; nudged right it reads as centred.
  playNudge: { marginLeft: 1 },
  text: { flex: 1, justifyContent: 'center', gap: space.xs, paddingVertical: space.md },
  trailing: { minWidth: 24, alignItems: 'flex-end', justifyContent: 'center' },
  milestone: { flexDirection: 'row', alignItems: 'stretch', gap: space.md, paddingHorizontal: layout.screenPadding, minHeight: 44 },
  diamond: { width: 12, height: 12, borderWidth: 2, borderRadius: 2, transform: [{ rotate: '45deg' }], marginVertical: space.xxs },
  milestoneText: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.sm },
  chapter: { flexDirection: 'row', alignItems: 'stretch', gap: space.md, paddingHorizontal: layout.screenPadding, minHeight: 64, overflow: 'hidden' },
  tick: { width: 14, height: 2, marginVertical: space.xs },
  chapterText: { flex: 1, justifyContent: 'center', paddingTop: space.lg, paddingBottom: space.sm },
});
