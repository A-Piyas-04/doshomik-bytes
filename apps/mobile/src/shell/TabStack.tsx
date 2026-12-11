import { Stack } from 'expo-router/stack';
import { useColors } from '@/theme/theme';

/**
 * The stack inside every tab. Screens draw their own headers (ScreenHeader) for full control.
 * Screens slide in from the right, except comments, which rise from the bottom like a sheet over
 * the post or reel they belong to (they stay a pushed screen so the composer sits above the
 * keyboard reliably on Android), and a paper's View all, which rises over the paper and closes
 * with a ✕.
 */
export function TabStack() {
  const colors = useColors();
  return (
    <Stack
      screenOptions={({ route }) => ({
        headerShown: false,
        contentStyle: { backgroundColor: colors.bg },
        animation: route.name.includes('comments/') || route.name.endsWith('paper/[id]/summary') ? 'slide_from_bottom' : 'slide_from_right',
      })}
    />
  );
}
