import { FlashList } from '@shopify/flash-list';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { usePracticeHistory } from '@/api/learn';
import type { HistoryEntry } from '@/api/types';
import { useLang, useT } from '@/i18n';
import { useColors } from '@/theme/theme';
import { layout, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Divider, ListFooter } from '@/ui/Bits';
import { CheckCircle, Clock, XCircle } from '@/ui/icons';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { RowsSkeleton } from '@/ui/Skeleton';
import { EmptyState, ErrorState } from '@/ui/States';
import { byDay } from '../xp/xp-text';

type Row =
  | { kind: 'day'; label: string; score: { right: number; total: number } | null }
  | { kind: 'answer'; entry: HistoryEntry; first: boolean; last: boolean; key: string };

const MARK = 24;

/**
 * Every answer given, newest first, grouped by day. Each day's head is bold with that day's score
 * beside it ("1 of 2 right"); a day still loading more answers shows no score yet, so the number
 * never understates it. Each answer: a 24 dp right or wrong mark, the question, what you answered
 * in the answer's colour, and the concept underneath.
 */
export function PracticeHistoryScreen() {
  const t = useT();
  const lang = useLang();
  const colors = useColors();
  const history = usePracticeHistory();
  const rows = useMemo<Row[]>(() => {
    const days = byDay(history.items, (entry) => entry.created_at, lang);
    return days.flatMap((day, dayIndex) => {
      const complete = dayIndex < days.length - 1 || !history.hasNextPage;
      return [
        { kind: 'day' as const, label: day.label, score: complete ? { right: day.items.filter((e) => e.is_correct).length, total: day.items.length } : null },
        ...day.items.map((entry, index) => ({
          kind: 'answer' as const,
          entry,
          first: index === 0,
          last: index === day.items.length - 1,
          key: `${entry.question_id}-${entry.created_at}`,
        })),
      ];
    });
  }, [history.items, history.hasNextPage, lang]);

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <ScreenHeader title={t('practice.history')} />
      <FlashList
        data={rows}
        keyExtractor={(row) => (row.kind === 'day' ? `day-${row.label}` : row.key)}
        getItemType={(row) => row.kind}
        renderItem={({ item }) =>
          item.kind === 'day' ? (
            <View style={styles.day}>
              <AppText variant="bodyStrong" accessibilityRole="header" style={styles.flex}>
                {item.label}
              </AppText>
              {item.score ? (
                <AppText variant="caption" weight="semibold" tone="textSecondary">
                  {t('practice.dayScore', { c: item.score.right, t: item.score.total })}
                </AppText>
              ) : null}
            </View>
          ) : (
            <View
              style={[
                { backgroundColor: colors.surface, borderColor: colors.divider },
                item.first ? styles.groupTop : null,
                item.last ? styles.groupBottom : null,
              ]}
            >
              {!item.first ? <Divider inset={layout.screenPadding + MARK + space.md} /> : null}
              <AnswerRow entry={item.entry} />
            </View>
          )
        }
        ListEmptyComponent={
          history.isPending ? (
            <RowsSkeleton rows={4} />
          ) : history.isError ? (
            <ErrorState onRetry={() => void history.refetch()} />
          ) : (
            <EmptyState icon={Clock} message={t('practice.historyEmpty')} />
          )
        }
        onEndReached={history.loadMore}
        ListFooterComponent={<ListFooter loading={history.isFetchingNextPage} />}
      />
    </View>
  );
}

function AnswerRow({ entry }: { entry: HistoryEntry }) {
  const t = useT();
  const colors = useColors();
  const tone = entry.is_correct ? colors.accent : colors.danger;
  return (
    <View style={styles.row} accessible accessibilityLabel={`${entry.is_correct ? t('practice.right') : t('practice.incorrect')}. ${entry.prompt}. ${t('practice.youAnswered', { a: entry.answer })}`}>
      {entry.is_correct ? <CheckCircle size={MARK} weight="fill" color={tone} /> : <XCircle size={MARK} weight="fill" color={tone} />}
      <View style={styles.text}>
        <AppText variant="body" weight="medium" numberOfLines={3}>
          {entry.prompt}
        </AppText>
        <AppText variant="caption" weight="semibold" numberOfLines={2} style={{ color: tone }}>
          {t('practice.youAnswered', { a: entry.answer })}
        </AppText>
        {entry.topic ? (
          <AppText variant="caption" tone="textTertiary" numberOfLines={1}>
            {entry.topic.name}
          </AppText>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  day: { flexDirection: 'row', alignItems: 'baseline', gap: space.md, paddingHorizontal: layout.screenPadding, paddingTop: space.xxl, paddingBottom: space.sm },
  groupTop: { borderTopWidth: StyleSheet.hairlineWidth },
  groupBottom: { borderBottomWidth: StyleSheet.hairlineWidth },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md, paddingHorizontal: layout.screenPadding, paddingVertical: space.md + space.xxs },
  text: { flex: 1, gap: space.xs },
});
