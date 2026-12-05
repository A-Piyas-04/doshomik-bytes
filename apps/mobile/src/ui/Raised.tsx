import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import { useColors } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';

/**
 * The "raised paper" edge: a 1.5 dp border all round and a 3 dp bottom edge, in the edge token
 * unless a state colours it. Pressing drops the edge to 1 dp and moves the surface 2 dp down, so it
 * reads as pushed in while its footprint stays the same and nothing around it moves.
 */
export const EDGE = { side: 1.5, bottom: 3, pressed: 1 } as const;

interface RaisedProps {
  children?: ReactNode;
  /** The border and bottom edge; the edge token by default. */
  edge?: string;
  /** The face; the surface by default. */
  face?: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * A raised surface for the few things on Practice that are objects to act on or read as one unit:
 * a panel of practice modes, the performance panel, the quiz list, answer options and the short
 * answer box. Plain rows and lists stay flat; no shadows, no gloss, no new colours. Keep vertical
 * spacing on the parent (gap), not on this view: the pressed state owns its top margin.
 */
export function Raised({ children, edge, face, style }: RaisedProps) {
  const colors = useColors();
  return <View style={[styles.base, { borderColor: edge ?? colors.edge, backgroundColor: face ?? colors.surface }, style]}>{children}</View>;
}

/** A raised surface you press. Disabled keeps the edge and stays still. */
export function RaisedTap({ edge, face, style, disabled, ...rest }: Omit<PressableProps, 'style'> & RaisedProps) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole={rest.accessibilityRole ?? 'button'}
      disabled={disabled}
      {...rest}
      style={({ pressed }) => [
        styles.base,
        { borderColor: edge ?? colors.edge, backgroundColor: face ?? colors.surface },
        style,
        pressed && !disabled ? styles.pressed : null,
      ]}
    />
  );
}

/**
 * The gap between full-width sheets in a feed: the sheet above ends on the 3 dp ledge, then the page
 * shows, then a hairline starts the next sheet. Each post reads as a sheet laid on the page, with no
 * shadow (owner, 5 Dec 2026: sections must stay distinct on the near-white page).
 */
export function SheetGap() {
  const colors = useColors();
  return <View style={[styles.sheetGap, { backgroundColor: colors.bg, borderTopColor: colors.edge, borderBottomColor: colors.border }]} />;
}

const styles = StyleSheet.create({
  base: { borderRadius: radius.md, borderWidth: EDGE.side, borderBottomWidth: EDGE.bottom },
  pressed: { borderBottomWidth: EDGE.pressed, marginTop: EDGE.bottom - EDGE.pressed },
  sheetGap: { height: EDGE.bottom + space.md + 1, borderTopWidth: EDGE.bottom, borderBottomWidth: 1 },
});
