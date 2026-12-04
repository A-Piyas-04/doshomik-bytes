import { Image } from 'expo-image';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useUnreadCount } from '@/api/social';
import { useT } from '@/i18n';
import { usePrefs } from '@/lib/prefs';
import { go } from '@/shell/nav';
import { useTheme } from '@/theme/theme';
import { layout, motion, radius, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Bell, PlusSquare, type IconComponent } from '@/ui/icons';
import { usePop } from '@/ui/Pop';
import { Tap } from '@/ui/Tap';

const LOCKUPS = {
  dark: { en: require('../../../assets/brand/lockup-en-light.png'), bn: require('../../../assets/brand/lockup-bn-light.png') },
  light: { en: require('../../../assets/brand/lockup-en.png'), bn: require('../../../assets/brand/lockup-bn.png') },
};
/** The EN lockup is wide and short, the BN one taller; size both to the same visual weight. */
const SIZE = { en: { width: 104, height: 28 }, bn: { width: 71, height: 33 } };

/** Every control is a 44 dp target; the two glyphs share one size and one weight. */
const TARGET = 44;
const GLYPH = 24;
/** The language switch: two 32 dp options on a 32 dp track, with a thumb that slides between them. */
const OPTION = 32;
const TRACK_PAD = 2;
/** Both sides take the same width, so the wordmark sits in the true middle. */
const SIDE = TARGET + space.xs + OPTION * 2 + TRACK_PAD * 2 + space.xs;

/**
 * Home's header: Create on the left, the wordmark in the middle (in the app's language), the
 * language switch and Notifications on the right. Glyphs line up with the 16 dp content edge.
 */
export function HomeHeader({ onCreate }: { onCreate: () => void }) {
  const { scheme, colors } = useTheme();
  const t = useT();
  const insets = useSafeAreaInsets();
  const lang = usePrefs((s) => s.lang);
  const unread = useUnreadCount();
  const count = unread.data ?? 0;

  return (
    <View style={{ paddingTop: insets.top, backgroundColor: colors.bg }}>
      <View style={styles.row}>
        <View style={styles.side}>
          <HeaderIcon icon={PlusSquare} label={t('header.create')} onPress={onCreate} />
        </View>
        <Image source={LOCKUPS[scheme][lang]} style={SIZE[lang]} contentFit="contain" accessibilityLabel="Doshomik Bytes" accessibilityRole="header" />
        <View style={[styles.side, styles.right]}>
          <LanguageSwitch />
          <HeaderIcon icon={Bell} label={count > 0 ? t('header.notificationsUnread', { n: count }) : t('header.notifications')} onPress={go.notifications} badge={count} />
        </View>
      </View>
    </View>
  );
}

/** A header glyph that dips while pressed, with an unread count on its top-right corner. */
function HeaderIcon({ icon: Icon, label, onPress, badge = 0 }: { icon: IconComponent; label: string; onPress: () => void; badge?: number }) {
  const { colors } = useTheme();
  const pop = usePop();
  return (
    <Tap feedback="none" onPress={onPress} {...pop.press} accessibilityLabel={label} hitSlop={4} style={styles.target}>
      <Animated.View style={pop.style}>
        <Icon size={GLYPH} color={colors.text} />
      </Animated.View>
      {badge > 0 ? (
        <View style={[styles.badge, { backgroundColor: colors.alert, borderColor: colors.bg }]} pointerEvents="none">
          <AppText variant="micro" weight="bold" style={styles.badgeText}>
            {badge > 9 ? '9+' : String(badge)}
          </AppText>
        </View>
      ) : null}
    </Tap>
  );
}

/** বাং | EN: the active language sits on a raised thumb that slides across on a tap. */
function LanguageSwitch() {
  const { scheme, colors } = useTheme();
  const t = useT();
  const reduced = useReducedMotion();
  const lang = usePrefs((s) => s.lang);
  const setPrefs = usePrefs((s) => s.set);
  const at = lang === 'bn' ? 0 : 1;
  const thumb = useSharedValue(at);
  useEffect(() => {
    thumb.set(reduced ? at : withTiming(at, { duration: motion.state, easing: Easing.out(Easing.cubic) }));
  }, [at, reduced, thumb]);
  const thumbStyle = useAnimatedStyle(() => ({ transform: [{ translateX: thumb.get() * OPTION }] }));

  return (
    <Tap
      feedback="none"
      onPress={() => setPrefs({ lang: lang === 'en' ? 'bn' : 'en' })}
      accessibilityLabel={t('header.langToggleLabel')}
      accessibilityRole="switch"
      accessibilityState={{ checked: lang === 'bn' }}
      hitSlop={4}
      style={styles.langHit}
    >
      {/* The thumb is always the lighter of the two, so it reads as raised in either theme. */}
      <View style={[styles.track, { backgroundColor: scheme === 'dark' ? colors.surface : colors.elevated }]}>
        <Animated.View style={[styles.thumb, { backgroundColor: scheme === 'dark' ? colors.elevated : colors.surface }, thumbStyle]} />
        {(['bn', 'en'] as const).map((option) => (
          <View key={option} style={styles.option}>
            <AppText variant="micro" weight={option === lang ? 'bold' : 'semibold'} tone={option === lang ? 'text' : 'textTertiary'}>
              {option === 'bn' ? 'বাং' : 'EN'}
            </AppText>
          </View>
        ))}
      </View>
    </Tap>
  );
}

const styles = StyleSheet.create({
  row: {
    height: layout.headerHeight,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: layout.screenPadding - (TARGET - GLYPH) / 2,
  },
  side: { width: SIDE, flexDirection: 'row', alignItems: 'center', gap: space.xs },
  right: { justifyContent: 'flex-end' },
  target: { width: TARGET, height: TARGET, alignItems: 'center', justifyContent: 'center' },
  // Anchored at its left edge over the bell's upper right, so "9+" grows outwards, not over it.
  badge: {
    position: 'absolute',
    top: 5,
    left: TARGET / 2 + 2,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 3,
    borderRadius: radius.xs,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { color: '#FFFFFF', fontSize: 10, lineHeight: 12 },
  langHit: { height: TARGET, justifyContent: 'center' },
  track: { flexDirection: 'row', height: OPTION, padding: TRACK_PAD, borderRadius: radius.sm },
  thumb: { position: 'absolute', top: TRACK_PAD, left: TRACK_PAD, width: OPTION, height: OPTION - TRACK_PAD * 2, borderRadius: radius.sm - TRACK_PAD },
  option: { width: OPTION, alignItems: 'center', justifyContent: 'center' },
});
