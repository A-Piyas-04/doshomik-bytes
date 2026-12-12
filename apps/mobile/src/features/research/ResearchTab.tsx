import { useScrollToTop } from 'expo-router';
import { useRef, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useT } from '@/i18n';
import { useColors } from '@/theme/theme';
import { ResearchHome, type ScrollableHandle } from './ResearchHome';
import { ResearchSearch } from './search/ResearchSearch';

/**
 * The Research tab (owner, 5 Dec 2026: Research moved from a sub-tab of Home into the bottom bar,
 * in Reels' old place). The title at the height of every other tab's header, paper search on the
 * right, then Research's page: your desk, reading paths, papers. Search opens in place (the icon
 * widens into the field; see search/ResearchSearch). Tapping the tab again scrolls to the top.
 */
export function ResearchTab({ leading }: { leading?: ReactNode } = {}) {
  const t = useT();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const listRef = useRef<ScrollableHandle>(null);
  const proxy = useRef({ scrollToTop: () => listRef.current?.scrollToTop() });
  useScrollToTop(proxy);

  return (
    <View style={[styles.root, { backgroundColor: colors.bg, paddingTop: insets.top }]}>
      <ResearchSearch title={t('tab.research')} leading={leading}>
        <ResearchHome ref={listRef} />
      </ResearchSearch>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
