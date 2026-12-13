import { Stack } from 'expo-router/stack';
import { Platform } from 'react-native';
import { useColors } from '@/theme/theme';

/**
 * The stack inside every tab. Screens draw their own headers (ScreenHeader) for full control.
 * Screens slide in from the right, except comments, which rise from the bottom like a sheet over
 * the post or reel they belong to (they stay a pushed screen so the composer sits above the
 * keyboard reliably on Android), and a paper's View all, which rises over the paper and closes
 * with a ✕. On web, where the stack has no transitions, "Before you read" slides itself (see below).
 */
export function TabStack() {
  const colors = useColors();
  return (
    <Stack
      screenOptions={({ route }) => ({
        headerShown: false,
        contentStyle: { backgroundColor: colors.bg },
        animation: route.name.includes('comments/') || route.name.endsWith('paper/[id]/summary') ? 'slide_from_bottom' : 'slide_from_right',
        // The web stack has no transitions. "Before you read" slides itself (ui/useWebSlide), so on
        // web it is presented transparently: the paper stays drawn underneath while it slides.
        ...(Platform.OS === 'web' && route.name.endsWith('paper/[id]/learn-first') ? { presentation: 'containedTransparentModal' as const, contentStyle: { backgroundColor: 'transparent' } } : null),
      })}
    />
  );
}
