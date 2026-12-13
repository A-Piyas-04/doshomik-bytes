import { FlashList } from '@shopify/flash-list';
import { useCallback, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useMyPapers, useToggleSave, useUserTrails } from '@/api/research';
import { useMe } from '@/api/social';
import type { PaperCard, Trail } from '@/api/types';
import { useT } from '@/i18n';
import { go } from '@/shell/nav';
import { useColors } from '@/theme/theme';
import { space } from '@/theme/tokens';
import { ListFooter } from '@/ui/Bits';
import { BookmarkSimple, Path } from '@/ui/icons';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { SegmentedTabs } from '@/ui/SegmentedTabs';
import { RowsSkeleton } from '@/ui/Skeleton';
import { EmptyState } from '@/ui/States';
import { PaperRow } from './PaperRow';
import { CardGap } from './ResearchHome';
import { TrailRow } from './TrailsScreen';
import { TabSwap } from '@/ui/TabSwap';

type Tab = 'saved' | 'trails';
const TABS: readonly Tab[] = ['saved', 'trails'];

/** My research: Saved · My trails. (The reading stats and the Read list went with the reading tracker, 13 Dec 2026.) */
export function LibraryScreen() {
  const t = useT();
  const colors = useColors();
  const [tab, setTab] = useState<Tab>('saved');
  const me = useMe();
  const saved = useMyPapers('saved');
  const trails = useUserTrails(tab === 'trails' ? me.data?.id : undefined);
  const toggleSave = useToggleSave();
  const onSave = useCallback((id: string, save: boolean) => toggleSave.mutate({ id, save }), [toggleSave]);
  const renderPaper = useCallback(({ item }: { item: PaperCard }) => <PaperRow paper={item} onOpen={go.paper} onToggleSave={onSave} />, [onSave]);
  const renderTrail = useCallback(({ item }: { item: Trail }) => <TrailRow trail={item} showStatus variant="card" />, []);

  const options = useMemo(
    () => [
      { value: 'saved' as const, label: t('lib.saved') },
      { value: 'trails' as const, label: t('lib.myTrails') },
    ],
    [t],
  );

  const list = saved;
  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <ScreenHeader title={t('lib.title')} />
      {/* The tabs stay put above the list, so their underline slides; the list slides in per tab. */}
      <SegmentedTabs options={options} value={tab} onChange={setTab} style={styles.tabs} />
      <TabSwap value={tab} order={TABS} style={styles.flex}>
      {tab === 'trails' ? (
        <FlashList
          data={trails.items}
          renderItem={renderTrail}
          keyExtractor={(item) => item.id}
          ItemSeparatorComponent={CardGap}
          ListEmptyComponent={trails.isPending ? <RowsSkeleton rows={2} /> : <EmptyState icon={Path} message={t('lib.trailsEmpty')} actionLabel={t('trails.new')} onAction={() => go.newTrail()} />}
          onEndReached={trails.loadMore}
          ListFooterComponent={<ListFooter loading={trails.isFetchingNextPage} />}
        />
      ) : (
        <FlashList
          data={list.items}
          renderItem={renderPaper}
          keyExtractor={(item) => item.id}
          ItemSeparatorComponent={CardGap}
          ListEmptyComponent={
            list.isPending ? (
              <RowsSkeleton rows={3} />
            ) : (
              <EmptyState icon={BookmarkSimple} message={t('lib.savedEmpty')} actionLabel={t('research.papers')} onAction={() => go.paperSearch()} />
            )
          }
          onEndReached={list.loadMore}
          ListFooterComponent={<ListFooter loading={list.isFetchingNextPage} />}
        />
      )}
      </TabSwap>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  tabs: { marginTop: space.md, marginBottom: space.sm },
});
