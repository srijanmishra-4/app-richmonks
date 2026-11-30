import { useEffect } from 'react';
import {
  Easing,
  cancelAnimation,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

export const CHART_REVEAL_MS = 760;
const PULSE_MS = 2000;
const revealEasing = Easing.bezier(0.22, 1, 0.36, 1);

// `revealKey` should only change when the series itself changes (new period or
// symbol), so live ticks that patch the tail don't replay the entrance.
export function useChartReveal(revealKey, ready, { pulse: withPulse = false } = {}) {
  const reduceMotion = useReducedMotion();
  const progress = useSharedValue(reduceMotion ? 1 : 0);
  const pulse = useSharedValue(0);

  useEffect(() => {
    if (!ready) return undefined;
    if (reduceMotion) {
      progress.value = 1;
      return undefined;
    }
    progress.value = 0;
    progress.value = withTiming(1, { duration: CHART_REVEAL_MS, easing: revealEasing });
    return () => cancelAnimation(progress);
  }, [revealKey, ready, reduceMotion, progress]);

  useEffect(() => {
    if (!ready || !withPulse || reduceMotion) {
      pulse.value = 0;
      return undefined;
    }
    pulse.value = 0;
    pulse.value = withDelay(
      CHART_REVEAL_MS,
      withRepeat(withTiming(1, { duration: PULSE_MS, easing: Easing.out(Easing.quad) }), -1, false),
    );
    return () => cancelAnimation(pulse);
  }, [revealKey, ready, withPulse, reduceMotion, pulse]);

  return { progress, pulse };
}
