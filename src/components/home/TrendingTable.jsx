import { memo, useEffect, useState } from 'react';
import { View, Text, Platform, Animated } from 'react-native';
import { useFluidStyles } from '@/utils/responsive';
import { SYMBOL_LOGO_GAP, SYMBOL_LOGO_SIZE } from '@/components/SymbolLogo';

const PREVIEW_ROWS = 5;
const PLACEHOLDERS = Array.from({ length: PREVIEW_ROWS }, (_, index) => index);

function rowKey(row, index) {
  return `${row?.symbol ?? 'row'}-${row?.strike_pr ?? ''}-${index}`;
}

// Data rows under the report buttons. Each row is one symbol from the selected report.
function TrendingTable({ columns, rows = [], loading = false, showSymbolLogo = false }) {
  const styles = useFluidStyles(createStyles);
  const pulse = usePulse(loading);
  const visibleRows = loading ? PLACEHOLDERS : rows.slice(0, PREVIEW_ROWS);

  return (
    <View style={styles.table} accessibilityState={{ busy: loading }}>
      <View style={styles.tableHeaderRow}>
        {columns.map((col) => (
          <View key={col.key} style={colStyle(styles, col)}>
            <Text
              style={[
                styles.thText,
                col.key === 'symbol' && showSymbolLogo ? styles.symbolHeaderOffset : null,
                col.align === 'right' ? styles.textRight : styles.textLeft,
              ]}
              numberOfLines={2}
            >
              {col.header}
            </Text>
          </View>
        ))}
      </View>

      {visibleRows.map((row, index) => (
        <View key={loading ? `loading-${index}` : rowKey(row, index)} style={styles.tableRow}>
          {columns.map((col) => (
            <View key={col.key} style={colStyle(styles, col)}>
              {loading ? (
                <CellSkeleton
                  pulse={pulse}
                  align={col.align}
                  lines={col.lines ?? 1}
                  logo={showSymbolLogo && col.key === 'symbol'}
                />
              ) : (
                col.render ? col.render(row) : null
              )}
            </View>
          ))}
        </View>
      ))}

      {!loading && rows.length === 0 ? (
        <View style={styles.emptyRow}>
          <Text style={styles.emptyText}>No data right now</Text>
        </View>
      ) : null}
    </View>
  );
}

function colStyle(styles, col) {
  return [
    styles.col,
    { flexGrow: col.flex ?? 1, flexShrink: 1, flexBasis: 0 },
    col.align === 'right' ? styles.colRight : styles.colLeft,
  ];
}

function usePulse(active) {
  const [opacity] = useState(() => new Animated.Value(0.45));

  useEffect(() => {
    if (!active) return undefined;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 1, duration: 650, useNativeDriver: Platform.OS !== 'web' }),
        Animated.timing(opacity, { toValue: 0.45, duration: 650, useNativeDriver: Platform.OS !== 'web' }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [active, opacity]);

  return opacity;
}

function CellSkeleton({ pulse, align, lines, logo = false }) {
  const styles = useFluidStyles(createStyles);
  const right = align === 'right';
  const bars = (
    <View style={[styles.skeletonCell, right ? styles.skeletonCellRight : null, logo ? styles.skeletonLogoBars : null]}>
      <Animated.View style={[styles.skeletonBar, right ? styles.skeletonBarShort : styles.skeletonBarWide, { opacity: pulse }]} />
      {lines > 1 ? <Animated.View style={[styles.skeletonBar, styles.skeletonBarThin, right ? styles.skeletonBarTiny : styles.skeletonBarMid, { opacity: pulse }]} /> : null}
    </View>
  );
  if (!logo) return bars;
  return (
    <View style={styles.skeletonLogoRow}>
      <Animated.View style={[styles.skeletonLogo, { opacity: pulse }]} />
      {bars}
    </View>
  );
}

export default memo(TrendingTable);

const createStyles = (f) => ({
  table: { borderTopWidth: 0, width: '100%' },
  tableHeaderRow: { flexDirection: 'row', alignItems: 'center', width: '100%', minHeight: 36, paddingBottom: 8, borderBottomWidth: 1, borderBottomColor: '#E2E8F0' },
  thText: { alignSelf: 'stretch', fontSize: f(12, 15), fontFamily: 'Inter_700Bold', color: '#0F172A', lineHeight: f(15, 19) },
  symbolHeaderOffset: { paddingLeft: SYMBOL_LOGO_SIZE + SYMBOL_LOGO_GAP },
  textLeft: { textAlign: 'left' },
  textRight: { textAlign: 'right' },
  tableRow: { flexDirection: 'row', alignItems: 'center', width: '100%', minHeight: 52, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
  col: { minWidth: 0, justifyContent: 'center', overflow: 'hidden' },
  colLeft: { paddingRight: 6 },
  colRight: { paddingLeft: 4 },
  emptyRow: { minHeight: 52, alignItems: 'center', justifyContent: 'center', borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
  emptyText: { fontSize: f(12, 14), fontFamily: 'Inter_500Medium', color: '#64748B' },
  skeletonCell: { width: '100%', gap: 6 },
  skeletonCellRight: { alignItems: 'flex-end' },
  skeletonBar: { height: 10, borderRadius: 4, backgroundColor: '#E2E8F0' },
  skeletonBarThin: { height: 8 },
  skeletonBarWide: { width: '78%' },
  skeletonBarMid: { width: '52%' },
  skeletonBarShort: { width: 56 },
  skeletonBarTiny: { width: 40 },
  skeletonLogoRow: { flexDirection: 'row', alignItems: 'center', gap: SYMBOL_LOGO_GAP, width: '100%' },
  skeletonLogoBars: { flex: 1, minWidth: 0 },
  skeletonLogo: { width: SYMBOL_LOGO_SIZE, height: SYMBOL_LOGO_SIZE, borderRadius: 5, backgroundColor: '#E2E8F0' },
});
