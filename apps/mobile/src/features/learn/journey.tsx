import { memo, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import type { CourseDetail, LearnItem } from '@/api/types';
import { useT } from '@/i18n';
import { hasBengali } from '@/lib/script';
import { displayFamily } from '@/theme/fonts';
import { useColors } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { ArrowRight, Check, Play } from '@/ui/icons';
import { Tap } from '@/ui/Tap';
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
 * One step of a course on the journey rail, inside its chapter's card. The marker says where you
 * are: a filled teal square with a check once done (the title steps back to secondary), a teal
 * outline with a play mark on the step you're on, and an empty outline for the steps ahead. The
 * rail between markers fills teal as far as you've come. The kind of lesson shows as its glyph and
 * name under the title, and the step number sits on the right; the step you're on gets a small
 * raised teal arrow button there instead. No row is washed (owner, 14 Dec 2026: the tinted rows
 * read murky next to the paper page's solid blocks).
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
      style={styles.step}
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
        <AppText variant="body" weight={current ? 'bold' : 'semibold'} tone={state === 'done' ? 'textSecondary' : 'text'} numberOfLines={2}>
          {item.title}
        </AppText>
        <LessonTypeIndicator kind={item.kind} extra={minutesOf(item, t)} />
      </View>
      <View style={styles.trailing}>
        {current ? (
          <View style={[styles.go, { backgroundColor: colors.accent, borderColor: colors.accentEdge }]}>
            <ArrowRight size={16} weight="bold" color={colors.onAccent} />
          </View>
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
 * The course page's card (owner, 14 Dec 2026: the course page should read like the paper page).
 * The same layered depth as the paper brief's section cards, in the chapter's area colour instead
 * of the brief's yellow: a white face on a 2 dp rim and a 5 dp ledge, with a solid back layer offset
 * down and right. `edge` colours the rim, ledge and back (an area's ledge shade from useWashBlock,
 * or practiceEdge for the exam). Cards rise in one after another (`order`).
 */
export function JourneyCard({ edge, order = 0, children }: { edge: string; order?: number; children: ReactNode }) {
  const colors = useColors();
  return (
    <Animated.View entering={FadeInDown.duration(280).delay(Math.min(order, 6) * 60)} style={styles.cardWrap}>
      <View style={[styles.cardBack, { backgroundColor: edge }]} />
      <View style={[styles.cardFront, { backgroundColor: colors.surface, borderColor: edge }]}>{children}</View>
    </Animated.View>
  );
}

/**
 * A chapter's heading band, the top of its card: the area's wash, ruled off from the steps by the
 * rim colour. "CHAPTER 2" in small mono caps, then the concept's name centred in the display face
 * with a hard coloured emboss, like the paper brief's section titles. A teal check sits in the
 * corner once the chapter is finished: every step done and its quiz, if any, passed.
 */
export function ChapterBand({ chapter, face, edge, complete }: { chapter: Chapter; face: string; edge: string; complete: boolean }) {
  const t = useT();
  const colors = useColors();
  const bengali = hasBengali(chapter.name);
  return (
    <View
      style={[styles.band, { backgroundColor: face, borderBottomColor: edge }]}
      accessible
      accessibilityRole="header"
      accessibilityLabel={`${t('learn.chapterLabel', { n: chapter.n, name: chapter.name })}${complete ? `, ${t('learn.done')}` : ''}`}
    >
      <AppText variant="meta" tone="textSecondary" align="center">
        {t('learn.chapterN', { n: chapter.n })}
      </AppText>
      <AppText
        variant="title"
        align="center"
        style={[bengali ? styles.bandTitleBn : styles.bandTitle, { fontFamily: displayFamily(bengali ? 'bengali' : 'latin'), textShadowColor: edge }]}
      >
        {chapter.name}
      </AppText>
      {complete ? (
        <View style={[styles.bandCheck, { backgroundColor: colors.accent }]}>
          <Check size={13} weight="bold" color={colors.onAccent} />
        </View>
      ) : null}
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

/** The card's layers, as the paper brief's (research/brief/parts.tsx), a touch shallower for a list. */
const BACK = 6;
const RIM = 2;
const LEDGE = 5;

const styles = StyleSheet.create({
  step: { flexDirection: 'row', alignItems: 'stretch', gap: space.md, paddingHorizontal: space.lg, minHeight: 68 },
  // The current step's arrow: a small teal button on its own deeper ledge, like the primary button.
  go: { width: 32, height: 32, borderRadius: radius.sm, borderWidth: 1.5, borderBottomWidth: 3, alignItems: 'center', justifyContent: 'center' },
  rail: { width: RAIL, alignItems: 'center' },
  line: { width: 2, flex: 1 },
  marker: { width: MARKER, height: MARKER, borderRadius: radius.xs, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  // A triangle's weight sits left of its box; nudged right it reads as centred.
  playNudge: { marginLeft: 1 },
  text: { flex: 1, justifyContent: 'center', gap: space.xs, paddingVertical: space.md },
  trailing: { minWidth: 24, alignItems: 'flex-end', justifyContent: 'center' },
  milestone: { flexDirection: 'row', alignItems: 'stretch', gap: space.md, paddingHorizontal: space.lg, minHeight: 44 },
  diamond: { width: 12, height: 12, borderWidth: 2, borderRadius: 2, transform: [{ rotate: '45deg' }], marginVertical: space.xxs },
  milestoneText: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.sm },
  // The wrapper reserves the back layer's offset, so nothing overflows the column.
  cardWrap: { paddingRight: BACK, paddingBottom: BACK },
  cardBack: { position: 'absolute', top: BACK, left: BACK, right: 0, bottom: 0, borderRadius: radius.md },
  cardFront: { borderRadius: radius.md, borderWidth: RIM, borderBottomWidth: LEDGE, overflow: 'hidden', paddingBottom: space.xs },
  band: { alignItems: 'center', gap: space.xs, paddingHorizontal: space.x4, paddingTop: space.md + 2, paddingBottom: space.md + 2, borderBottomWidth: RIM, marginBottom: space.xs },
  bandTitle: { fontSize: 16, lineHeight: 22, letterSpacing: 0.4, textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 0 },
  bandTitleBn: { fontSize: 22, lineHeight: 32, textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 0 },
  bandCheck: { position: 'absolute', top: space.md, right: space.md, width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
});
