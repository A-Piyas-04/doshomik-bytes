import { ActivityIndicator, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useColors } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';
import { AppText } from './AppText';
import type { IconComponent } from './icons';
import { Tap } from './Tap';

type Kind = 'primary' | 'secondary' | 'ghost' | 'danger' | 'practice';

export interface ButtonProps {
  label: string;
  onPress?: () => void;
  kind?: Kind;
  /** 44 dp (default), 36 dp inside rows, 52 dp for the one big action of a screen. */
  size?: 'lg' | 'md' | 'sm';
  icon?: IconComponent;
  /** Icon after the label (external links). */
  trailingIcon?: IconComponent;
  disabled?: boolean;
  loading?: boolean;
  /** Stretch to the parent's width. */
  block?: boolean;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * Buttons. One primary per view. Radius 8 (never a pill). Secondary is a quiet `elevated` fill with no
 * outline, ghost is text only (for low-emphasis actions inside rows). Practice is the primary of
 * practice and exam screens: Practice's yellow with ink text.
 *
 * Disabled is its own state, not a faded copy: the quiet fill with tertiary text, so "not yet"
 * never looks like a washed-out primary. Loading keeps the button's colours and shows a spinner.
 */
export function Button({
  label,
  onPress,
  kind = 'primary',
  size = 'md',
  icon: Icon,
  trailingIcon: Trailing,
  disabled,
  loading,
  block,
  accessibilityLabel,
  accessibilityHint,
  style,
}: ButtonProps) {
  const colors = useColors();
  const off = disabled && !loading;
  const FG: Record<Kind, string> = { primary: colors.onAccent, practice: colors.onPractice, danger: colors.danger, ghost: colors.accent, secondary: colors.text };
  const fg = off ? colors.textTertiary : FG[kind];
  const container: ViewStyle =
    kind === 'ghost'
      ? { backgroundColor: 'transparent' }
      : kind === 'primary' && !off
        ? { backgroundColor: colors.accent }
        : kind === 'practice' && !off
          ? { backgroundColor: colors.practice }
          : // Secondary, danger and any disabled button: a quiet fill, no outline, so a screen of buttons isn't a screen of boxes.
            { backgroundColor: colors.elevated };
  const height = size === 'lg' ? 52 : size === 'md' ? 44 : 36;
  const inactive = disabled || loading;

  return (
    <Tap
      onPress={inactive ? undefined : onPress}
      disabled={inactive}
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      style={[
        styles.base,
        { height, paddingHorizontal: kind === 'ghost' ? space.sm : size === 'sm' ? space.md : space.lg },
        container,
        block ? styles.block : null,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={fg} />
      ) : (
        <View style={styles.content}>
          {Icon ? <Icon size={size === 'lg' ? 20 : 18} color={fg} weight="bold" /> : null}
          <AppText variant={size === 'sm' ? 'label' : 'bodyStrong'} weight="semibold" style={{ color: fg }} numberOfLines={1}>
            {label}
          </AppText>
          {Trailing ? <Trailing size={16} color={fg} weight="bold" /> : null}
        </View>
      )}
    </Tap>
  );
}

const styles = StyleSheet.create({
  base: { borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center', minWidth: 44 },
  block: { alignSelf: 'stretch' },
  content: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
});
