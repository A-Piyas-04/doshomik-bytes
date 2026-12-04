import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import type { AnswerResult } from '@/api/types';
import { useT } from '@/i18n';
import { useColors } from '@/theme/theme';
import { layout, radius, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Check, CheckCircle, X, XCircle } from '@/ui/icons';
import { usePop } from '@/ui/Pop';
import { Tap } from '@/ui/Tap';

/**
 * Where an option stands: `idle` and `picked` before the answer is checked; after it, `correct` (the
 * right answer, whether you picked it or not), `wrong` (your pick, when it wasn't right) and
 * `dimmed` (the rest).
 */
export type OptionState = 'idle' | 'picked' | 'correct' | 'wrong' | 'dimmed';

/**
 * One answer to choose. A full-width surface, 56 dp at least, with its letter in a small square.
 * Picking it inks the square and the outline; once checked, the right answer turns teal with a
 * check in its square, a wrong pick red with a cross, and the rest step back. The outline is
 * always 2 dp, so nothing shifts when the state changes, and the square bounces once on a pick
 * and on the reveal.
 */
export function QuizOption({ letter, label, state, onPress }: { letter: string; label: string; state: OptionState; onPress: () => void }) {
  const t = useT();
  const colors = useColors();
  const pick = usePop(state === 'picked');
  const reveal = usePop(state === 'correct' || state === 'wrong');
  const locked = state === 'correct' || state === 'wrong' || state === 'dimmed';

  const look = {
    idle: { border: colors.border, bg: colors.surface, box: colors.elevated, mark: colors.textSecondary },
    picked: { border: colors.inverse, bg: colors.surface, box: colors.inverse, mark: colors.onInverse },
    correct: { border: colors.accent, bg: colors.accentWash, box: colors.accent, mark: colors.onAccent },
    wrong: { border: colors.danger, bg: colors.surface, box: colors.danger, mark: colors.onAccent },
    dimmed: { border: colors.divider, bg: colors.surface, box: colors.elevated, mark: colors.textTertiary },
  }[state];
  const said = state === 'correct' ? t('practice.theAnswer') : state === 'wrong' ? t('practice.yourWrongPick') : null;

  return (
    <Tap
      feedback="fill"
      disabled={locked}
      accessibilityRole="radio"
      accessibilityLabel={[`${letter}. ${label}`, said].filter(Boolean).join(', ')}
      accessibilityState={{ checked: state === 'picked', disabled: locked }}
      onPress={onPress}
      style={[styles.option, { borderColor: look.border, backgroundColor: look.bg }]}
    >
      <Animated.View style={pick.style}>
        <Animated.View style={[styles.box, { backgroundColor: look.box }, reveal.style]}>
          {state === 'correct' ? (
            <Check size={16} weight="bold" color={look.mark} />
          ) : state === 'wrong' ? (
            <X size={16} weight="bold" color={look.mark} />
          ) : (
            <AppText variant="mono" weight="semibold" style={{ color: look.mark }}>
              {letter}
            </AppText>
          )}
        </Animated.View>
      </Animated.View>
      <AppText variant="body" weight={state === 'idle' || state === 'dimmed' ? 'medium' : 'semibold'} tone={state === 'dimmed' ? 'textSecondary' : 'text'} style={styles.flex}>
        {label}
      </AppText>
    </Tap>
  );
}

/**
 * The verdict, in the footer next to the button that moves on: right or not quite (in the answer
 * colours, with what it paid in gold), the answer when it wasn't yours, and why. It rises into
 * place instead of the page changing under you.
 */
export function AnswerFeedback({ result }: { result: AnswerResult }) {
  const t = useT();
  const colors = useColors();
  const tone = result.correct ? colors.accent : colors.danger;
  return (
    <Animated.View entering={FadeInDown.duration(220)} style={styles.feedback} accessibilityLiveRegion="polite">
      <View style={styles.verdict}>
        {result.correct ? <CheckCircle size={26} weight="fill" color={tone} /> : <XCircle size={26} weight="fill" color={tone} />}
        <AppText variant="title" style={[styles.flex, { color: tone }]}>
          {result.correct ? t('practice.right') : t('practice.incorrect')}
        </AppText>
        {result.xp?.awarded ? (
          <AppText variant="mono" weight="semibold" style={{ color: colors.highlightText }}>
            {t('xp.gained', { n: result.xp.awarded })}
          </AppText>
        ) : null}
      </View>
      {!result.correct ? (
        <AppText variant="body">
          <AppText variant="body" weight="semibold">
            {`${t('practice.answerLabel')}: `}
          </AppText>
          {result.correct_answer}
        </AppText>
      ) : null}
      {result.explanation ? (
        <AppText variant="body" tone="textSecondary">
          <AppText variant="body" weight="semibold" tone="text">
            {`${t('practice.why')}: `}
          </AppText>
          {result.explanation}
        </AppText>
      ) : null}
    </Animated.View>
  );
}

/** One 6 dp segment per question: right in teal, wrong in red, the current one in ink, the rest cream. */
export function QuestionProgress({ total, current, outcomes }: { total: number; current: number; outcomes: ({ correct: boolean } | null | undefined)[] }) {
  const colors = useColors();
  return (
    <View style={styles.segments} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {Array.from({ length: total }, (_, i) => {
        const outcome = outcomes[i];
        const color = outcome ? (outcome.correct ? colors.accent : colors.danger) : i === current ? colors.inverse : colors.elevated;
        return <View key={i} style={[styles.segment, { backgroundColor: color }]} />;
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: 56,
    paddingHorizontal: space.md,
    paddingVertical: space.md,
    borderRadius: radius.md,
    borderWidth: 2,
  },
  box: { width: 30, height: 30, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  feedback: { gap: space.sm, paddingBottom: space.md },
  verdict: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  segments: { flexDirection: 'row', gap: space.xs, paddingHorizontal: layout.screenPadding, paddingBottom: space.sm },
  segment: { flex: 1, height: 6, borderRadius: 3 },
});
