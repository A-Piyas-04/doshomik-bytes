import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, useWindowDimensions } from 'react-native';
import { Easing, runOnJS, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

const EASE = Easing.out(Easing.cubic);
const DURATION = 300;
const web = Platform.OS === 'web';

/**
 * A pushed screen's slide on web, where the native stack has no transitions at all: the screen
 * comes in from the right over the one below and, through `back`, slides out to the right before
 * the router pops it. The route must be presented as `containedTransparentModal` on web (TabStack)
 * so the screen below stays drawn underneath. On iOS and Android this does nothing: the native
 * `slide_from_right` already animates both ways, and `back` is a plain router.back().
 */
export function useWebSlide() {
  const { width } = useWindowDimensions();
  const reduced = useReducedMotion();
  const animate = web && !reduced;
  const [startWidth] = useState(width);
  const x = useSharedValue(animate ? startWidth : 0);

  useEffect(() => {
    if (animate) x.set(withTiming(0, { duration: DURATION, easing: EASE }));
  }, [animate, x]);

  const style = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));

  const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const back = () => {
    if (!animate) {
      leave();
      return;
    }
    x.set(
      withTiming(width, { duration: DURATION - 40, easing: Easing.in(Easing.cubic) }, (done) => {
        if (done) runOnJS(leave)();
      }),
    );
  };

  return { style: animate ? style : null, back };
}
