import { FlashList } from '@shopify/flash-list';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { usePracticeHistory } from '@/api/learn';
import type { HistoryEntry } from '@/api/types';
import { useLang, useT } from '@/i18n';
import { useColors } from '@/theme/theme';
import { layout, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { ListFooter } from '@/ui/Bits';
import { CheckCircle, Clock, XCircle } from '@/ui/icons';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { RowsSkeleton } from '@/ui/Skeleton';
import { EmptyState, ErrorState } from '@/ui/States';
import { byDay } from '../xp/xp-text';

type Row = { kind: 'day'; label: string } | { kind: 'answer'; entry: HistoryEntry; first: boolean; key: string };

/** Every answer given, newest first, under day headers, marked right or wrong. */
export function PracticeHistoryScreen() {
  const t = useT();
  const lang = useLang();
  const colors = useColors();
  const history = usePracticeHistory();
  const rows = useMemo<Row[]>(
    () =>
      byDay(history.items, (entry) => entry.created_at, lang).flatMap((day) => [
        { kind: 'day' as const, label: day.label },
        ...day.items.map((entry, index) => ({ kind: 'answer' as const, entry, first: index === 0, key: `${entry.question_id}-${entry.created_at}` })),
      ]),
    [history.items, lang],
  );

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <ScreenHeader title={t('practice.history')} />
      <FlashList
        data={rows}
        keyExtractor={(row) => (row.kind === 'day' ? `day-${row.label}` : row.key)}
        getItemType={(row) => row.kind}
        renderItem={({ item }) =>
          item.kind === 'day' ? (
            <AppText variant="meta" tone="textTertiary" style={styles.day} accessibilityRole="header">
              {item.label}
            </AppText>
          ) : (
            <View
              style={[
                styles.row,
                { backgroundColor: colors.surface, borderBottomColor: colors.divider },
                item.first ? { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.divider } : null,
              ]}
            >
              {item.entry.is_correct ? <CheckCircle size={20} weight="fill" color={colors.accent} /> : <XCircle size={20} weight="fill" color={colors.danger} />}
              <View style={styles.text}>
                <AppText variant="body" numberOfLines={2}>
                  {item.entry.prompt}
                </AppText>
                <AppText variant="caption" tone="textSecondary" numberOfLines={1}>
                  {[item.entry.answer, item.entry.topic?.name].filter(Boolean).join(' · ')}
                </AppText>
              </View>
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

const styles = StyleSheet.create({
  root: { flex: 1 },
  day: { paddingHorizontal: layout.screenPadding, paddingTop: space.xl, paddingBottom: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: layout.screenPadding, paddingVertical: space.md, borderBottomWidth: StyleSheet.hairlineWidth },
  text: { flex: 1, gap: 2 },
});
