import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useColors } from '@/theme/theme';
import { layout, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Tap } from '@/ui/Tap';
import { EDGE } from '@/ui/Raised';

/** A section's name: plain and bold, with one optional action on the right ("See all"). */
export function Heading({ label, action, onAction }: { label: string; action?: string; onAction?: () => void }) {
  return (
    <View style={styles.heading}>
      <AppText variant="title" accessibilityRole="header" style={styles.flex}>
        {label}
      </AppText>
      {action && onAction ? (
        <Tap onPress={onAction} hitSlop={12}>
          <AppText variant="label" weight="semibold" tone="accent">
            {action}
          </AppText>
        </Tap>
      ) : null}
    </View>
  );
}

/** Rows on one white surface, edge to edge, with hairlines above and below. */
export function Rows({ children }: { children: ReactNode }) {
  const colors = useColors();
  return <View style={[styles.rows, { backgroundColor: colors.surface, borderColor: colors.border, borderBottomColor: colors.edge, borderBottomWidth: EDGE.bottom }]}>{children}</View>;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  // More room above than below, so a heading belongs to the list under it.
  heading: { flexDirection: 'row', alignItems: 'baseline', paddingHorizontal: layout.screenPadding, paddingTop: space.x3, paddingBottom: space.md },
  rows: { borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth },
});
