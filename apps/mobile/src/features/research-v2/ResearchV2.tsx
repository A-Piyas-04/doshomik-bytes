import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColors } from '@/theme/theme';
import { layout, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { IconButton } from '@/ui/IconButton';
import { MagnifyingGlass } from '@/ui/icons';
import { SegmentedTabs } from '@/ui/SegmentedTabs';
import { Discover } from './sections/Discover';
import { ExploreSection } from './sections/Explore';
import { LibrarySection } from './sections/Library';
import { TrailsSection } from './sections/Trails';
import { useRxT } from './strings';

type Section = 'discover' | 'explore' | 'trails' | 'library';

/**
 * Research V2 (experimental): the same header as V1 (switcher, title, search) over four internal
 * sections. The bottom tab bar is untouched. A section mounts the first time it is opened and then
 * stays mounted while hidden, so its scroll position and filters survive switching.
 */
export function ResearchV2({ leading }: { leading?: ReactNode }) {
  const t = useRxT();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [section, setSection] = useState<Section>('discover');
  const [opened, setOpened] = useState<Record<Section, boolean>>({ discover: true, explore: false, trails: false, library: false });
  const [focusSearch, setFocusSearch] = useState(0);

  const open = (next: Section) => {
    setSection(next);
    setOpened((o) => (o[next] ? o : { ...o, [next]: true }));
  };
  const goSearch = () => {
    open('explore');
    setFocusSearch((n) => n + 1);
  };

  const pane = (name: Section, node: ReactNode) => (opened[name] ? <View style={[styles.flex, section !== name && styles.hidden]}>{node}</View> : null);

  return (
    <View style={[styles.root, { backgroundColor: colors.bg, paddingTop: insets.top }]}>
      <View style={styles.header}>
        {leading}
        <AppText variant="display" accessibilityRole="header" style={styles.title}>
          {t('rx.title')}
        </AppText>
        <IconButton icon={MagnifyingGlass} label={t('rx.search')} onPress={goSearch} />
      </View>
      <SegmentedTabs
        options={[
          { value: 'discover', label: t('rx.sec.discover') },
          { value: 'explore', label: t('rx.sec.explore') },
          { value: 'trails', label: t('rx.sec.trails') },
          { value: 'library', label: t('rx.sec.library') },
        ]}
        value={section}
        onChange={open}
      />
      {pane('discover', <Discover onExplore={() => open('explore')} />)}
      {pane('explore', <ExploreSection focusSignal={focusSearch} />)}
      {pane('trails', <TrailsSection />)}
      {pane('library', <LibrarySection onExplore={() => open('explore')} />)}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  hidden: { display: 'none' },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingLeft: layout.screenPadding, paddingRight: layout.screenPadding - 10, height: layout.headerHeight },
  title: { flex: 1 },
});
