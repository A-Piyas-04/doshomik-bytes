import { usePathname } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useMe } from '@/api/social';
import { UploadBanner } from '@/features/create/UploadBanner';
import { useT, type MessageKey } from '@/i18n';
import { useColors } from '@/theme/theme';
import { layout, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Avatar } from '@/ui/Avatar';
import { BookOpen, FilmSlate, House, MagnifyingGlass, type IconComponent } from '@/ui/icons';
import { usePop } from '@/ui/Pop';
import { Tap } from '@/ui/Tap';
import { OfflineBanner } from './OfflineBanner';

const TABS: Record<string, { label: MessageKey; icon?: IconComponent }> = {
  '(home)': { label: 'tab.home', icon: House },
  '(learn)': { label: 'tab.learn', icon: BookOpen },
  '(explore)': { label: 'tab.explore', icon: MagnifyingGlass },
  '(reels)': { label: 'tab.reels', icon: FilmSlate },
  '(profile)': { label: 'tab.profile' },
};

/** On the reels feed the bar is part of the video: black, no rule, white marks. */
const IMMERSIVE = { bar: '#000000', active: '#FFFFFF', idle: 'rgba(255, 255, 255, 0.6)' };

/** The reels feed's own path; a screen pushed on top of it (a profile, comments) has another and gets the normal bar. */
const REELS_FEED = '/reels';

/** A practice session is a focused task with its own close button and a footer action: no tab bar under it. */
const FOCUSED = /\/practice\/session$/;

/**
 * The bottom bar: five tabs with labels (icons alone make people guess). The active tab gets the
 * filled icon and a full-strength semibold label; the others are outlines in the tertiary tone.
 * Every glyph is 24 dp, 4 dp above its label; a press dips the glyph. The one rule on top is the
 * soft divider: posts share the bar's surface colour, and without it the two would run together.
 * It stays on Reels too, as in other short-video apps, so there is always a way out; there it
 * turns black so the video runs into it. The single-reel viewer covers it, and a practice session
 * hides it (the session's footer takes the bottom inset instead).
 */
export function BrandTabBar({ state, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const colors = useColors();
  const t = useT();
  const me = useMe();
  const pathname = usePathname();
  const immersive = state.routes[state.index]?.name === '(reels)' && pathname === REELS_FEED;
  const active = immersive ? IMMERSIVE.active : colors.text;
  const idle = immersive ? IMMERSIVE.idle : colors.textTertiary;

  if (FOCUSED.test(pathname)) {
    return (
      <View>
        <UploadBanner />
        <OfflineBanner />
      </View>
    );
  }

  return (
    <View>
      <UploadBanner />
      <OfflineBanner />
      <View
        style={[
          styles.bar,
          immersive ? { backgroundColor: IMMERSIVE.bar } : { backgroundColor: colors.surface, borderTopColor: colors.divider, borderTopWidth: StyleSheet.hairlineWidth },
          { paddingBottom: insets.bottom },
        ]}
      >
        {state.routes.map((route, index) => {
          const tab = TABS[route.name];
          if (!tab) return null;
          const focused = state.index === index;
          const onPress = () => {
            const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!focused && !event.defaultPrevented) navigateToTab(route.key);
          };
          const tint = focused ? active : idle;
          const Icon = tab.icon;
          return (
            <TabButton
              key={route.key}
              label={t(tab.label)}
              focused={focused}
              tint={tint}
              onPress={onPress}
              onLongPress={() => emitter.emit({ type: 'tabLongPress', target: route.key })}
            >
              {Icon ? (
                <Icon size={24} color={tint} weight={focused ? 'fill' : 'regular'} />
              ) : (
                <View style={[styles.avatarRing, { borderColor: focused ? active : 'transparent' }]}>
                  <Avatar url={me.data?.avatar_url} name={me.data?.display_name ?? me.data?.username ?? '?'} size={24} />
                </View>
              )}
            </TabButton>
          );
        })}
      </View>
    </View>
  );
}

interface TabButtonProps {
  label: string;
  focused: boolean;
  tint: string;
  onPress: () => void;
  onLongPress: () => void;
  children: ReactNode;
}

function TabButton({ label, focused, tint, onPress, onLongPress, children }: TabButtonProps) {
  const pop = usePop();
  return (
    <Tap
      onPress={onPress}
      onLongPress={onLongPress}
      {...pop.press}
      accessibilityRole="tab"
      accessibilityState={{ selected: focused }}
      accessibilityLabel={label}
      feedback="none"
      style={styles.tab}
    >
      <Animated.View style={pop.style}>{children}</Animated.View>
      <AppText variant="micro" weight={focused ? 'semibold' : 'medium'} style={{ color: tint }} numberOfLines={1}>
        {label}
      </AppText>
    </Tap>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row' },
  tab: { flex: 1, height: layout.tabBarHeight, alignItems: 'center', justifyContent: 'center', gap: space.xs },
  // The ring sits outside the 24 dp picture without growing its box, so every label lines up.
  avatarRing: { borderWidth: 1.5, borderRadius: 14, padding: 1, margin: -2.5 },
});
