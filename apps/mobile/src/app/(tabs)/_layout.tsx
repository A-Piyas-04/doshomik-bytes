import { Tabs } from 'expo-router/js-tabs';
import { BrandTabBar } from '@/shell/BrandTabBar';
import { useColors } from '@/theme/theme';

/**
 * Home · Learn · Explore · Research · Profile. Each tab has its own stack with shared screens.
 * Research took Reels' place on 5 Dec 2026 (owner); Reels is a page of its own (`app/reels.tsx`),
 * opened from Home's header.
 */
export default function TabsLayout() {
  const colors = useColors();
  return (
    <Tabs
      tabBar={(props) => <BrandTabBar {...props} />}
      backBehavior="history"
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.bg } }}
    >
      <Tabs.Screen name="(home)" />
      <Tabs.Screen name="(learn)" />
      <Tabs.Screen name="(explore)" />
      <Tabs.Screen name="(research)" />
      <Tabs.Screen name="(profile)" />
    </Tabs>
  );
}
