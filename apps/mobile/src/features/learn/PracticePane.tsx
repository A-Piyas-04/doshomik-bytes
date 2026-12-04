import { createElement, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { usePracticeModes, usePracticeStats, usePracticeTopics, useQuizzes } from '@/api/learn';
import { useFields } from '@/api/research';
import type { PracticeModes } from '@/api/types';
import { countKey, useLang, useT } from '@/i18n';
import { tick } from '@/lib/haptics';
import { go } from '@/shell/nav';
import { useArea } from '@/theme/area';
import { useColors } from '@/theme/theme';
import { layout, radius, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Divider } from '@/ui/Bits';
import { BottomSheet } from '@/ui/BottomSheet';
import { ArrowCounterClockwise, ArrowRight, CaretDown, CaretRight, ClockCounterClockwise, SquaresFour, Target, X, type IconComponent } from '@/ui/icons';
import { Raised } from '@/ui/Raised';
import { RowsSkeleton } from '@/ui/Skeleton';
import { ErrorState } from '@/ui/States';
import { Tap } from '@/ui/Tap';
import { ALL, AreaGlyph, fieldName } from '../fields';
import { FilterSheet } from './AreaFilter';
import { PracticeStats } from './PracticeStats';
import { QuizRow, ROW_TEXT_INSET } from './rows';

/**
 * Practice, as a place to act rather than a scoreboard. Top to bottom: the area the questions come
 * from (one tappable row, with a way back to all areas), the one ink block (Quick practice), the
 * ways to strengthen what you know (recently studied, your mistakes, one concept), how you're
 * doing, and the topic quizzes.
 */
export function PracticePane({ area, onArea }: { area: string; onArea: (area: string) => void }) {
  const t = useT();
  const colors = useColors();
  const field = area === ALL ? undefined : area;
  const stats = usePracticeStats();
  const modes = usePracticeModes(field);
  const quizzes = useQuizzes({ field });
  const [concepts, setConcepts] = useState(false);

  return (
    <>
      <AreaBar area={area} onArea={onArea} />
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={stats.isRefetching || quizzes.isRefetching || modes.isRefetching}
            onRefresh={() => {
              tick();
              void stats.refetch();
              void modes.refetch();
              void quizzes.refetch();
            }}
            tintColor={colors.accent}
          />
        }
      >
        <QuickPractice field={field} />

        <SectionHead title={t('practice.strengthen')} />
        <Modes field={field} modes={modes.data} loading={modes.isPending} onConcept={() => setConcepts(true)} />

        <View style={styles.gapTop}>
          <PracticeStats stats={stats.data} loading={stats.isPending} onHistory={go.practiceHistory} />
        </View>

        <SectionHead title={t('practice.topicQuizzes')} />
        {quizzes.isPending ? (
          <Raised style={styles.panel}>
            <RowsSkeleton rows={2} />
          </Raised>
        ) : quizzes.isError ? (
          <ErrorState onRetry={() => void quizzes.refetch()} />
        ) : quizzes.items.length === 0 ? (
          <AppText variant="body" tone="textSecondary">
            {field ? t('practice.noQuizzesArea') : t('practice.noQuizzesYet')}
          </AppText>
        ) : (
          <Raised style={styles.panel}>
            {quizzes.items.map((quiz, index) => (
              <View key={quiz.id}>
                {index > 0 ? <Divider inset={ROW_TEXT_INSET} /> : null}
                <QuizRow quiz={quiz} />
              </View>
            ))}
          </Raised>
        )}
      </ScrollView>
      <ConceptSheet visible={concepts} field={field} onClose={() => setConcepts(false)} />
    </>
  );
}

/**
 * Where practice draws from, as one row you tap to change: "Practice area", the area's glyph and
 * name (or All areas), and "Change". While an area is chosen, a cross beside it goes back to all
 * areas in one tap (it also stands in for the old Random button: all areas is the random mix).
 */
function AreaBar({ area, onArea }: { area: string; onArea: (area: string) => void }) {
  const t = useT();
  const lang = useLang();
  const colors = useColors();
  const fields = useFields();
  const [open, setOpen] = useState(false);
  const current = area === ALL ? undefined : fields.data?.find((f) => f.slug === area);
  const tint = useArea(current?.slug);
  const name = current ? fieldName(current, lang) : t('learn.allAreas');

  return (
    <View style={[styles.areaBar, { borderBottomColor: colors.divider }]}>
      <Tap
        feedback="fill"
        onPress={() => setOpen(true)}
        style={styles.areaPick}
        accessibilityLabel={`${t('practice.area')}: ${name}`}
        accessibilityHint={t('practice.changeArea')}
      >
        <View style={styles.flex}>
          <AppText variant="caption" weight="semibold" tone="textSecondary">
            {t('practice.area')}
          </AppText>
          <View style={styles.areaName}>
            {current ? (
              <AreaGlyph slug={current.slug} size={18} weight="duotone" color={tint.ink} />
            ) : (
              <SquaresFour size={18} color={colors.textSecondary} />
            )}
            <AppText variant="bodyStrong" numberOfLines={1} style={styles.shrink}>
              {name}
            </AppText>
          </View>
        </View>
        <View style={styles.change}>
          <AppText variant="label" weight="semibold" tone="accent">
            {t('practice.change')}
          </AppText>
          <CaretDown size={14} weight="bold" color={colors.accent} />
        </View>
      </Tap>
      {current ? (
        <Tap onPress={() => onArea(ALL)} style={styles.clear} accessibilityLabel={t('practice.allAreasBack')}>
          <X size={18} weight="bold" color={colors.textSecondary} />
        </Tap>
      ) : null}
      <FilterSheet
        visible={open}
        value={area}
        onClose={() => setOpen(false)}
        onChange={(next) => {
          onArea(next);
          setOpen(false);
        }}
      />
    </View>
  );
}

/** The one ink block on Practice: ten questions from the chosen area, started in one tap. */
function QuickPractice({ field }: { field: string | undefined }) {
  const t = useT();
  const lang = useLang();
  const colors = useColors();
  const fields = useFields();
  const current = field ? fields.data?.find((f) => f.slug === field) : undefined;
  return (
    <View style={[styles.hero, { backgroundColor: colors.banner }]}>
      <AppText variant="title" style={{ color: colors.onBanner }} accessibilityRole="header">
        {t('practice.quick')}
      </AppText>
      <AppText variant="label" style={{ color: colors.onBanner }}>
        {current ? t('practice.quickFromArea', { area: fieldName(current, lang) }) : t('practice.quickFromAll')}
      </AppText>
      <Tap onPress={() => go.practiceSession({ field })} style={[styles.heroButton, { backgroundColor: colors.onBanner }]} accessibilityLabel={t('practice.start')}>
        <AppText variant="bodyStrong" style={{ color: colors.banner }}>
          {t('practice.start')}
        </AppText>
        <ArrowRight size={16} weight="bold" color={colors.banner} />
      </Tap>
    </View>
  );
}

/**
 * Ways to strengthen what you know, as rows in one raised panel: the concepts you studied lately,
 * the questions you got wrong (until you get them right), and one concept of your choosing. A mode
 * with nothing in it says why instead of disappearing, so the panel keeps its shape.
 */
function Modes({ field, modes, loading, onConcept }: { field: string | undefined; modes: PracticeModes | undefined; loading: boolean; onConcept: () => void }) {
  const t = useT();
  const recent = modes?.recent;
  const mistakes = modes?.mistakes.question_count ?? 0;
  const recentNames = recent?.topics.slice(0, 2).map((topic) => topic.name) ?? [];

  return (
    <Raised style={styles.panel}>
      <ModeRow
        icon={ClockCounterClockwise}
        title={t('practice.recent')}
        detail={
          loading
            ? ' '
            : recent && recent.question_count > 0
              ? t(recentNames.length > 1 ? 'practice.recentFromTwo' : 'practice.recentFromOne', {
                  a: recentNames[0] ?? '',
                  b: recentNames[1] ?? '',
                  count: t(countKey(recent.question_count, 'practice.questionOne', 'practice.questions'), { n: recent.question_count }),
                })
              : t('practice.recentNone')
        }
        disabled={loading || !recent?.question_count}
        onPress={() => go.practiceSession({ mode: 'recent', field })}
      />
      <Divider inset={MODE_TEXT_INSET} />
      <ModeRow
        icon={ArrowCounterClockwise}
        title={t('practice.mistakes')}
        detail={loading ? ' ' : mistakes > 0 ? t(countKey(mistakes, 'practice.toReviewOne', 'practice.toReview'), { n: mistakes }) : t('practice.mistakesNone')}
        disabled={loading || mistakes === 0}
        onPress={() => go.practiceSession({ mode: 'mistakes', field })}
      />
      <Divider inset={MODE_TEXT_INSET} />
      <ModeRow icon={Target} title={t('practice.concept')} detail={t('practice.conceptHint')} onPress={onConcept} />
    </Raised>
  );
}

const GLYPH = 22;
const MODE_TEXT_INSET = space.lg + GLYPH + space.md;

function ModeRow({ icon, title, detail, disabled, onPress }: { icon: IconComponent; title: string; detail: string; disabled?: boolean; onPress: () => void }) {
  const colors = useColors();
  return (
    <Tap feedback="fill" disabled={disabled} onPress={onPress} style={styles.mode} accessibilityLabel={`${title}. ${detail}`} accessibilityState={{ disabled: !!disabled }}>
      {createElement(icon, { size: GLYPH, weight: 'bold', color: disabled ? colors.textTertiary : colors.accent })}
      <View style={styles.modeText}>
        <AppText variant="bodyStrong" tone={disabled ? 'textSecondary' : 'text'}>
          {title}
        </AppText>
        <AppText variant="caption" tone="textSecondary" numberOfLines={2}>
          {detail}
        </AppText>
      </View>
      {disabled ? null : <CaretRight size={16} color={colors.textTertiary} />}
    </Tap>
  );
}

/** Pick one concept to practise: those with questions, in the chosen area, with your record on each. */
function ConceptSheet({ visible, field, onClose }: { visible: boolean; field: string | undefined; onClose: () => void }) {
  const t = useT();
  const topics = usePracticeTopics(field, visible);
  return (
    <BottomSheet visible={visible} onClose={onClose} title={t('practice.concept')} subtitle={t('practice.conceptSheetHint')}>
      {topics.isPending ? (
        <RowsSkeleton rows={4} />
      ) : topics.isError ? (
        <ErrorState onRetry={() => void topics.refetch()} />
      ) : !topics.data?.length ? (
        <AppText variant="body" tone="textSecondary" style={styles.sheetEmpty}>
          {t('practice.noConcepts')}
        </AppText>
      ) : (
        topics.data.map((topic, index) => (
          <View key={topic.slug}>
            {index > 0 ? <Divider inset={layout.screenPadding + GLYPH + space.md} /> : null}
            <ConceptChoice
              name={topic.name}
              field={topic.field}
              detail={[
                t(countKey(topic.question_count, 'practice.questionOne', 'practice.questions'), { n: topic.question_count }),
                topic.attempts > 0 ? t('practice.dayScore', { c: topic.correct, t: topic.attempts }) : t('practice.notPractised'),
              ].join(' · ')}
              onPress={() => {
                onClose();
                go.practiceSession({ topic: topic.slug });
              }}
            />
          </View>
        ))
      )}
    </BottomSheet>
  );
}

function ConceptChoice({ name, field, detail, onPress }: { name: string; field: string | null; detail: string; onPress: () => void }) {
  const colors = useColors();
  const area = useArea(field);
  return (
    <Tap feedback="fill" onPress={onPress} style={styles.choice} accessibilityLabel={`${name}. ${detail}`}>
      <AreaGlyph slug={field} size={GLYPH} weight="duotone" color={area.ink} />
      <View style={styles.modeText}>
        <AppText variant="bodyStrong">{name}</AppText>
        <AppText variant="caption" tone="textSecondary">
          {detail}
        </AppText>
      </View>
      <CaretRight size={16} color={colors.textTertiary} />
    </Tap>
  );
}

function SectionHead({ title }: { title: string }) {
  return (
    <AppText variant="title" accessibilityRole="header" style={styles.sectionHead}>
      {title}
    </AppText>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  shrink: { flexShrink: 1 },
  scroll: { paddingHorizontal: layout.screenPadding, paddingTop: space.lg, paddingBottom: space.x5, width: '100%', maxWidth: layout.maxTextWidth + layout.screenPadding * 2, alignSelf: 'center' },
  areaBar: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: StyleSheet.hairlineWidth },
  areaPick: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 60, paddingLeft: layout.screenPadding, paddingRight: space.md },
  areaName: { flexDirection: 'row', alignItems: 'center', gap: space.xs + space.xxs, marginTop: space.xxs },
  change: { flexDirection: 'row', alignItems: 'center', gap: space.xs, minHeight: 44 },
  clear: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginRight: space.xs },
  hero: { borderRadius: radius.md, padding: space.lg, gap: space.xs },
  heroButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm, height: 48, borderRadius: radius.sm, marginTop: space.md },
  sectionHead: { paddingTop: space.x3, paddingBottom: space.md },
  gapTop: { paddingTop: space.x3 },
  panel: { overflow: 'hidden' },
  mode: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 68, paddingHorizontal: space.lg, paddingVertical: space.md },
  modeText: { flex: 1, gap: space.xxs },
  choice: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 64, paddingHorizontal: layout.screenPadding, paddingVertical: space.md },
  sheetEmpty: { paddingHorizontal: layout.screenPadding, paddingVertical: space.lg },
});
