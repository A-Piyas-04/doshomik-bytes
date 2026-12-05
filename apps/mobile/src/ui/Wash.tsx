import { useId } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useTheme } from '@/theme/theme';

/**
 * A soft wash of one colour that fades out downwards, laid behind a sheet's content: the learn
 * area's colour across the top of a course or concept sheet, or across a chapter's head. It gives a
 * block its own shade so blocks tell apart at a glance (owner, 5 Dec 2026: "a little colour or
 * gradient difference"). One hue only, fading to nothing: never a two-colour, mesh or aurora
 * gradient. Put it first inside a view with `overflow: 'hidden'` so it follows the radius.
 */
export function Wash({ color, until = 0.85, style }: { color: string; until?: number; style?: StyleProp<ViewStyle> }) {
  const { scheme } = useTheme();
  // SVG ids can't hold React's colons on the web.
  const id = `wash${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const strength = scheme === 'dark' ? 0.2 : 0.13;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, style]}>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={color} stopOpacity={strength} />
            <Stop offset={String(until)} stopColor={color} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}
