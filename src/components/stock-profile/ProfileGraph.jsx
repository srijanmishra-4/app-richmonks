import { memo, useCallback, useMemo, useRef, useState } from 'react';
import { View, Text, Pressable, Platform, StyleSheet } from 'react-native';
import Svg, { Line, Rect } from 'react-native-svg';
import { useFocusEffect } from 'expo-router';

import LineGraph from '@/components/LineGraph';
import CandlestickGraph, { CandleOhlcvRow } from '@/components/CandlestickGraph';
import { LineGraphIcon } from '@/components/icons/StockProfileIcons';
import WatchlistButton from '@/components/stock-profile/WatchlistButton';
import { useBreakpoint } from '@/hooks/useBreakpoint';
import { useSocketEvent } from '@/hooks/useSocket';
import { socketRequest } from '@/utils/socket';
import { useFluidStyles } from '@/utils/responsive';

const ACTIVE = '#0071A9';
const GREEN = '#22C55E';
const RED = '#EF4444';
// Share of the window height, so the plot scales on web, Android, and iOS.
// The wide column is the main pane, so it takes a slightly larger share.
// A floor keeps a short window from collapsing the plot.
const SCROLL_CHART_RATIO = 0.4;
const WIDE_CHART_RATIO = 0.45;
const CHART_MIN_HEIGHT = 200;

const LINE_PERIODS = [
  { key: '1D', label: '1 Day' },
  { key: '5D', label: '5 Day' },
  { key: '30D', label: '30 Day' },
];

const CANDLE_PERIODS = [
  { key: '1D', label: '1D', series: 'candleGraph1Day' },
  { key: '5D', label: '5D', series: 'candleGraph5Days' },
  { key: '10D', label: '10D', series: 'candleGraph10Days' },
  { key: '20D', label: '20D', series: 'candleGraph20Days' },
  { key: '30D', label: '30D', series: 'candleGraph30Days' },
  { key: '60D', label: '60D', series: 'candleGraph60Days' },
];

const OPTION_CANDLE_PERIODS = [
  { key: '1D', label: '1D', series: 'candleGraph1Day' },
  { key: '5D', label: '5D', series: 'candleGraph5Days' },
  { key: '30D', label: '30D', series: 'candleGraph30Days' },
];

function dayLabel(key) {
  return `${String(key).replace(/D$/, '')} Day`;
}

function graphPoints(series) {
  if (!Array.isArray(series)) return [];
  return series.map((pt) => ({
    price: pt?.price,
    price_change: pt?.price_change,
    price_change_value: pt?.price_change_value,
    cdate: pt?.cdate,
    time: pt?.time,
  }));
}

function CandlestickMark() {
  return (
    <Svg width={18} height={18} viewBox="0 0 18 18">
      <Line x1="5.5" y1="1.5" x2="5.5" y2="16.5" stroke={GREEN} strokeWidth="1.2" strokeLinecap="round" />
      <Rect x="3.4" y="4.5" width="4.2" height="8" rx="0.8" fill={GREEN} />
      <Line x1="12.5" y1="3" x2="12.5" y2="16.5" stroke={RED} strokeWidth="1.2" strokeLinecap="round" />
      <Rect x="10.4" y="7" width="4.2" height="6" rx="0.8" fill={RED} />
    </Svg>
  );
}

function readCandleResponse(res) {
  const data = res?.result ?? res;
  if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
  return data;
}

function ProfileGraph({ data, period, onPeriodChange, periods, fill, symbol, optionType, strikePr, expiryState, keyStats, header, watchlistAdded, watchlistDisabled, onWatchlist }) {
  const styles = useFluidStyles(createStyles);
  const { isLaptop, height: viewportHeight } = useBreakpoint();
  const chartHeight = Math.max(CHART_MIN_HEIGHT, Math.round(viewportHeight * (fill ? WIDE_CHART_RATIO : SCROLL_CHART_RATIO)));
  const [localPeriod, setLocalPeriod] = useState('1D');
  const [chartWidth, setChartWidth] = useState(0);
  const [graphMode, setGraphMode] = useState('line'); // 'line' | 'candle'
  const [hoverCandle, setHoverCandle] = useState(null);
  const [candleData, setCandleData] = useState(null);
  const candleFocused = useRef(false);
  const candleKey = useRef('');

  const docked = Boolean(fill && header);
  const isOption = optionType === 'CE' || optionType === 'PE';
  const periodLabel = (key) => (isLaptop ? dayLabel(key) : key);
  const candlePeriods = (isOption ? OPTION_CANDLE_PERIODS : CANDLE_PERIODS).map((item) => ({
    ...item,
    label: periodLabel(item.key),
  }));
  const lineSource = periods?.length ? periods : LINE_PERIODS;
  const lineItems = lineSource.map((item) => ({ ...item, label: periodLabel(item.key) }));
  const items = graphMode === 'candle' ? candlePeriods : lineItems;
  const compact = items.length > 3;
  // One day for both charts, so switching between line and candlestick keeps
  // the period that was already selected instead of reopening on day 1.
  const selected = period || localPeriod;
  const points = useMemo(() => graphPoints(data), [data]);

  // Candlestick socket. Both profiles stay mounted while the other is open and share
  // REC_CANDLESTICK_GRAPH_V2, so only the visible one may apply a response, and it
  // re-requests its own contract (symbol, call/put, strike, expiry) on focus.
  const shouldFetchCandle = graphMode === 'candle' && !!symbol;
  useFocusEffect(useCallback(() => {
    candleFocused.current = true;
    if (shouldFetchCandle) {
      const key = `${symbol}|${optionType}|${strikePr}|${expiryState}`;
      if (candleKey.current !== key) {
        candleKey.current = key;
        setCandleData(null);
      }
      const payload = { symbol, option_type: optionType || 'XX', strike_pr: strikePr ?? 0, expiry_state: expiryState || 'near' };
      socketRequest('GET_CANDLESTICK_GRAPH_V2', payload).then((res) => {
        if (!candleFocused.current) return;
        const parsed = res && typeof res === 'object' && !Array.isArray(res) ? res : null;
        if (parsed) setCandleData(parsed);
      }).catch(() => {});
    }
    return () => { candleFocused.current = false; };
  }, [shouldFetchCandle, symbol, optionType, strikePr, expiryState]));

  useSocketEvent('REC_CANDLESTICK_GRAPH_V2', (res) => {
    if (!candleFocused.current || graphMode !== 'candle') return;
    const parsed = readCandleResponse(res);
    if (parsed) setCandleData(parsed);
  }, graphMode === 'candle');

  const candleMeta = candlePeriods.find((item) => item.key === selected) ?? candlePeriods[0];
  const candleSeries = useMemo(() => {
    const arr = candleData?.[candleMeta.series];
    return Array.isArray(arr) ? arr : [];
  }, [candleData, candleMeta.series]);

  const onChartBoxLayout = (event) => {
    const next = event.nativeEvent.layout.width;
    if (next > 0) setChartWidth((prev) => (Math.abs(prev - next) < 0.5 ? prev : next));
  };

  const choose = (key) => {
    if (onPeriodChange) onPeriodChange(key);
    else setLocalPeriod(key);
  };

  const toggleMode = useCallback(() => {
    setHoverCandle(null);
    setGraphMode((prev) => (prev === 'line' ? 'candle' : 'line'));
  }, []);

  const onCandleSelect = useCallback((raw) => setHoverCandle(raw ?? null), []);

  const isCandle = graphMode === 'candle';

  // Both charts share one box so switching modes never moves or resizes the plot.
  // On web the plot's own onLayout stays at 0 inside the wide flex column, so it
  // also needs the box's measured pixel width.
  const renderGraph = () => {
    if (fill) {
      const sized = Platform.OS === 'web' && chartWidth > 0 ? { width: chartWidth } : null;
      return (
        <View style={[styles.chartBox, { height: chartHeight }]} onLayout={onChartBoxLayout}>
          {isCandle
            ? <CandlestickGraph flex data={candleSeries} height={chartHeight} style={sized} onCandleSelect={onCandleSelect} />
            : <LineGraph flex largeTooltip data={points} height={chartHeight} style={sized} />}
        </View>
      );
    }
    return isCandle
      ? <CandlestickGraph data={candleSeries} height={chartHeight} onCandleSelect={onCandleSelect} />
      : <LineGraph largeTooltip data={points} height={chartHeight} />;
  };

  // With a header, the OHLCV row only takes its place while a candle is selected.
  // Without one (option profile), the same slot stays reserved in both modes so
  // the plot and controls never move. Values stay hidden until a candle is picked.
  const renderHeader = () => {
    if (!header) {
      const showOhlcv = isCandle && hoverCandle;
      return (
        <View
          pointerEvents="none"
          accessibilityElementsHidden={!showOhlcv}
          importantForAccessibility={showOhlcv ? 'auto' : 'no-hide-descendants'}
          style={[styles.ohlcvStandalone, fill ? styles.ohlcvFlush : null, showOhlcv ? null : styles.headerHidden]}
        >
          <CandleOhlcvRow candle={hoverCandle} keyStats={keyStats} />
        </View>
      );
    }
    const showOhlcv = isCandle && hoverCandle;
    return (
      <View>
        <View style={showOhlcv ? styles.headerHidden : null}>{header}</View>
        {showOhlcv ? (
          <View pointerEvents="none" style={[styles.ohlcvOverlay, fill ? styles.ohlcvFlush : null]}>
            <CandleOhlcvRow candle={hoverCandle} />
          </View>
        ) : null}
      </View>
    );
  };

  return (
    <View style={[fill ? styles.wideWrap : null, docked ? styles.dockedWrap : null]}>
      {renderHeader()}
      <View style={[styles.graph, fill && !docked ? styles.graphWide : null, docked ? styles.graphDocked : null]}>
        {renderGraph()}
      </View>
      <View style={[styles.controls, fill && !docked ? styles.controlsWide : null, docked ? styles.controlsDocked : null]}>
        <View style={[styles.pills, compact ? styles.pillsCompact : null]}>
          {items.map((item) => {
            const active = item.key === selected;
            return (
              <Pressable
                key={item.key}
                onPress={() => choose(item.key)}
                style={[fill ? styles.pillWide : styles.pill, compact ? styles.pillCompact : null, fill && compact ? styles.pillCompactWide : null, docked ? styles.pillDocked : null, active ? styles.pillActive : styles.pillIdle, Platform.OS === 'web' ? { cursor: 'pointer' } : null]}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                accessibilityLabel={item.label}
              >
                <Text style={[styles.pillText, fill ? styles.pillTextWide : null, compact ? styles.pillTextCompact : null, docked ? styles.pillTextDocked : null, active ? styles.pillTextActive : styles.pillTextIdle]} numberOfLines={1} maxFontSizeMultiplier={1.1}>
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
        {fill ? (
          <View style={styles.chartActions}>
            <WatchlistButton added={watchlistAdded} disabled={watchlistDisabled} onPress={onWatchlist} iconSize={16} label="Watchlist" labelStyle={docked ? styles.watchlistTextDocked : styles.watchlistText} style={docked ? styles.watchlistDocked : styles.watchlist} />
            <Pressable onPress={toggleMode} accessibilityRole="button" accessibilityLabel={graphMode === 'line' ? 'Show candlestick chart' : 'Show line chart'} style={[styles.candle, docked ? styles.candleDocked : styles.candleWide, Platform.OS === 'web' ? { cursor: 'pointer' } : null]}>
              {graphMode === 'line' ? <CandlestickMark /> : <LineGraphIcon size={18} />}
            </Pressable>
          </View>
        ) : (
          <Pressable onPress={toggleMode} accessibilityRole="button" accessibilityLabel={graphMode === 'line' ? 'Show candlestick chart' : 'Show line chart'} style={[styles.candle, Platform.OS === 'web' ? { cursor: 'pointer' } : null]}>
            {graphMode === 'line' ? <CandlestickMark /> : <LineGraphIcon size={18} />}
          </Pressable>
        )}
      </View>
    </View>
  );
}

export default memo(ProfileGraph);

const createStyles = (f) => ({
  fill: { flex: 1, minHeight: 0 },
  graph: { marginTop: f(8, 12), paddingHorizontal: f(16, 24) },
  graphFill: { flex: 1, minHeight: 0 },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: f(12, 16),
    marginTop: f(20, 24),
    paddingHorizontal: f(16, 24),
  },
  pills: { flexDirection: 'row', alignItems: 'center', gap: f(8, 10), flexShrink: 1 },
  pillsCompact: { flex: 1, gap: f(4, 6) },
  pill: {
    height: f(30, 34),
    minWidth: f(48, 56),
    paddingHorizontal: f(12, 14),
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillActive: { backgroundColor: '#EEF6FB', borderColor: '#EEF6FB' },
  pillIdle: { backgroundColor: '#FFFFFF', borderColor: '#E2E8F0' },
  pillCompact: { flex: 1, minWidth: 0, height: f(28, 32), paddingHorizontal: f(2, 4) },
  pillText: { fontSize: f(12.5, 14), lineHeight: f(16, 18) },
  pillTextCompact: { fontSize: f(11.5, 13), lineHeight: f(15, 16) },
  pillTextActive: { fontFamily: 'Inter_500Medium', color: ACTIVE },
  pillTextIdle: { fontFamily: 'Inter_400Regular', color: '#64748B' },
  candle: {
    width: f(30, 34),
    height: f(30, 34),
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  wideWrap: { width: '100%', flexGrow: 1, flexShrink: 1, minHeight: 0 },
  dockedWrap: { flex: 1, minHeight: 0 },
  graphWide: { marginTop: 8, paddingHorizontal: 0 },
  graphDocked: { marginTop: f(16, 28), paddingHorizontal: 0 },
  chartBox: { maxWidth: 1100, width: '100%', alignSelf: 'center' },
  headerHidden: { opacity: 0 },
  ohlcvOverlay: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, justifyContent: 'center', paddingHorizontal: f(16, 24), backgroundColor: '#FFFFFF' },
  ohlcvStandalone: { marginTop: f(12, 16), minHeight: f(26, 32), paddingHorizontal: f(16, 24) },
  ohlcvFlush: { paddingHorizontal: 0 },
  controlsWide: { marginTop: 36, paddingHorizontal: 0 },
  controlsDocked: { marginTop: f(14, 24), paddingHorizontal: 0, flexShrink: 0 },
  pillDocked: { height: f(32, 38), paddingHorizontal: f(6, 10), paddingVertical: 0 },
  pillTextDocked: { fontSize: f(12, 14), lineHeight: f(16, 18) },
  watchlistDocked: { height: f(34, 40), marginRight: f(8, 10), paddingVertical: f(7, 9), paddingHorizontal: f(12, 16), borderRadius: 8, borderWidth: StyleSheet.hairlineWidth, borderColor: '#E2E8F0', backgroundColor: '#FFFFFF', flexDirection: 'row', alignItems: 'center', gap: 6 },
  watchlistTextDocked: { fontSize: f(12.5, 14), lineHeight: f(16, 18), fontFamily: 'Inter_500Medium', color: '#0F172A' },
  candleDocked: { width: f(34, 40), height: f(34, 40) },
  chartActions: { flexDirection: 'row', alignItems: 'center', flexShrink: 0 },
  watchlist: { height: 36, marginRight: 8, paddingVertical: 8, paddingHorizontal: 14, borderRadius: 8, borderWidth: StyleSheet.hairlineWidth, borderColor: '#E2E8F0', backgroundColor: '#FFFFFF', flexDirection: 'row', alignItems: 'center', gap: 6 },
  watchlistText: { fontSize: 13, lineHeight: 18, fontFamily: 'Inter_500Medium', color: '#0F172A' },
  pillWide: { paddingVertical: 8, paddingHorizontal: 14, borderRadius: 8, borderWidth: StyleSheet.hairlineWidth, alignItems: 'center', justifyContent: 'center' },
  pillCompactWide: { paddingVertical: 6, paddingHorizontal: 6 },
  pillTextWide: { fontSize: 13, lineHeight: 18 },
  candleWide: { width: 36, height: 36 },
});
