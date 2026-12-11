import type { ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, SlideInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useT } from '@/i18n';
import { useColors } from '@/theme/theme';
import { layout, radius, space } from '@/theme/tokens';
import { AppText } from './AppText';
import { IconButton } from './IconButton';
import { X } from './icons';
import { KeyboardView } from './Keyboard';
import { SheetHandle } from './SheetHandle';

interface BottomSheetProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  /** A short mono line above the title ("04 / 11"). */
  eyebrow?: string;
  /** A ✕ in the header, for sheets that read like a page (a part of the paper). */
  closeButton?: boolean;
  /** Changing it starts the body again from the top (a sheet that pages through parts). */
  contentKey?: string;
  children: ReactNode;
  /** Pinned under the scrolling content (primary action). */
  footer?: ReactNode;
  /** Cap the height (fraction of the screen). */
  maxHeight?: `${number}%`;
}

/**
 * A bottom sheet on a native Modal: scrim, rounded top, the shared handle, title, scrolling body, pinned
 * footer, and keyboard avoidance for inputs. Android Back and a tap on the scrim close it. The sheet
 * is white like every surface rows live on (and like the action sheet), edged in `border`; the
 * footer is a bottom bar with a `border` rule on top.
 */
export function BottomSheet({ visible, onClose, title, subtitle, eyebrow, closeButton, contentKey, children, footer, maxHeight = '85%' }: BottomSheetProps) {
  const colors = useColors();
  const t = useT();
  const insets = useSafeAreaInsets();
  if (!visible) return null;
  return (
    <Modal transparent visible animationType="none" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <Animated.View entering={FadeIn.duration(150)} style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrim }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel={t('common.close')} />
      </Animated.View>
      {/* box-none: a tap above the sheet reaches the scrim and closes it. */}
      <KeyboardView style={styles.anchor} pointerEvents="box-none">
        <View style={styles.anchor} pointerEvents="box-none">
          <Animated.View
            entering={SlideInDown.duration(240)}
            style={[styles.sheet, { maxHeight, backgroundColor: colors.surface, borderColor: colors.border, paddingBottom: insets.bottom + space.sm }]}
          >
            <SheetHandle />
            {title ? (
              <View style={styles.headerRow}>
                <View style={styles.header}>
                  {eyebrow ? (
                    <AppText variant="meta" tone="textTertiary">
                      {eyebrow}
                    </AppText>
                  ) : null}
                  <AppText variant="title" accessibilityRole="header">
                    {title}
                  </AppText>
                  {subtitle ? (
                    <AppText variant="caption" tone="textSecondary">
                      {subtitle}
                    </AppText>
                  ) : null}
                </View>
                {closeButton ? <IconButton icon={X} label={t('common.close')} onPress={onClose} style={styles.close} /> : null}
              </View>
            ) : null}
            <ScrollView key={contentKey} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.body} bounces={false}>
              {children}
            </ScrollView>
            {footer ? <View style={[styles.footer, { borderTopColor: colors.border }]}>{footer}</View> : null}
          </Animated.View>
        </View>
      </KeyboardView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  anchor: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    borderWidth: StyleSheet.hairlineWidth,
    width: '100%',
    maxWidth: 600,
    alignSelf: 'center',
  },
  headerRow: { flexDirection: 'row', alignItems: 'flex-start' },
  header: { flex: 1, paddingHorizontal: layout.screenPadding, paddingTop: space.xs, paddingBottom: space.md, gap: space.xs },
  close: { marginRight: layout.screenPadding - space.sm, marginTop: -space.xs },
  body: { paddingBottom: space.md },
  footer: { paddingHorizontal: layout.screenPadding, paddingTop: space.md, borderTopWidth: StyleSheet.hairlineWidth },
});
