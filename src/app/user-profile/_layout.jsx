import { useEffect } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { Stack, router } from 'expo-router';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { useBreakpoint } from '@/hooks/useBreakpoint';

export const unstable_settings = {
  anchor: 'index',
};

const PANEL_WIDTH = 360;

function closeProfile() {
  router.dismissTo('/home');
}

function ProfileSideNav({ children }) {
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withTiming(1, { duration: 220, easing: Easing.out(Easing.cubic) });
  }, [progress]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') closeProfile();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const backdropStyle = useAnimatedStyle(() => ({ opacity: progress.value }));
  const panelStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: (1 - progress.value) * PANEL_WIDTH }],
  }));

  return (
    <View accessibilityViewIsModal style={styles.overlay}>
      <Animated.View style={[styles.backdrop, backdropStyle]}>
        <Pressable
          onPress={closeProfile}
          accessibilityRole="button"
          accessibilityLabel="Close profile"
          style={styles.backdropPress}
        />
      </Animated.View>
      <Animated.View accessibilityLabel="Profile" style={[styles.panel, panelStyle]}>
        <View style={styles.panelBody}>{children}</View>
      </Animated.View>
    </View>
  );
}

export default function ProfileLayout() {
  const { isDesktop } = useBreakpoint();
  const sideNav = Platform.OS === 'web' && isDesktop;
  const stack = (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#FFFFFF' } }} />
  );

  if (!sideNav) return stack;
  return <ProfileSideNav>{stack}</ProfileSideNav>;
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(15, 23, 42, 0.28)',
    zIndex: 1,
  },
  backdropPress: {
    flex: 1,
    ...(Platform.OS === 'web' ? { cursor: 'pointer' } : null),
  },
  panel: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    width: PANEL_WIDTH,
    maxWidth: '100%',
    backgroundColor: '#FFFFFF',
    borderLeftWidth: 1,
    borderLeftColor: '#E2E8F0',
    zIndex: 2,
    overflow: 'hidden',
    shadowColor: '#0F172A',
    shadowOffset: { width: -8, height: 0 },
    shadowOpacity: 0.12,
    shadowRadius: 24,
    elevation: 12,
  },
  panelBody: {
    flex: 1,
  },
});
