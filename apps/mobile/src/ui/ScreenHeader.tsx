import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useT } from '@/i18n';
import { useColors } from '@/theme/theme';
import { layout, space } from '@/theme/tokens';
import { AppText } from './AppText';
import { IconButton } from './IconButton';
import { CaretLeft, X } from './icons';

interface ScreenHeaderProps {
  title?: string;
  /** Show a back button (pushed screens) or a close button (modals). */
  leading?: 'back' | 'close' | 'none';
  onLeading?: () => void;
  right?: ReactNode;
  /** Draw a hairline under the header. */
  divider?: boolean;
  /** Skip the top safe-area inset (inside sheets). */
  noInset?: boolean;
  /** Match a screen that reads on the white surface (paper, lesson). */
  surface?: boolean;
  /** A coloured header (the paper's area): background and the colour of everything on it. */
  tint?: { bg: string; fg: string };
}

/**
 * The header of every pushed screen: back, a left-aligned title (17 semibold), up to two actions.
 * Glyphs sit on the 16 dp content edge; the rule under it is the soft divider.
 */
export function ScreenHeader({ title, leading = 'back', onLeading, right, divider = true, noInset, surface, tint }: ScreenHeaderProps) {
  const colors = useColors();
  const t = useT();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const goBack = onLeading ?? (() => (router.canGoBack() ? router.back() : router.replace('/')));

  return (
    <View
      style={[
        styles.bar,
        { paddingTop: noInset ? 0 : insets.top, backgroundColor: tint?.bg ?? (surface ? colors.surface : colors.bg), borderBottomColor: divider && !tint ? colors.divider : 'transparent' },
      ]}
    >
      <View style={styles.row}>
        {leading === 'none' ? (
          <View style={styles.spacer} />
        ) : (
          <IconButton icon={leading === 'back' ? CaretLeft : X} color={tint?.fg} label={t(leading === 'back' ? 'a11y.back' : 'common.close')} onPress={goBack} />
        )}
        <AppText variant="lead" numberOfLines={1} style={[styles.title, tint ? { color: tint.fg } : null]} accessibilityRole="header">
          {title ?? ''}
        </AppText>
        <View style={styles.right}>{right}</View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { borderBottomWidth: StyleSheet.hairlineWidth },
  // A 44 dp target around a 24 dp glyph: 6 dp of padding puts the glyph on the 16 dp edge.
  row: { height: layout.headerHeight, flexDirection: 'row', alignItems: 'center', paddingHorizontal: layout.screenPadding - 10 },
  // With no back button the title starts on the 16 dp edge too.
  spacer: { width: 6 },
  title: { flex: 1, marginLeft: space.xs },
  right: { flexDirection: 'row', alignItems: 'center' },
});
