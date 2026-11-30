import { useEffect } from 'react';
import { Platform, View, Image, useWindowDimensions } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import Animated, { Easing, cancelAnimation, interpolate, interpolateColor, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

import { BREAKPOINTS } from '@/constants/breakpoints';

const bgWeb = require('@/assets/splash-bg-web.png');
const bgMobile = require('@/assets/splash-bg-mobile.png');
const logoMark = require('@/assets/logo.png');

// Wordmark is 500×189. Widescreen web uses the landscape art; phones, narrow
// browser windows, and the iOS/Android apps use the portrait art.
const LOGO_RATIO = 189 / 500;
const MOBILE_ART = { width: 941, height: 1672 };
const BG = '#D1EEFC';

// Scale the portrait art so both sides stay inside the screen.
function fitInside(boxWidth, boxHeight, artWidth, artHeight) {
  const scale = Math.min(boxWidth / artWidth, boxHeight / artHeight);
  return { width: artWidth * scale, height: artHeight * scale };
}

const DOT_ACTIVE = '#1A8CF0';
const DOT_IDLE = '#B8DDF8';
const DOT_COUNT = 3;
const STEP_MS = 520;

function Dot({ index, progress, size }) {
  const style = useAnimatedStyle(() => {
    // Phase 0 = this dot's turn; the next dot fades in while this one fades out.
    const phase = (progress.value - index + DOT_COUNT) % DOT_COUNT;
    const t = interpolate(phase, [0, 0.5, 1, 2.5, 3], [1, 1, 0, 0, 1]);
    const active = t * t * (3 - 2 * t);
    return { backgroundColor: interpolateColor(active, [0, 1], [DOT_IDLE, DOT_ACTIVE]), opacity: 0.8 + active * 0.2, transform: [{ scale: 1 + active * 0.22 }] };
  });
  return <Animated.View style={[{ width: size, height: size, borderRadius: size / 2 }, style]} />;
}

export default function SplashScreen({ onReady }) {
  const { width, height } = useWindowDimensions();
  const progress = useSharedValue(0);
  const wideWeb = Platform.OS === 'web' && width >= BREAKPOINTS.lg;

  useEffect(() => {
    progress.value = withRepeat(withTiming(DOT_COUNT, { duration: STEP_MS * DOT_COUNT, easing: Easing.linear }), -1, false);
    return () => cancelAnimation(progress);
  }, [progress]);

  const logoWidth = wideWeb ? Math.min(width * 0.32, 520) : Math.min(width * 0.78, 340);
  const dot = Math.max(8, Math.min(width, height) * 0.018);
  const mobileArt = fitInside(width, height, MOBILE_ART.width, MOBILE_ART.height);

  return (
    <View style={{ flex: 1, width, height, backgroundColor: BG, overflow: 'hidden' }}>
      <StatusBar style="dark" />
      {wideWeb ? (
        <Image source={bgWeb} resizeMode="cover" onLoadEnd={onReady} style={{ position: 'absolute', top: 0, left: 0, width, height }} />
      ) : (
        <View style={{ position: 'absolute', top: 0, left: 0, width, height, alignItems: 'center', justifyContent: 'center' }}>
          <Image source={bgMobile} resizeMode="contain" onLoadEnd={onReady} style={mobileArt} />
        </View>
      )}
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <Image source={logoMark} resizeMode="contain" accessibilityLabel="RichMonks" style={{ width: logoWidth, height: logoWidth * LOGO_RATIO }} />
        <View style={{ flexDirection: 'row', alignItems: 'center', columnGap: dot * 0.9, marginTop: logoWidth * 0.12 }} accessibilityRole="progressbar" accessibilityLabel="Loading">
          {Array.from({ length: DOT_COUNT }, (_, i) => <Dot key={i} index={i} progress={progress} size={dot} />)}
        </View>
      </View>
    </View>
  );
}
