import { useScrollToTop } from 'expo-router';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { CreateMenu } from '@/features/home/CreateMenu';
import { HomeHeader } from '@/features/home/HomeHeader';
import { ResearchHome, type ScrollableHandle } from '@/features/research/ResearchHome';
import { FeedPane } from '@/features/social/FeedPane';
import { useT } from '@/i18n';
import { usePrefs, type HomePane } from '@/lib/prefs';
import { useColors } from '@/theme/theme';
import { motion } from '@/theme/tokens';
import { SegmentedTabs } from '@/ui/SegmentedTabs';

/**
 * Home: the header, then two sub-tabs under it, Feed and Research. Both panes stay mounted so
 * each keeps its scroll position; the last one used is remembered. Tapping the Home tab again
 * scrolls the visible pane to the top.
 */
export default function HomeScreen() {
  const t = useT();
  const colors = useColors();
  const pane = usePrefs((s) => s.homePane);
  const setPrefs = usePrefs((s) => s.set);
  const [creating, setCreating] = useState(false);
  const feedRef = useRef<ScrollableHandle>(null);
  const researchRef = useRef<ScrollableHandle>(null);
  const [researchMounted, setResearchMounted] = useState(pane === 'research');

  const paneRef = useRef(pane);
  useEffect(() => {
    paneRef.current = pane;
  }, [pane]);
  const proxy = useRef({ scrollToTop: () => (paneRef.current === 'feed' ? feedRef : researchRef).current?.scrollToTop() });
  useScrollToTop(proxy);

  const setPane = (next: HomePane) => {
    if (next === 'research') setResearchMounted(true);
    setPrefs({ homePane: next });
  };
  const options = useMemo(
    () => [
      { value: 'feed' as const, label: t('home.feed') },
      { value: 'research' as const, label: t('home.research') },
    ],
    [t],
  );

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <HomeHeader onCreate={() => setCreating(true)} />
      <SegmentedTabs options={options} value={pane} onChange={setPane} />
      <Pane visible={pane === 'feed'}>
        <FeedPane ref={feedRef} onOpenResearch={() => setPane('research')} />
      </Pane>
      {/* Also when another screen switched the pane (Explore's "See all" on trending papers). */}
      {researchMounted || pane === 'research' ? (
        <Pane visible={pane === 'research'}>
          <ResearchHome ref={researchRef} active={pane === 'research'} />
        </Pane>
      ) : null}
      <CreateMenu visible={creating} onClose={() => setCreating(false)} />
    </View>
  );
}

/** A pane stays mounted while hidden (it keeps its scroll); shown again, it fades in. */
function Pane({ visible, children }: { visible: boolean; children: ReactNode }) {
  const reduced = useReducedMotion();
  const opacity = useSharedValue(1);
  const wasVisible = useRef(visible);
  useEffect(() => {
    if (visible && !wasVisible.current && !reduced) {
      opacity.set(0);
      opacity.set(withTiming(1, { duration: motion.state }));
    }
    wasVisible.current = visible;
  }, [visible, reduced, opacity]);
  const style = useAnimatedStyle(() => ({ opacity: opacity.get() }));
  return <Animated.View style={[styles.pane, visible ? null : styles.hidden, style]}>{children}</Animated.View>;
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  pane: { flex: 1 },
  hidden: { display: 'none' },
});
