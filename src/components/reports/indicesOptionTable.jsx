import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, Pressable, FlatList, StyleSheet, Animated, Platform } from 'react-native';
import { useFluidStyles, useFluid } from '@/utils/responsive';
import { openOptionProfile } from '@/utils/stockProfile';

const GREEN = '#16A34A';
const RED = '#DC2626';
const NEUTRAL = '#64748B';
const TEXT_DARK = '#0F172A';
const BORDER = '#E4E8EE';
const SPOT_UP = '#4ADE80';
const SPOT_DOWN = '#F87171';
const PRIMARY = '#0071A9';
const LIST_PAD_TOP = 2;

export const COL = { oi: 1.15, cmp: 1.0, strike: 0.95 };
const SKELETON_ITEMS = Array.from({ length: 12 }, (_, i) => ({ id: `skel-${i}` }));

function groupDigits(p) {
  if (p.length <= 3) return p;
  return `${p.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',')},${p.slice(-3)}`;
}
export function formatGrouped(val) {
  if (val == null || val === '' || val === '—') return '—';
  let str = String(val).trim().replace(/[₹,\s]/g, '');
  if (!str) return '—';
  const sign = str.startsWith('-') ? '-' : str.startsWith('+') ? '+' : '';
  if (sign) str = str.slice(1).trim();
  if (isNaN(parseFloat(str))) return String(val);
  const parts = str.split('.');
  return `${sign}${groupDigits(parts[0])}${parts.length > 1 ? `.${parts[1]}` : ''}`;
}
export function formatMoney(val) {
  if (val == null || val === '' || val === '—') return '—';
  const g = formatGrouped(val);
  return g === '—' ? '—' : `₹${g}`;
}
export function formatOiDelta(val) {
  if (val == null || val === '' || val === '—') return '—';
  const num = parseFloat(String(val).replace(/[₹,\s]/g, ''));
  if (!Number.isFinite(num)) return String(val);
  const s = num > 0 ? '+' : num < 0 ? '-' : '';
  const parts = String(Math.abs(num)).split('.');
  return `${s}${groupDigits(parts[0])}${parts.length > 1 ? `.${parts[1]}` : ''}`;
}
export function parseNumber(val) {
  if (val == null || val === '' || val === '—') return 0;
  const n = parseFloat(String(val).replace(/[₹,\s%]/g, ''));
  return Number.isFinite(n) ? n : 0;
}

function formatFutureChange(val) {
  if (val == null || val === '' || val === '—') return null;
  const raw = String(val).trim();
  const num = parseNumber(raw);
  if (!Number.isFinite(num)) return null;
  const negative = num < 0 || raw.startsWith('-') || (raw.startsWith('(') && raw.endsWith(')'));
  const magnitude = Math.abs(num);
  const digits = formatGrouped(magnitude);
  if (digits === '—') return null;
  const pct = '%';
  if (magnitude === 0 && !negative) return { text: `0${pct}`, color: '#E5E7EB' };
  return { text: `${negative ? '-' : '+'}${digits}${pct}`, color: negative ? SPOT_DOWN : SPOT_UP };
}

function useSkeletonPulse(active) {
  const opacity = useRef(new Animated.Value(0.45)).current;
  useEffect(() => {
    if (!active) return undefined;
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(opacity, { toValue: 1, duration: 650, useNativeDriver: Platform.OS !== 'web' }),
      Animated.timing(opacity, { toValue: 0.45, duration: 650, useNativeDriver: Platform.OS !== 'web' }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [active, opacity]);
  return opacity;
}

function remarkTone(value) {
  const key = String(value ?? '').trim().toLowerCase();
  if (key === 's' || key === 'strong') return 'strong';
  if (key === 'w' || key === 'weak') return 'weak';
  return null;
}

function IndicesOptionHeader() {
  const styles = useFluidStyles(createStyles);

  return (
    <View style={styles.header}>
      <View style={[styles.hCol, { flex: COL.oi }]}>
        <View style={styles.hSortRow}><Text style={styles.hLabel}>OI</Text><Text style={styles.hArrow}>↕</Text></View>
        <Text style={styles.hSubLabel}>Δ OI</Text>
      </View>
      <View style={[styles.hCol, { flex: COL.cmp }]}>
        <View style={styles.hSortRow}><Text style={styles.hLabel}>CMP/TP</Text><Text style={styles.hArrow}>↕</Text></View>
        <Text style={styles.hSubLabelSpacer}> </Text>
      </View>
      <View style={[styles.hCol, { flex: COL.strike }]}>
        <View style={styles.hSortRow}><Text style={styles.hLabel}>STRIKE</Text><Text style={styles.hArrow}>↕</Text></View>
        <Text style={styles.hSubLabelSpacer}> </Text>
      </View>
      <View style={[styles.hCol, { flex: COL.cmp }]}>
        <View style={styles.hSortRow}><Text style={styles.hLabel}>CMP/TP</Text><Text style={styles.hArrow}>↕</Text></View>
        <Text style={styles.hSubLabelSpacer}> </Text>
      </View>
      <View style={[styles.hCol, { flex: COL.oi }]}>
        <View style={styles.hSortRow}><Text style={styles.hLabel}>OI</Text><Text style={styles.hArrow}>↕</Text></View>
        <Text style={styles.hSubLabel}>Δ OI</Text>
      </View>
    </View>
  );
}

const IndicesOptionRow = memo(function IndicesOptionRow({ data, filter, gapAbove = 0, gapBelow = 0, symbol, expiry }) {
  const styles = useFluidStyles(createStyles);
  if (!data) return null;
  const callFaded = filter === 'Strong Put' || filter === 'Weak Put';
  const putFaded = filter === 'Strong Call' || filter === 'Weak Call';
  const callTone = remarkTone(data.call_remark);
  const putTone = remarkTone(data.put_remark);
  const callTpBar = callTone === 'strong' ? GREEN : RED;
  const putTpBar = putTone === 'strong' ? GREEN : RED;

  const callPriceChg = parseNumber(data.call_price_change);
  const callPriceColor = callPriceChg > 0 ? GREEN : callPriceChg < 0 ? RED : TEXT_DARK;
  const callOiChg = parseNumber(data.call_change_in_oi);
  const callOiColor = callOiChg > 0 ? GREEN : callOiChg < 0 ? RED : NEUTRAL;

  const putPriceChg = parseNumber(data.put_price_change);
  const putPriceColor = putPriceChg > 0 ? GREEN : putPriceChg < 0 ? RED : TEXT_DARK;
  const putOiChg = parseNumber(data.put_change_in_oi);
  const putOiColor = putOiChg > 0 ? GREEN : putOiChg < 0 ? RED : NEUTRAL;
  const strikeLabel = formatGrouped(data.strike);
  const openSide = (optionType) => openOptionProfile({ symbol, strike: data.strike, optionType, expiry });

  return (
    <View style={[styles.row, gapAbove > 0 ? { marginTop: gapAbove } : null, gapBelow > 0 ? { marginBottom: gapBelow } : null]}>
      <View style={[styles.cellCenter, { flex: COL.oi }]}>
        <Text style={styles.oiText} numberOfLines={1}>{formatGrouped(data.call_oi)}</Text>
        <Text style={[styles.subText, { color: callOiColor }]} numberOfLines={1}>{formatOiDelta(data.call_change_in_oi)}</Text>
      </View>

      <View style={[styles.cellCenter, { flex: COL.cmp }]}>
        <Text style={[styles.cmpText, { color: callPriceColor }]} numberOfLines={1}>{formatMoney(data.call_price)}</Text>
        <Text style={styles.subText} numberOfLines={1}>{formatMoney(data.call_tp)}</Text>
      </View>

      <View style={[styles.cellCenter, { flex: COL.strike }]}>
        <Text style={styles.strikeText} numberOfLines={1}>{formatGrouped(data.strike)}</Text>
        <View style={styles.strikeMarkRow}>
          <View style={[styles.strikeMark, { backgroundColor: callTpBar }, callFaded ? styles.strikeMarkFaded : null]} />
          <View style={[styles.strikeMark, { backgroundColor: putTpBar }, putFaded ? styles.strikeMarkFaded : null]} />
        </View>
      </View>

      <View style={[styles.cellCenter, { flex: COL.cmp }]}>
        <Text style={[styles.cmpText, { color: putPriceColor }]} numberOfLines={1}>{formatMoney(data.put_price)}</Text>
        <Text style={styles.subText} numberOfLines={1}>{formatMoney(data.put_tp)}</Text>
      </View>

      <View style={[styles.cellCenter, { flex: COL.oi }]}>
        <Text style={styles.oiText} numberOfLines={1}>{formatGrouped(data.put_oi)}</Text>
        <Text style={[styles.subText, { color: putOiColor }]} numberOfLines={1}>{formatOiDelta(data.put_change_in_oi)}</Text>
      </View>

      <View style={styles.hitLayer}>
        <Pressable
          onPress={() => openSide('CE')}
          accessibilityRole="button"
          accessibilityLabel={`Open ${symbol} ${strikeLabel} call option profile`}
          style={({ pressed }) => [styles.hitSide, Platform.OS === 'web' ? styles.pointer : null, pressed ? styles.hitPressed : null]}
        />
        <Pressable
          onPress={() => openSide('PE')}
          accessibilityRole="button"
          accessibilityLabel={`Open ${symbol} ${strikeLabel} put option profile`}
          style={({ pressed }) => [styles.hitSide, Platform.OS === 'web' ? styles.pointer : null, pressed ? styles.hitPressed : null]}
        />
      </View>
    </View>
  );
});

function SkeletonRow({ pulse }) {
  const styles = useFluidStyles(createStyles);
  return (
    <View style={styles.row}>
      <View style={[styles.cellCenter, { flex: COL.oi }]}><Animated.View style={[styles.skelBar, { width: 52, opacity: pulse }]} /><Animated.View style={[styles.skelBar, { width: 38, height: 8, marginTop: 4, opacity: pulse }]} /></View>
      <View style={[styles.cellCenter, { flex: COL.cmp }]}><Animated.View style={[styles.skelBar, { width: 44, opacity: pulse }]} /><Animated.View style={[styles.skelBar, { width: 32, height: 8, marginTop: 4, opacity: pulse }]} /></View>
      <View style={[styles.cellCenter, { flex: COL.strike }]}>
        <Animated.View style={[styles.skelBar, { width: 48, opacity: pulse }]} />
        <View style={styles.strikeMarkRow}>
          <Animated.View style={[styles.strikeMark, styles.skelMark, { opacity: pulse }]} />
          <Animated.View style={[styles.strikeMark, styles.skelMark, { opacity: pulse }]} />
        </View>
      </View>
      <View style={[styles.cellCenter, { flex: COL.cmp }]}><Animated.View style={[styles.skelBar, { width: 44, opacity: pulse }]} /><Animated.View style={[styles.skelBar, { width: 32, height: 8, marginTop: 4, opacity: pulse }]} /></View>
      <View style={[styles.cellCenter, { flex: COL.oi }]}><Animated.View style={[styles.skelBar, { width: 52, opacity: pulse }]} /><Animated.View style={[styles.skelBar, { width: 38, height: 8, marginTop: 4, opacity: pulse }]} /></View>
    </View>
  );
}

function IndicesOptionTable({ data, filter, filterPending = false, loading = false, symbol, expiry, futurePrice, futurePriceChg, onPositioned, emptyText = 'No data to show' }) {
  const f = useFluid();
  const styles = useFluidStyles(createStyles);
  const rowHeight = f(44, 56);
  const rowGap = f(4, 6);
  const totalItemHeight = rowHeight + rowGap;
  const pillHeight = f(28, 34);
  const spotPad = f(8, 10);

  const [viewportHeight, setViewportHeight] = useState(0);
  const listRef = useRef(null);
  const [scrollY] = useState(() => new Animated.Value(0));
  const centeredDatasetRef = useRef(null);
  const filterRef = useRef(filter);
  const pendingCenterRef = useRef(null);
  const hasRows = Array.isArray(data) && data.length > 0;
  const showSkeleton = loading;
  const pulse = useSkeletonPulse(showSkeleton);
  const priceLabel = formatMoney(futurePrice);
  const changeLabel = formatFutureChange(futurePriceChg);
  const showSpot = hasRows && !showSkeleton && priceLabel !== '—';
  const [listHeight, setListHeight] = useState(0);

  const datasetId = useMemo(() => `${symbol}_${expiry}`, [symbol, expiry]);

  const spotIndex = useMemo(() => {
    if (!hasRows) return -1;
    const n = data.length;
    let posIdx = -1;
    let negIdx = -1;
    data.forEach((item, i) => {
      const r = Number(item?.row);
      if (r > 0 && (posIdx < 0 || r < Number(data[posIdx].row))) posIdx = i;
      if (r < 0 && (negIdx < 0 || r > Number(data[negIdx].row))) negIdx = i;
    });
    if (posIdx >= 0 && negIdx >= 0) return Math.max(posIdx, negIdx);
    const nearest = posIdx >= 0 ? posIdx : negIdx;
    if (nearest < 0) return -1;
    return nearest <= (n - 1) / 2 ? 0 : n;
  }, [hasRows, data]);
  const gapItem = spotIndex < 0 ? -1 : Math.min(spotIndex, data.length - 1);
  const gapAtEnd = hasRows && spotIndex === data.length;
  const extraGap = spotIndex >= 0 && priceLabel !== '—' ? Math.max(0, pillHeight + spotPad * 2 - rowGap) : 0;

  const spotCenterY = useMemo(() => {
    if (spotIndex < 0) return null;
    const edge = spotIndex === 0 ? rowGap / 2 : gapAtEnd ? -rowGap / 2 : 0;
    return spotIndex * totalItemHeight - rowGap / 2 + extraGap / 2 + edge;
  }, [spotIndex, gapAtEnd, totalItemHeight, rowGap, extraGap]);

  const contentBoundary = spotCenterY == null ? null : LIST_PAD_TOP + spotCenterY;

  const spotTop = useMemo(() => {
    if (contentBoundary == null || listHeight <= pillHeight) return null;
    const maxTop = listHeight - pillHeight;
    const anchor = contentBoundary - pillHeight / 2;
    return scrollY.interpolate({
      inputRange: [anchor - maxTop, anchor],
      outputRange: [maxTop, 0],
      extrapolate: 'clamp',
    });
  }, [contentBoundary, listHeight, pillHeight, scrollY]);

  const centerOffset = useMemo(() => {
    if (!hasRows || !viewportHeight) return null;
    const boundaryY = spotCenterY ?? (Math.floor(data.length / 2) + 0.5) * totalItemHeight - rowGap / 2;
    const maxOffset = Math.max(0, data.length * totalItemHeight + extraGap - viewportHeight);
    return Math.max(0, Math.min(boundaryY - viewportHeight / 2, maxOffset));
  }, [hasRows, data, spotCenterY, viewportHeight, totalItemHeight, rowGap, extraGap]);

  const onLayout = useCallback((e) => {
    const h = e.nativeEvent.layout.height;
    if (h > 0 && Math.abs(h - viewportHeight) > 2) setViewportHeight(h);
  }, [viewportHeight]);

  useEffect(() => {
    if (loading && !data?.length) {
      centeredDatasetRef.current = null;
      return undefined;
    }
    if (!loading || !data?.length || centeredDatasetRef.current === datasetId) return undefined;

    let cancelled = false;
    const reveal = () => {
      if (cancelled) return;
      centeredDatasetRef.current = datasetId;
      onPositioned?.(datasetId);
    };

    if (!viewportHeight) {
      const fallback = setTimeout(reveal, 500);
      return () => {
        cancelled = true;
        clearTimeout(fallback);
      };
    }

    if (centerOffset == null) {
      reveal();
      return () => { cancelled = true; };
    }

    const timer = setTimeout(() => {
      if (cancelled) return;
      scrollY.setValue(centerOffset);
      try {
        listRef.current?.scrollToOffset({ offset: centerOffset, animated: false });
      } catch (_) {
        // The chain is ready even if the list cannot jump yet.
      }
      requestAnimationFrame(() => {
        requestAnimationFrame(() => reveal());
      });
    }, 30);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [viewportHeight, data, datasetId, loading, onPositioned, centerOffset, scrollY]);

  useEffect(() => {
    if (loading || filterPending || filterRef.current === filter) return undefined;
    filterRef.current = filter;
    if (centerOffset == null) return undefined;
    pendingCenterRef.current = centerOffset;
    scrollY.setValue(centerOffset);
    listRef.current?.scrollToOffset({ offset: centerOffset, animated: false });
    return undefined;
  }, [filter, filterPending, loading, centerOffset, scrollY]);

  const onContentSizeChange = useCallback(() => {
    const offset = pendingCenterRef.current;
    if (offset == null) return;
    pendingCenterRef.current = null;
    scrollY.setValue(offset);
    listRef.current?.scrollToOffset({ offset, animated: false });
  }, [scrollY]);
  const clearPendingCenter = useCallback(() => { pendingCenterRef.current = null; }, []);

  const getItemLayout = useCallback((_, index) => {
    const shifted = gapItem >= 0 && index > gapItem ? extraGap : 0;
    return { length: totalItemHeight + (index === gapItem ? extraGap : 0), offset: totalItemHeight * index + shifted, index };
  }, [totalItemHeight, extraGap, gapItem]);
  const renderItem = useCallback(({ item, index }) => {
    if (!hasRows) return <SkeletonRow pulse={pulse} />;
    const gap = index === gapItem ? extraGap : 0;
    return <IndicesOptionRow data={item} filter={filter} gapAbove={gapAtEnd ? 0 : gap} gapBelow={gapAtEnd ? gap : 0} symbol={symbol} expiry={expiry} />;
  }, [hasRows, pulse, filter, gapItem, gapAtEnd, extraGap, symbol, expiry]);
  const keyExtractor = useCallback((item, index) => (hasRows ? String(item?.strike ?? index) : item.id), [hasRows]);

  const listData = hasRows ? data : (showSkeleton ? SKELETON_ITEMS : []);
  const onListScroll = useMemo(
    () => Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: Platform.OS !== 'web' }),
    [scrollY],
  );
  const onListLayout = useCallback((e) => {
    const h = e.nativeEvent.layout.height;
    if (h > 0 && Math.abs(h - listHeight) > 2) setListHeight(h);
  }, [listHeight]);

  return (
    <View style={styles.root} onLayout={onLayout}>
      <IndicesOptionHeader />
      <View style={styles.listWrap} onLayout={onListLayout}>
        <FlatList
          ref={listRef}
          data={listData}
          renderItem={renderItem}
          keyExtractor={keyExtractor}
          getItemLayout={getItemLayout}
          style={styles.list}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          onScroll={onListScroll}
          onContentSizeChange={onContentSizeChange}
          onScrollBeginDrag={clearPendingCenter}
          scrollEventThrottle={16}
          ListEmptyComponent={loading ? null : <View style={styles.empty}><Text style={styles.emptyText}>{emptyText}</Text></View>}
        />
        {showSkeleton ? (
          <View style={styles.skeletonOverlay} pointerEvents="none">
            {SKELETON_ITEMS.map((item) => <SkeletonRow key={item.id} pulse={pulse} />)}
          </View>
        ) : null}
        {showSpot && spotTop ? (
          <Animated.View pointerEvents="none" style={[styles.spotRail, { height: pillHeight, transform: [{ translateY: spotTop }] }]}>
            <View style={styles.spotLine} />
            <View style={styles.spotPill}>
              <Text style={styles.spotPrice} numberOfLines={1} maxFontSizeMultiplier={1.1}>{priceLabel}</Text>
              {changeLabel ? <Text style={styles.spotSep} maxFontSizeMultiplier={1.1}>|</Text> : null}
              {changeLabel ? <Text style={[styles.spotChange, { color: changeLabel.color }]} numberOfLines={1} maxFontSizeMultiplier={1.1}>{changeLabel.text}</Text> : null}
            </View>
          </Animated.View>
        ) : null}
      </View>
    </View>
  );
}

export default memo(IndicesOptionTable);

const createStyles = (f) => ({
  root: { flex: 1, minHeight: 0 },
  listWrap: { flex: 1, minHeight: 0 },
  skeletonOverlay: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: '#F6F7F8', paddingTop: 2, gap: f(4, 6) },
  header: { flexDirection: 'row', alignItems: 'flex-end', marginHorizontal: f(8, 20), paddingHorizontal: f(6, 12), paddingTop: f(4, 8), paddingBottom: f(6, 10), overflow: 'visible', zIndex: 1 },
  hCol: { minWidth: 0, alignItems: 'center', justifyContent: 'flex-end', paddingHorizontal: f(2, 6), overflow: 'visible' },
  hSortRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: f(2, 4) },
  hLabel: { fontSize: f(9.5, 12), lineHeight: f(13, 16), fontFamily: 'Inter_500Medium', color: '#94A3B8', letterSpacing: 0.2, textAlign: 'center' },
  hArrow: { fontSize: f(8, 10), lineHeight: f(13, 16), color: '#CBD5E1' },
  hSubLabel: { marginTop: 2, fontSize: f(8.5, 11), lineHeight: f(12, 14), fontFamily: 'Inter_500Medium', color: '#94A3B8', textAlign: 'center' },
  hSubLabelSpacer: { marginTop: 2, fontSize: f(8.5, 11), lineHeight: f(12, 14) },
  list: { flex: 1, minHeight: 0 },
  listContent: { flexGrow: 1, paddingTop: LIST_PAD_TOP, paddingBottom: f(12, 20), gap: f(4, 6) },
  spotRail: { position: 'absolute', left: 0, right: 0, top: 0, zIndex: 4, elevation: 6, alignItems: 'center', justifyContent: 'center' },
  spotLine: { position: 'absolute', left: 0, right: 0, top: '50%', height: f(3, 4), marginTop: f(-1, -2), backgroundColor: PRIMARY },
  spotPill: { flexDirection: 'row', alignItems: 'center', gap: f(6, 8), maxWidth: '86%', paddingHorizontal: f(10, 14), height: f(28, 34), borderRadius: 999, backgroundColor: PRIMARY, shadowColor: PRIMARY, shadowOpacity: 0.28, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 4 },
  spotPrice: { flexShrink: 1, fontSize: f(12, 14), lineHeight: f(16, 18), fontFamily: 'Inter_600SemiBold', color: '#FFFFFF' },
  spotSep: { fontSize: f(12, 14), lineHeight: f(16, 18), fontFamily: 'Inter_500Medium', color: 'rgba(255,255,255,0.45)' },
  spotChange: { fontSize: f(12, 14), lineHeight: f(16, 18), fontFamily: 'Inter_600SemiBold' },
  row: { flexDirection: 'row', alignItems: 'center', height: f(44, 56), marginHorizontal: f(8, 20), paddingHorizontal: f(6, 12), borderRadius: f(4, 6), borderWidth: StyleSheet.hairlineWidth, borderColor: BORDER, backgroundColor: '#FFFFFF', overflow: 'hidden' },
  hitLayer: { ...StyleSheet.absoluteFillObject, flexDirection: 'row', zIndex: 2 },
  hitSide: { flex: 1 },
  hitPressed: { backgroundColor: 'rgba(15, 23, 42, 0.05)' },
  pointer: { cursor: 'pointer' },
  cellCenter: { minWidth: 0, alignItems: 'center', justifyContent: 'center', paddingHorizontal: f(2, 6) },
  oiText: { fontSize: f(11.5, 14), lineHeight: f(15, 18), fontFamily: 'Inter_500Medium', color: TEXT_DARK, textAlign: 'center' },
  cmpText: { fontSize: f(11.5, 14), lineHeight: f(15, 18), fontFamily: 'Inter_500Medium', textAlign: 'center' },
  subText: { marginTop: 2, fontSize: f(9.5, 12), lineHeight: f(12, 15), fontFamily: 'Inter_500Medium', color: NEUTRAL, textAlign: 'center' },
  strikeText: { fontSize: f(12, 14.5), lineHeight: f(15, 18), fontFamily: 'Inter_600SemiBold', color: TEXT_DARK, textAlign: 'center' },
  strikeMarkRow: { marginTop: 3, height: f(4, 5), width: f(40, 50), flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: f(8, 10) },
  strikeMark: { width: f(16, 20), height: f(1.5, 2.5), borderRadius: 999 },
  strikeMarkFaded: { opacity: 0.25 },
  skelMark: { backgroundColor: '#E2E8F0' },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: f(40, 60) },
  emptyText: { fontSize: f(13, 15), fontFamily: 'Inter_500Medium', color: '#94A3B8' },
  skelBar: { borderRadius: 4, height: f(10, 14), backgroundColor: '#E2E8F0' },
});
