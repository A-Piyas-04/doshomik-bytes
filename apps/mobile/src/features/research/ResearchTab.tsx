import { useScrollToTop } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useT } from '@/i18n';
import { useColors } from '@/theme/theme';
import { SegmentedTabs } from '@/ui/SegmentedTabs';
import { ExploreSection, type ExploreHandle } from '../research-v2/sections/Explore';
import { ResearchHome, type ScrollableHandle } from './ResearchHome';
import { ResearchSearch } from './search/ResearchSearch';

type Pane = 'papers' | 'roadmaps';

/**
 * The Research tab (owner, 5 Dec 2026: Research moved from a sub-tab of Home into the bottom bar,
 * in Reels' old place). The title at the height of every other tab's header, paper search on the
 * right, then two sub-tabs (owner, 12 Dec 2026):
 *   - Papers: V2's Explore, the same component, with its filters behind a filter button
 *     (domains multiple-choice; difficulty and "used for" one each). Its cards open V2's paper page.
 *   - Roadmaps (ResearchHome): the Library in an ink block with Trails beside its heading, then the
 *     fields as 3D holograms on a ring (holo/HoloRing) and the front field's roadmap.
 * Search opens in place (the icon widens into the field; see search/ResearchSearch). A pane mounts
 * the first time it is opened and then stays mounted while hidden, so it keeps its scroll and
 * filters. Tapping the tab again scrolls the pane in front to the top.
 */
export function ResearchTab({ leading }: { leading?: ReactNode } = {}) {
  const t = useT();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [pane, setPane] = useState<Pane>('papers');
  const [opened, setOpened] = useState<Record<Pane, boolean>>({ papers: true, roadmaps: false });
  const papersRef = useRef<ExploreHandle>(null);
  const roadmapsRef = useRef<ScrollableHandle>(null);
  const paneRef = useRef(pane);
  useEffect(() => {
    paneRef.current = pane;
  }, [pane]);
  const proxy = useRef({ scrollToTop: () => (paneRef.current === 'papers' ? papersRef.current : roadmapsRef.current)?.scrollToTop() });
  useScrollToTop(proxy);

  const open = (next: Pane) => {
    setPane(next);
    setOpened((o) => (o[next] ? o : { ...o, [next]: true }));
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.bg, paddingTop: insets.top }]}>
      <ResearchSearch title={t('tab.research')} leading={leading}>
        <SegmentedTabs
          options={[
            { value: 'papers', label: t('research.papers') },
            { value: 'roadmaps', label: t('research.roadmaps') },
          ]}
          value={pane}
          onChange={open}
        />
        {opened.papers ? (
          <View style={[styles.flex, pane !== 'papers' && styles.hidden]}>
            <ExploreSection ref={papersRef} filterMode="sheet" />
          </View>
        ) : null}
        {opened.roadmaps ? (
          <View style={[styles.flex, pane !== 'roadmaps' && styles.hidden]}>
            <ResearchHome ref={roadmapsRef} active={pane === 'roadmaps'} />
          </View>
        ) : null}
      </ResearchSearch>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  hidden: { display: 'none' },
});
