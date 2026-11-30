import { router, usePreventRemove } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useAnswer, useFinishQuizRun, usePracticeSet, useQuiz, useStartQuizRun } from '@/api/learn';
import type { AnswerResult, Question, QuizRunResult } from '@/api/types';
import { useMyXp } from '@/api/xp';
import { useT } from '@/i18n';
import { useColors } from '@/theme/theme';
import { layout, radius, space } from '@/theme/tokens';
import { confirm } from '@/ui/ActionSheet';
import { AppText } from '@/ui/AppText';
import { Divider } from '@/ui/Bits';
import { Button } from '@/ui/Button';
import { CheckCircle, Exam, Minus, XCircle } from '@/ui/icons';
import { KeyboardView } from '@/ui/Keyboard';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { RowsSkeleton } from '@/ui/Skeleton';
import { EmptyState, ErrorState } from '@/ui/States';
import { Tap } from '@/ui/Tap';
import { TextField } from '@/ui/TextField';
import { Emblem } from '../xp/Emblem';
import { ProgressBar } from '../xp/LevelMeter';

const LETTERS = 'ABCDEFGH';

type Outcome = { correct: boolean } | null;

/**
 * A practice session, one question per screen. A named quiz is a run scored on the server (it
 * starts when the screen opens and finishes on "See results"); a practice set is ten random
 * questions. Each answer is saved as it is given and shows what it paid.
 */
export function PracticeSessionScreen({ field, topic, quiz }: { field?: string; topic?: string; quiz?: string }) {
  const t = useT();
  const colors = useColors();
  const [session] = useState(() => String(Date.now()));
  const set = usePracticeSet({ field, topic }, session, !quiz);
  const named = useQuiz(quiz);
  const startRun = useStartQuizRun();
  const finishRun = useFinishQuizRun();
  const answer = useAnswer();

  const questions: Question[] = useMemo(() => (quiz ? (named.data?.questions ?? []) : (set.data ?? [])), [quiz, named.data, set.data]);
  const [index, setIndex] = useState(0);
  const [choice, setChoice] = useState<string | null>(null);
  const [typed, setTyped] = useState('');
  const [result, setResult] = useState<AnswerResult | null>(null);
  const [outcomes, setOutcomes] = useState<Outcome[]>([]);
  const [sessionXp, setSessionXp] = useState(0);
  const [runResult, setRunResult] = useState<QuizRunResult | null>(null);
  const [finished, setFinished] = useState(false);
  const [leaving, setLeaving] = useState(false);

  // A quiz is taken as a run: start it once, when the screen opens.
  const started = useRef(false);
  useEffect(() => {
    if (!quiz || started.current) return;
    started.current = true;
    startRun.mutate(quiz);
  }, [quiz, startRun]);
  const runId = startRun.data?.id;

  const inProgress = outcomes.some(Boolean) && !finished && !leaving;
  usePreventRemove(inProgress, ({ repeat }) => {
    void confirm({ title: t('practice.leaveTitle'), message: t('practice.leaveBody'), confirmLabel: t('practice.leave') }).then((ok) => {
      if (!ok) return;
      setLeaving(true);
      repeat();
    });
  });

  const title = quiz ? (named.data?.title ?? t('practice.title')) : t('practice.title');
  const loading = quiz ? named.isPending || startRun.isPending : set.isPending;
  const failed = quiz ? named.isError || startRun.isError : set.isError;
  const xpBadge = sessionXp > 0 ? <SessionXp n={sessionXp} /> : undefined;

  if (loading || failed || !questions.length) {
    return (
      <View style={[styles.root, { backgroundColor: colors.bg }]}>
        <ScreenHeader title={title} leading="close" />
        {loading ? (
          <RowsSkeleton rows={3} />
        ) : failed ? (
          <ErrorState
            onRetry={() => {
              if (!quiz) void set.refetch();
              else if (named.isError) void named.refetch();
              else startRun.mutate(quiz);
            }}
          />
        ) : (
          <EmptyState icon={Exam} message={t('practice.empty')} />
        )}
      </View>
    );
  }

  if (finished) {
    return (
      <Results
        title={title}
        questions={questions}
        outcomes={outcomes}
        run={runResult}
        sessionXp={sessionXp}
        onAgain={
          quiz
            ? undefined
            : () =>
                router.replace({
                  pathname: '/practice/session',
                  params: Object.fromEntries(Object.entries({ field, topic }).filter(([, v]) => !!v)) as Record<string, string>,
                })
        }
      />
    );
  }

  const question = questions[index]!;
  const given = question.kind === 'mcq' ? choice : typed.trim();
  const last = index + 1 >= questions.length;

  const submit = () => {
    if (!given) return;
    answer.mutate(
      { questionId: question.id, answer: given, quizRun: runId },
      {
        onSuccess: (res) => {
          setResult(res);
          setOutcomes((all) => {
            const next = [...all];
            next[index] = { correct: res.correct };
            return next;
          });
          setSessionXp((n) => n + (res.xp?.awarded ?? 0));
        },
      },
    );
  };

  const finish = () => {
    if (quiz && runId) {
      finishRun.mutate(runId, {
        onSuccess: (run) => {
          setRunResult(run);
          setSessionXp((n) => n + run.xp.awarded);
          setFinished(true);
        },
      });
      return;
    }
    setFinished(true);
  };

  const next = () => {
    if (last) {
      finish();
      return;
    }
    setIndex((i) => i + 1);
    setChoice(null);
    setTyped('');
    setResult(null);
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <ScreenHeader title={title} leading="close" right={xpBadge} divider={false} />
      <Segments total={questions.length} current={index} outcomes={outcomes} />
      <KeyboardView>
        <ScrollView contentContainerStyle={styles.question} keyboardShouldPersistTaps="handled">
          <AppText variant="meta" tone="textSecondary">
            {[t('practice.progress', { n: index + 1, total: questions.length }), question.topic?.name].filter(Boolean).join(' · ')}
          </AppText>
          <AppText variant="title" style={styles.prompt} accessibilityRole="header">
            {question.prompt}
          </AppText>

          {question.kind === 'mcq' ? (
            <View style={styles.options} accessibilityRole="radiogroup">
              {(question.options ?? []).map((option, i) => (
                <OptionRow
                  key={option}
                  letter={LETTERS[i] ?? ''}
                  label={option}
                  picked={choice === option}
                  isAnswer={!!result && option === result.correct_answer}
                  wrongPick={!!result && choice === option && !result.correct}
                  locked={!!result}
                  onPress={() => setChoice(option)}
                />
              ))}
            </View>
          ) : (
            <TextField
              value={typed}
              onChangeText={setTyped}
              editable={!result}
              placeholder={t('practice.typeAnswer')}
              accessibilityLabel={t('practice.typeAnswer')}
              onSubmitEditing={submit}
              returnKeyType="done"
              containerStyle={styles.options}
            />
          )}

          {result ? <Feedback result={result} /> : null}
        </ScrollView>
        <View style={[styles.bar, { backgroundColor: colors.surface, borderTopColor: colors.divider }]}>
          {result ? (
            <Button label={last ? t('practice.finish') : t('practice.next')} block loading={finishRun.isPending} onPress={next} />
          ) : (
            <Button label={t('practice.submit')} block disabled={!given} loading={answer.isPending} onPress={submit} />
          )}
        </View>
      </KeyboardView>
    </View>
  );
}

/** XP earned so far in this session, in the header. */
function SessionXp({ n }: { n: number }) {
  const colors = useColors();
  const t = useT();
  return (
    <AppText variant="mono" style={[styles.sessionXp, { color: colors.highlightText }]} accessibilityLiveRegion="polite">
      {t('xp.gained', { n })}
    </AppText>
  );
}

/** One segment per question: right in teal, wrong in red, the current one in ink, the rest light. */
function Segments({ total, current, outcomes }: { total: number; current: number; outcomes: Outcome[] }) {
  const colors = useColors();
  return (
    <View style={styles.segments} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {Array.from({ length: total }, (_, i) => {
        const outcome = outcomes[i];
        const color = outcome ? (outcome.correct ? colors.accent : colors.danger) : i === current ? colors.text : colors.elevated;
        return <View key={i} style={[styles.segment, { backgroundColor: color }]} />;
      })}
    </View>
  );
}

function OptionRow({
  letter,
  label,
  picked,
  isAnswer,
  wrongPick,
  locked,
  onPress,
}: {
  letter: string;
  label: string;
  picked: boolean;
  isAnswer: boolean;
  wrongPick: boolean;
  locked: boolean;
  onPress: () => void;
}) {
  const colors = useColors();
  const border = isAnswer ? colors.accent : wrongPick ? colors.danger : picked ? colors.text : colors.border;
  return (
    <Tap
      disabled={locked}
      accessibilityRole="radio"
      accessibilityState={{ selected: picked, disabled: locked }}
      onPress={onPress}
      style={[
        styles.option,
        { borderColor: border, borderWidth: picked || isAnswer || wrongPick ? 2 : 1, backgroundColor: isAnswer ? colors.accentWash : colors.surface },
      ]}
    >
      <AppText variant="mono" tone={picked || isAnswer ? 'text' : 'textSecondary'} style={styles.letter}>
        {letter}
      </AppText>
      <AppText variant="body" weight={picked ? 'semibold' : 'regular'} style={styles.flex}>
        {label}
      </AppText>
      {isAnswer ? <CheckCircle size={20} weight="fill" color={colors.accent} /> : wrongPick ? <XCircle size={20} weight="fill" color={colors.danger} /> : null}
    </Tap>
  );
}

/** Right or not, what it paid, the answer when wrong, and why: a plain section under a rule. */
function Feedback({ result }: { result: AnswerResult }) {
  const t = useT();
  const colors = useColors();
  const tone = result.correct ? colors.accent : colors.danger;
  return (
    <View style={styles.feedback} accessibilityLiveRegion="polite">
      <Divider inset={0} />
      <View style={styles.feedbackHead}>
        {result.correct ? <CheckCircle size={20} weight="fill" color={tone} /> : <XCircle size={20} weight="fill" color={tone} />}
        <AppText variant="bodyStrong" style={[styles.flex, { color: tone }]}>
          {result.correct ? t('practice.right') : t('practice.incorrect')}
        </AppText>
        {result.xp?.awarded ? (
          <AppText variant="mono" style={{ color: colors.highlightText }}>
            {t('xp.gained', { n: result.xp.awarded })}
          </AppText>
        ) : null}
      </View>
      {!result.correct ? <AppText variant="body">{t('practice.answer', { a: result.correct_answer })}</AppText> : null}
      {result.explanation ? (
        <AppText variant="body" tone="textSecondary">
          <AppText variant="body" weight="semibold" tone="text">
            {`${t('practice.why')}: `}
          </AppText>
          {result.explanation}
        </AppText>
      ) : null}
    </View>
  );
}

/**
 * The end of a session: the score (the server's, for a quiz), what the session paid, where that
 * leaves your level, and each question marked right, wrong or not answered.
 */
function Results({
  title,
  questions,
  outcomes,
  run,
  sessionXp,
  onAgain,
}: {
  title: string;
  questions: Question[];
  outcomes: Outcome[];
  run: QuizRunResult | null;
  sessionXp: number;
  onAgain?: () => void;
}) {
  const t = useT();
  const colors = useColors();
  const xp = useMyXp();
  const correct = run ? run.correct_count : outcomes.filter((o) => o?.correct).length;
  const total = run ? run.question_count : questions.length;

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <ScreenHeader title={title} leading="close" />
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.score}>
          <AppText variant="display" accessibilityRole="header">
            {t('practice.score', { c: correct, t: total })}
          </AppText>
          {sessionXp > 0 ? (
            <AppText variant="bodyStrong" style={{ color: colors.highlightText }}>
              {t('practice.sessionXp', { n: sessionXp })}
            </AppText>
          ) : null}
          {xp.data ? (
            <View style={styles.level}>
              <Emblem slug={xp.data.level.title.slug} level={xp.data.level.level} size={40} />
              <View style={styles.levelBody}>
                <View style={styles.levelLine}>
                  <AppText variant="label" weight="semibold" style={{ color: colors.highlightText }}>
                    {t('xp.levelN', { n: xp.data.level.level })}
                  </AppText>
                  <AppText variant="label" tone="textSecondary" style={styles.flexText}>
                    {xp.data.next_level ? t('xp.toNext', { n: xp.data.next_level.xp_to_go, level: xp.data.next_level.level }) : t('xp.topLevel')}
                  </AppText>
                </View>
                <ProgressBar value={xp.data.progress} />
              </View>
            </View>
          ) : null}
        </View>

        <AppText variant="title" style={styles.reviewHead}>
          {t('practice.yourAnswers')}
        </AppText>
        <View style={[styles.review, { backgroundColor: colors.surface, borderColor: colors.divider }]}>
          {questions.map((question, i) => {
            const outcome = outcomes[i];
            return (
              <View key={question.id}>
                {i > 0 ? <Divider inset={layout.screenPadding + 32} /> : null}
                <View style={styles.reviewRow}>
                  {outcome ? (
                    outcome.correct ? (
                      <CheckCircle size={20} weight="fill" color={colors.accent} />
                    ) : (
                      <XCircle size={20} weight="fill" color={colors.danger} />
                    )
                  ) : (
                    <View accessible accessibilityLabel={t('practice.unanswered')}>
                      <Minus size={20} color={colors.textTertiary} />
                    </View>
                  )}
                  <AppText variant="body" tone={outcome ? 'text' : 'textSecondary'} style={styles.flex} numberOfLines={3}>
                    {question.prompt}
                  </AppText>
                </View>
              </View>
            );
          })}
        </View>
      </ScrollView>
      <View style={[styles.bar, styles.resultActions, { backgroundColor: colors.surface, borderTopColor: colors.divider }]}>
        {onAgain ? <Button label={t('practice.again')} style={styles.flex} onPress={onAgain} /> : null}
        <Button label={t('common.done')} kind={onAgain ? 'secondary' : 'primary'} style={styles.flex} onPress={() => router.back()} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  scroll: { paddingBottom: space.x4 },
  sessionXp: { paddingHorizontal: space.md },
  segments: { flexDirection: 'row', gap: 3, paddingHorizontal: layout.screenPadding, paddingBottom: space.sm },
  segment: { flex: 1, height: 4, borderRadius: 2 },
  question: { padding: layout.screenPadding, paddingTop: space.lg, gap: space.md },
  prompt: { marginBottom: space.xs },
  options: { gap: space.sm },
  option: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 52, paddingHorizontal: space.md, paddingVertical: space.md, borderRadius: radius.sm },
  letter: { width: 14 },
  feedback: { gap: space.sm, marginTop: space.sm },
  feedbackHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingTop: space.md },
  bar: { paddingHorizontal: layout.screenPadding, paddingVertical: space.sm, borderTopWidth: StyleSheet.hairlineWidth },
  resultActions: { flexDirection: 'row', gap: space.sm },
  score: { paddingHorizontal: layout.screenPadding, paddingTop: space.xl, gap: space.sm },
  level: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginTop: space.md },
  levelBody: { flex: 1, gap: space.sm },
  levelLine: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  flexText: { flexShrink: 1 },
  reviewHead: { paddingHorizontal: layout.screenPadding, paddingTop: space.xxl, paddingBottom: space.sm },
  review: { borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth },
  reviewRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: layout.screenPadding, paddingVertical: space.md },
});
