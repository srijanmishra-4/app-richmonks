import { createContext, memo, useCallback, useContext, useMemo, useState } from 'react';
import { Platform, View, Text, Pressable, useWindowDimensions } from 'react-native';

import { SymbolLink, SymbolWithLogo, useShowReportSymbolLogo } from '@/components/SymbolLogo';
import { BREAKPOINTS } from '@/constants/breakpoints';
import { openFutureProfile } from '@/utils/stockProfile';
import { fluidFor, useFluidStyles } from '@/utils/responsive';

const GREEN = '#16A34A';
const RED = '#DC2626';
const NEUTRAL = '#64748B';

// Width of the text itself. Spare row width is shared as equal gutters on the
// numeric columns, on the phone and on web, so the symbol cell can't open a hole.
const NEED = {
  symbol: 128,
  symbolLogo: 206,
  chg5: 58,
  addition: 128,
  rank: 46,
  score: 44,
};

const TableWidthContext = createContext(0);
const scopeStyle = { flex: 1, minHeight: 0 };

export function MasterReportTableScope({ children }) {
  const [width, setWidth] = useState(0);
  const onLayout = useCallback((event) => {
    const next = Math.round(event.nativeEvent.layout.width);
    setWidth((prev) => (prev === next ? prev : next));
  }, []);
  return (
    <TableWidthContext.Provider value={width}>
      <View style={scopeStyle} onLayout={onLayout}>{children}</View>
    </TableWidthContext.Provider>
  );
}

function outerWidth(windowWidth, tableWidth) {
  if (tableWidth > 0) return tableWidth;
  const inDrawer = windowWidth >= BREAKPOINTS.lg && !(Platform.OS === 'ios' && Platform.isPad);
  return inDrawer ? Math.min(windowWidth * 0.6, 750) : windowWidth;
}

function masterColumnFlex(windowWidth, tableWidth, showLogo) {
  const f = fluidFor(windowWidth);
  const inset = f(8, 20) * 2 + f(8, 16) * 2;
  const content = Math.max(260, outerWidth(windowWidth, tableWidth) - inset);
  const symbol = showLogo ? NEED.symbolLogo : NEED.symbol;
  const base = symbol + NEED.chg5 + NEED.addition + NEED.rank + NEED.score;
  // Keep the 5-day column at the width of the percentage. Spare space goes to
  // rank, score, and the addition figures so it doesn't open a gap after the symbol.
  const gap = Math.max(0, content - base) / 3;
  return {
    symbol,
    chg5: NEED.chg5,
    rank: NEED.rank + gap,
    score: NEED.score + gap,
    addition: NEED.addition + gap,
  };
}

export function useMasterReportColumns() {
  const { width } = useWindowDimensions();
  const tableWidth = useContext(TableWidthContext);
  const showLogo = useShowReportSymbolLogo();
  return useMemo(() => {
    const flex = masterColumnFlex(width, tableWidth, showLogo);
    return {
      flex,
      columns: [
        { flex: flex.symbol, align: 'left', lines: 2, bars: ['72%', '84%'] },
        { flex: flex.chg5, align: 'right', lines: 1 },
        { flex: flex.rank, align: 'right', lines: 1 },
        { flex: flex.score, align: 'right', lines: 1 },
        { flex: flex.addition, align: 'right', lines: 2 },
      ],
    };
  }, [width, tableWidth, showLogo]);
}

const FIT = { numberOfLines: 1, adjustsFontSizeToFit: true, minimumFontScale: 0.78 };

const ROW_TONE = {
  red: { backgroundColor: '#FEE2E2', borderColor: '#FECACA' },
  green: { backgroundColor: '#DCFCE7', borderColor: '#BBF7D0' },
  blue: { backgroundColor: '#DBEAFE', borderColor: '#BFDBFE' },
};

export function masterReportRowStyle(item) {
  const key = String(item?.color ?? '').trim().toLowerCase();
  return ROW_TONE[key] ?? null;
}

function groupDigits(intPart) {
  if (intPart.length <= 3) return intPart;
  const lastThree = intPart.slice(-3);
  const rest = intPart.slice(0, -3);
  return `${rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',')},${lastThree}`;
}

function parseNumeric(val) {
  if (val == null || val === '' || val === '—') return null;
  const raw = String(val).trim();
  if (!raw) return null;
  const negative = raw.startsWith('-') || (raw.startsWith('(') && raw.endsWith(')'));
  const body = raw.replace(/[₹,\s%()+-]/g, '');
  if (!body || !Number.isFinite(parseFloat(body))) return { invalid: true, raw };
  const [intPart, ...decParts] = body.split('.');
  const dec = decParts.length ? `.${decParts.join('')}` : '';
  const num = parseFloat(body);
  return { negative, num, text: `${groupDigits(intPart)}${dec}` };
}

function formatGrouped(val, { signed = false } = {}) {
  const parsed = parseNumeric(val);
  if (!parsed) return '—';
  if (parsed.invalid) return parsed.raw;
  if (!signed || parsed.num === 0) return parsed.negative ? `-${parsed.text}` : parsed.text;
  return `${parsed.negative ? '-' : '+'}${parsed.text}`;
}

function formatAddition(val) {
  const grouped = formatGrouped(val, { signed: true });
  if (grouped === '—') return grouped;
  return `${grouped} L`;
}

function formatMoney(val) {
  const grouped = formatGrouped(val);
  if (grouped === '—') return '—';
  if (grouped.startsWith('-')) return `-₹${grouped.slice(1)}`;
  return `₹${grouped}`;
}

function formatPct(val) {
  const parsed = parseNumeric(val);
  if (!parsed || parsed.invalid) return '';
  if (parsed.num === 0) return '0%';
  return `${parsed.negative ? '-' : '+'}${parsed.text}%`;
}

function formatScore(val) {
  if (val == null || val === '' || val === '—') return '0';
  const num = parseFloat(String(val).replace(/,/g, ''));
  if (!Number.isFinite(num)) return '0';
  const rounded = Math.round(num * 100) / 100;
  return String(rounded);
}

export function sortNumber(val) {
  if (val == null || val === '' || val === '—') return null;
  const raw = String(val).trim();
  const negative = raw.includes('-') || (raw.startsWith('(') && raw.endsWith(')'));
  const n = parseFloat(raw.replace(/[₹,\s%()+]/g, ''));
  if (!Number.isFinite(n)) return null;
  return negative ? -Math.abs(n) : n;
}

function signedColor(val) {
  const num = sortNumber(val);
  if (num == null || num === 0) return NEUTRAL;
  return num > 0 ? GREEN : RED;
}

function HeaderSort({ label, flex, align = 'right', lines = 2, sortKey, getValue, sort, onSort, style, labelStyle, accessibilityLabel }) {
  const styles = useFluidStyles(createStyles);
  const active = sort?.key === sortKey;
  const alignStyle = align === 'left' ? styles.hLeft : styles.hRight;
  return (
    <Pressable
      onPress={() => onSort({ key: sortKey, getValue })}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || label}
      style={[styles.hCell, { flex }, alignStyle, Platform.OS === 'web' ? styles.pointer : null, style]}
    >
      {align === 'right' && active ? <Text style={styles.hArrow}>{sort.dir === 'desc' ? '▾' : '▴'}</Text> : null}
      <Text style={[styles.hLabel, align === 'right' ? styles.hLabelRight : null, active ? styles.hLabelActive : null, labelStyle]} numberOfLines={lines} adjustsFontSizeToFit={lines === 1} minimumFontScale={0.75}>{label}</Text>
      {align !== 'right' && active ? <Text style={styles.hArrow}>{sort.dir === 'desc' ? '▾' : '▴'}</Text> : null}
    </Pressable>
  );
}

export const MasterReportRow = memo(function MasterReportRow({ data, expiry }) {
  const styles = useFluidStyles(createStyles);
  const { flex } = useMasterReportColumns();
  const showLogo = useShowReportSymbolLogo();
  if (!data) return null;

  const changeText = formatPct(data.price_change);
  const fiveDayText = formatPct(data.price_chg_5_day) || '—';
  const callText = formatAddition(data.call_addition);
  const putText = formatAddition(data.put_addition);

  return (
    <>
      <View style={[styles.cell, { flex: flex.symbol }]}>
        <SymbolLink label={`Open ${data.symbol} profile`} onPress={() => openFutureProfile({ symbol: data.symbol, expiry })}>
          <SymbolWithLogo symbol={data.symbol} showLogo={showLogo}>
            <View style={styles.stack}>
              <Text style={styles.symbol} {...FIT}>{data.symbol || '—'}</Text>
              <Text style={styles.price} {...FIT}>
                {formatMoney(data.price)}
                {changeText ? <Text style={{ color: signedColor(data.price_change) }}>{` (${changeText})`}</Text> : null}
              </Text>
            </View>
          </SymbolWithLogo>
        </SymbolLink>
      </View>
      <View style={[styles.cell, styles.cellEnd, { flex: flex.chg5 }]}>
        <Text style={[styles.value, { color: fiveDayText === '—' ? NEUTRAL : signedColor(data.price_chg_5_day) }]} {...FIT}>{fiveDayText}</Text>
      </View>
      <View style={[styles.cell, styles.cellEnd, { flex: flex.rank }]}>
        <Text style={styles.value} {...FIT}>{data.rank != null && data.rank !== '' ? String(data.rank) : '—'}</Text>
      </View>
      <View style={[styles.cell, styles.cellEnd, { flex: flex.score }]}>
        <Text style={styles.value} {...FIT}>{formatScore(data.score)}</Text>
      </View>
      <View style={[styles.cell, styles.cellEnd, styles.stack, { flex: flex.addition }]}>
        <Text style={[styles.value, { color: callText === '—' ? NEUTRAL : signedColor(data.call_addition) }]} {...FIT}>{callText}</Text>
        <Text style={[styles.subValue, { color: putText === '—' ? NEUTRAL : signedColor(data.put_addition) }]} {...FIT}>{putText}</Text>
      </View>
    </>
  );
});

export function MasterReportHeader({ sort, onSort }) {
  const styles = useFluidStyles(createStyles);
  const { flex } = useMasterReportColumns();
  return (
    <>
      <HeaderSort
        label="SYMBOL"
        flex={flex.symbol}
        align="left"
        sortKey="symbol"
        getValue={(row) => row?.symbol ?? ''}
        sort={sort}
        onSort={onSort}
        style={styles.symbolHeader}
      />
      <HeaderSort
        label={'PR CHG\n5 DAYS'}
        flex={flex.chg5}
        sortKey="price_chg_5_day"
        getValue={(row) => sortNumber(row?.price_chg_5_day)}
        sort={sort}
        onSort={onSort}
      />
      <HeaderSort
        label="RANK"
        flex={flex.rank}
        sortKey="rank"
        getValue={(row) => sortNumber(row?.rank)}
        sort={sort}
        onSort={onSort}
      />
      <HeaderSort
        label="SCORE"
        flex={flex.score}
        sortKey="score"
        getValue={(row) => sortNumber(row?.score) ?? 0}
        sort={sort}
        onSort={onSort}
      />
      <View style={[styles.addHeader, { flex: flex.addition }]}>
        <HeaderSort
          label="Call Value Addⁿ"
          accessibilityLabel="Call Value Addition"
          flex={0}
          lines={1}
          sortKey="call_addition"
          getValue={(row) => sortNumber(row?.call_addition)}
          sort={sort}
          onSort={onSort}
          style={styles.addHeaderCell}
          labelStyle={styles.plainLabel}
        />
        <HeaderSort
          label="Put Value Addⁿ"
          accessibilityLabel="Put Value Addition"
          flex={0}
          lines={1}
          sortKey="put_addition"
          getValue={(row) => sortNumber(row?.put_addition)}
          sort={sort}
          onSort={onSort}
          style={styles.addHeaderCell}
          labelStyle={styles.plainLabel}
        />
      </View>
    </>
  );
}

const createStyles = (f) => ({
  pointer: { cursor: 'pointer' },
  cell: { minWidth: 0, justifyContent: 'center', overflow: 'hidden' },
  cellEnd: { alignItems: 'flex-end' },
  stack: { gap: f(2, 3), minWidth: 0, alignSelf: 'stretch' },
  symbol: { width: '100%', fontSize: f(12, 15), lineHeight: f(16, 20), fontFamily: 'Inter_600SemiBold', color: '#0F172A' },
  price: { width: '100%', fontSize: f(10, 12.5), lineHeight: f(13, 16), fontFamily: 'Inter_500Medium', color: '#0F172A' },
  value: { width: '100%', fontSize: f(11, 14), lineHeight: f(15, 18), fontFamily: 'Inter_600SemiBold', color: '#0F172A', textAlign: 'right' },
  subValue: { width: '100%', fontSize: f(11, 14), lineHeight: f(15, 18), fontFamily: 'Inter_500Medium', color: '#0F172A', textAlign: 'right' },
  symbolHeader: { paddingLeft: 0, paddingRight: 0 },
  hCell: { flexDirection: 'row', alignItems: 'center', gap: f(2, 4), minWidth: 0, overflow: 'hidden' },
  hLeft: { justifyContent: 'flex-start' },
  hRight: { justifyContent: 'flex-end' },
  hLabel: { flexShrink: 1, fontSize: f(9, 11.5), lineHeight: f(12, 15), fontFamily: 'Inter_500Medium', color: '#94A3B8', letterSpacing: 0.2, textTransform: 'uppercase' },
  plainLabel: { textTransform: 'none' },
  hLabelRight: { flex: 1, textAlign: 'right' },
  hLabelActive: { color: '#64748B' },
  hArrow: { fontSize: f(8, 11), lineHeight: f(12, 15), color: '#64748B' },
  addHeader: { minWidth: 0, justifyContent: 'flex-end', gap: f(2, 4), overflow: 'hidden' },
  addHeaderCell: { alignSelf: 'stretch', flexGrow: 0 },
});
