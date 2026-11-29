import { FlashList } from '@shopify/flash-list';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import type { XpEvent } from '@/api/types';
import { useXpEvents } from '@/api/xp';
import { useLang, useT } from '@/i18n';
import { useColors } from '@/theme/theme';
import { layout, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { ListFooter } from '@/ui/Bits';
import { Sparkle } from '@/ui/icons';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { RowsSkeleton } from '@/ui/Skeleton';
import { EmptyState, ErrorState } from '@/ui/States';
import { XpEventRow } from './ProgressScreen';
import { byDay } from './xp-text';

type Row = { kind: 'day'; label: string } | { kind: 'event'; event: XpEvent; first: boolean };

/** Every award, newest first, under day headers. */
export function XpHistoryScreen() {
  const t = useT();
  const lang = useLang();
  const colors = useColors();
  const events = useXpEvents(30);
  const rows = useMemo<Row[]>(
    () =>
      byDay(events.items, (event) => event.created_at, lang).flatMap((day) => [
        { kind: 'day' as const, label: day.label },
        ...day.items.map((event, index) => ({ kind: 'event' as const, event, first: index === 0 })),
      ]),
    [events.items, lang],
  );

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <ScreenHeader title={t('xp.history')} />
      <FlashList
        data={rows}
        keyExtractor={(row) => (row.kind === 'day' ? `day-${row.label}` : row.event.id)}
        getItemType={(row) => row.kind}
        renderItem={({ item }) =>
          item.kind === 'day' ? (
            <AppText variant="meta" tone="textTertiary" style={styles.day} accessibilityRole="header">
              {item.label}
            </AppText>
          ) : (
            <View
              style={[
                { backgroundColor: colors.surface, borderColor: colors.divider },
                styles.row,
                item.first ? { borderTopWidth: StyleSheet.hairlineWidth } : null,
              ]}
            >
              <XpEventRow event={item.event} />
            </View>
          )
        }
        ListEmptyComponent={
          events.isPending ? (
            <RowsSkeleton rows={5} />
          ) : events.isError ? (
            <ErrorState onRetry={() => void events.refetch()} />
          ) : (
            <EmptyState icon={Sparkle} message={t('xp.historyEmpty')} />
          )
        }
        onEndReached={events.loadMore}
        ListFooterComponent={<ListFooter loading={events.isFetchingNextPage} done={!events.hasNextPage && rows.length > 0} doneLabel={t('common.endOfList')} />}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  day: { paddingHorizontal: layout.screenPadding, paddingTop: space.xl, paddingBottom: space.sm },
  row: { borderBottomWidth: StyleSheet.hairlineWidth },
});
