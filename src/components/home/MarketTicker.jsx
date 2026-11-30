import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { View, Text, Pressable, Platform, StyleSheet, ScrollView, AccessibilityInfo } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import SymbolLogo from '@/components/SymbolLogo';
import { useSocketEvent } from '@/hooks/useSocket';
import { useRegisterRefresh } from '@/context/RefreshContext';
import { socketRequest } from '@/utils/socket';
import { openFutureProfile } from '@/utils/stockProfile';

// Thin tape under the home header. Alert cards crawl left in a seamless loop.
// success is green; every other type is red.

const GREEN = '#16A34A';
const RED = '#DC2626';
const PX_PER_SEC = 46;
const LOGO = 16;

const webPointer = Platform.OS === 'web' ? { cursor: 'pointer' } : null;

function groupIndian(intPart) {
  if (intPart.length <= 3) return intPart;
  const head = intPart.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return `${head},${intPart.slice(-3)}`;
}

function formatAlertPrice(value) {
  if (value == null || value === '') return '—';
  const raw = String(value).trim().replace(/₹/g, '').replace(/,/g, '').replace(/\s/g, '');
  if (!raw) return '—';
  const negative = raw.startsWith('-');
  const unsigned = negative || raw.startsWith('+') ? raw.slice(1) : raw;
  if (!/^\d+(\.\d+)?$/.test(unsigned)) return String(value);
  const [intPart, dec] = unsigned.split('.');
  const body = dec != null ? `${groupIndian(intPart)}.${dec}` : groupIndian(intPart);
  return `${negative ? '-' : ''}₹${body}`;
}

function normalizeAlerts(result) {
  const list = Array.isArray(result)
    ? result
    : Array.isArray(result?.alerts)
      ? result.alerts
      : Array.isArray(result?.data)
        ? result.data
        : [];

  return list.flatMap((item) => {
    if (!item || typeof item !== 'object') return [];
    const symbol = String(item.symbol ?? '').trim();
    if (!symbol) return [];
    return [{
      symbol,
      type: String(item.type ?? '').toLowerCase() === 'success' ? 'success' : 'danger',
      category: String(item.category ?? '').trim(),
      price: item.price,
      timestamp: String(item.timestamp ?? '').trim(),
    }];
  });
}

function sameAlerts(left, right) {
  if (left === right) return true;
  if (left.length !== right.length) return false;
  return left.every((item, index) => {
    const other = right[index];
    return item.symbol === other.symbol
      && item.type === other.type
      && item.category === other.category
      && String(item.price) === String(other.price)
      && item.timestamp === other.timestamp;
  });
}

function alertLabel(item) {
  return [item.symbol, formatAlertPrice(item.price), item.category].filter(Boolean).join(', ');
}

function AlertCard({ item }) {
  const color = item.type === 'success' ? GREEN : RED;

  return (
    <Pressable
      onPress={() => openFutureProfile({ symbol: item.symbol })}
      accessibilityRole="button"
      accessibilityLabel={alertLabel(item)}
      accessibilityHint="Opens the symbol"
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed, webPointer]}
    >
      <View style={styles.logoWrap}>
        <SymbolLogo symbol={item.symbol} size={LOGO} />
      </View>
      <Text style={styles.symbol} numberOfLines={1} maxFontSizeMultiplier={1.1}>{item.symbol}</Text>
      <Text style={[styles.price, { color }]} numberOfLines={1} maxFontSizeMultiplier={1.1}>{formatAlertPrice(item.price)}</Text>
      {item.category ? (
        <Text style={[styles.category, { color }]} numberOfLines={1} maxFontSizeMultiplier={1.1}>{item.category}</Text>
      ) : null}
    </Pressable>
  );
}

function CardRow({ items, copy, onLayout }) {
  return (
    <View style={styles.segment} onLayout={onLayout} accessibilityElementsHidden={copy > 0} importantForAccessibility={copy > 0 ? 'no-hide-descendants' : 'auto'}>
      {items.map((item, index) => (
        <AlertCard key={`${copy}-${item.symbol}-${item.category}-${index}`} item={item} />
      ))}
    </View>
  );
}

function Marquee({ items, reduceMotion }) {
  const translateX = useSharedValue(0);
  const [viewportWidth, setViewportWidth] = useState(0);
  const [repeat, setRepeat] = useState(1);
  const [measure, setMeasure] = useState({ width: 0, repeat: 1 });
  const [tracked, setTracked] = useState(items);

  if (tracked !== items) {
    setTracked(items);
    setRepeat(1);
    setMeasure({ width: 0, repeat: 1 });
  }

  if (
    measure.repeat === repeat
    && viewportWidth > 0
    && measure.width > 0
    && measure.width + 1 < viewportWidth
  ) {
    const needed = Math.min(8, Math.ceil(viewportWidth / (measure.width / repeat)));
    if (needed > repeat) setRepeat(needed);
  }

  const segmentItems = useMemo(() => {
    if (repeat <= 1) return items;
    const next = [];
    for (let copy = 0; copy < repeat; copy += 1) next.push(...items);
    return next;
  }, [items, repeat]);

  const segmentWidth = measure.repeat === repeat ? measure.width : 0;

  useEffect(() => {
    if (reduceMotion || segmentWidth <= 0) {
      cancelAnimation(translateX);
      translateX.value = 0;
      return undefined;
    }
    const duration = (segmentWidth / PX_PER_SEC) * 1000;
    translateX.value = 0;
    translateX.value = withRepeat(
      withTiming(-segmentWidth, { duration, easing: Easing.linear }),
      -1,
      false,
    );
    return () => cancelAnimation(translateX);
  }, [reduceMotion, segmentWidth, translateX]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  const onSegmentLayout = (event) => {
    const width = event.nativeEvent.layout.width;
    if (width <= 0) return;
    setMeasure((prev) => (
      prev.repeat === repeat && Math.abs(prev.width - width) < 0.5 ? prev : { width, repeat }
    ));
  };

  if (reduceMotion) {
    return (
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.viewport}
        contentContainerStyle={styles.segment}
      >
        {items.map((item, index) => (
          <AlertCard key={`${item.symbol}-${item.category}-${index}`} item={item} />
        ))}
      </ScrollView>
    );
  }

  return (
    <View
      style={styles.viewport}
      collapsable={false}
      onLayout={(event) => {
        const width = event.nativeEvent.layout.width;
        setViewportWidth((prev) => (Math.abs(prev - width) < 0.5 ? prev : width));
      }}
    >
      <Animated.View style={[styles.track, animatedStyle]}>
        <CardRow items={segmentItems} copy={0} onLayout={onSegmentLayout} />
        <CardRow items={segmentItems} copy={1} />
      </Animated.View>
    </View>
  );
}

function MarketTicker() {
  const [alerts, setAlerts] = useState([]);
  const [reduceMotion, setReduceMotion] = useState(false);

  const applyAlerts = useCallback((result) => {
    const next = normalizeAlerts(result);
    setAlerts((prev) => (sameAlerts(prev, next) ? prev : next));
  }, []);

  const fetchAlerts = useCallback(
    () => socketRequest('GET_ALERTS').then(applyAlerts),
    [applyAlerts],
  );

  useSocketEvent('REC_ALERTS', (result, error) => {
    if (!error) applyAlerts(result);
  });

  useEffect(() => {
    fetchAlerts().catch(() => {});
  }, [fetchAlerts]);

  useRegisterRefresh(fetchAlerts);

  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
      if (alive) setReduceMotion(Boolean(enabled));
    }).catch(() => {});
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', (enabled) => {
      setReduceMotion(Boolean(enabled));
    });
    return () => {
      alive = false;
      subscription.remove();
    };
  }, []);

  if (!alerts.length) return null;

  return (
    <View style={styles.container} accessibilityRole="summary" collapsable={false}>
      <Marquee items={alerts} reduceMotion={reduceMotion} />
    </View>
  );
}

export default memo(MarketTicker);

const styles = StyleSheet.create({
  container: {
    height: 36,
    backgroundColor: '#F8FAFC',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E2E8F0',
    overflow: 'hidden',
    zIndex: 2,
  },
  viewport: {
    flex: 1,
    overflow: 'hidden',
    justifyContent: 'center',
  },
  track: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  segment: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 26,
    marginRight: 40,
    gap: 10,
  },
  cardPressed: {
    opacity: 0.65,
  },
  logoWrap: {
    width: LOGO,
    height: LOGO,
    borderRadius: LOGO / 2,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#E2E8F0',
  },
  symbol: {
    fontSize: 12,
    lineHeight: 16,
    fontFamily: 'Inter_600SemiBold',
    color: '#0F172A',
    letterSpacing: 0.2,
  },
  price: {
    fontSize: 12,
    lineHeight: 16,
    fontFamily: 'Inter_500Medium',
    fontVariant: ['tabular-nums'],
  },
  category: {
    fontSize: 11,
    lineHeight: 14,
    fontFamily: 'Inter_600SemiBold',
  },
});
