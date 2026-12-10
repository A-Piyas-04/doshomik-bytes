import { useScrollToTop } from 'expo-router';
import { useRef, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useT } from '@/i18n';
import { go } from '@/shell/nav';
import { useColors } from '@/theme/theme';
import { layout } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { IconButton } from '@/ui/IconButton';
import { MagnifyingGlass } from '@/ui/icons';
import { ResearchHome, type ScrollableHandle } from './ResearchHome';

/**
 * The Research tab (owner, 5 Dec 2026: Research moved from a sub-tab of Home into the bottom bar,
 * in Reels' old place). The title at the height of every other tab's header, paper search on the
 * right, then Research's page: your desk, reading paths, papers. Tapping the tab again scrolls to
 * the top.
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
      <View style={[styles.header, leading ? styles.withLeading : null]}>
        {/* Development only: the Research V1/V2 switch (features/research-v2). Absent otherwise. */}
        {leading}
        <AppText variant="display" accessibilityRole="header" style={styles.title}>
          {t('tab.research')}
        </AppText>
        <IconButton icon={MagnifyingGlass} label={t('research.searchPapers')} onPress={go.paperSearch} />
      </View>
      <ResearchHome ref={listRef} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  // The same height as every other tab's header, so switching tabs never shifts the content. The
  // search glyph's 44 dp target ends 10 dp from the edge, so the glyph lines up with the 16 dp edge.
  header: { flexDirection: 'row', alignItems: 'center', paddingLeft: layout.screenPadding, paddingRight: layout.screenPadding - 10, height: layout.headerHeight },
  title: { flex: 1 },
  withLeading: { gap: 8 },
});
