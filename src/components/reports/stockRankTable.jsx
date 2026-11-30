import { memo } from 'react';
import { View, Text } from 'react-native';

import { TableHeaderCell } from '@/components/CommonTable';
import { SymbolLink, SymbolWithLogo, useShowReportSymbolLogo } from '@/components/SymbolLogo';
import { openFutureProfile } from '@/utils/stockProfile';
import { useFluidStyles } from '@/utils/responsive';

const GREEN = '#16A34A';
const RED = '#DC2626';
const NEUTRAL = '#64748B';

const BASE_COL = {
  symbol: 1.2,
  rank: 0.5,
  cmp: 1.3,
  ppl5Days: 1.3,
};

const ENTRY_COL = {
  symbol: 1.25,
  rank: 0.5,
  cmp: 0.9,
  entry: 0.9,
  ppl5Days: 1.12,
};

export function stockRankColumns(showEntry = false) {
  const col = showEntry ? ENTRY_COL : BASE_COL;
  const columns = [
    { flex: col.symbol, align: 'left', lines: 1 },
    { flex: col.rank, align: showEntry ? 'center' : 'right', lines: 2 },
    { flex: col.cmp, align: 'right', lines: 2 },
  ];
  if (showEntry) columns.push({ flex: col.entry, align: 'right', lines: 2 });
  columns.push({ flex: col.ppl5Days, align: 'right', lines: 1 });
  return columns;
}

export const STOCK_RANK_COLUMNS = stockRankColumns(false);

function groupDigits(intPart) {
  if (intPart.length <= 3) return intPart;
  const lastThree = intPart.slice(-3);
  const rest = intPart.slice(0, -3);
  return `${rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',')},${lastThree}`;
}

function formatGrouped(val) {
  if (val == null || val === '') return '—';
  let str = String(val).trim().replace(/[₹,]/g, '');
  if (!str) return '—';
  let sign = '';
  if (str.startsWith('-')) {
    sign = '-';
    str = str.slice(1).trim();
  } else if (str.startsWith('+')) {
    str = str.slice(1).trim();
  }
  if (isNaN(parseFloat(str))) return String(val);
  const parts = str.split('.');
  const dec = parts.length > 1 ? `.${parts[1]}` : '';
  return `${sign}${groupDigits(parts[0])}${dec}`;
}

export function formatMoney(val) {
  if (val == null || val === '' || val === '—') return '—';
  const grouped = formatGrouped(val);
  return grouped === '—' ? '—' : `₹${grouped}`;
}

export function formatPct(val) {
  if (val == null || val === '' || val === '—') return '—';
  const clean = String(val).trim().replace(/%/g, '').trim();
  const num = Number(clean);
  if (!Number.isFinite(num)) return String(val);
  const body = clean.replace(/^[+-]/, '');
  if (num > 0) return `+${body}%`;
  if (num < 0) return `-${body}%`;
  return `${body}%`;
}

export function formatPpl(val) {
  if (val == null || val === '' || val === '—') return '—';
  const num = typeof val === 'number' ? val : parseFloat(String(val).replace(/[₹,\s]/g, ''));
  if (!Number.isFinite(num)) return String(val);
  const abs = Math.abs(num);
  const parts = String(abs).split('.');
  const formatted = groupDigits(parts[0]) + (parts[1] ? `.${parts[1]}` : '');
  if (num < 0) return `-₹${formatted}`;
  if (num > 0) return `+₹${formatted}`;
  return `₹0`;
}

export function formatRankDelta(val) {
  if (val == null || val === '' || val === '—') return null;
  const num = Number(val);
  if (!Number.isFinite(num)) return String(val);
  if (num > 0) return `+${num}`;
  if (num < 0) return `${num}`;
  return '0';
}

export function sortNumber(val) {
  if (val == null || val === '' || val === '—') return null;
  const n = parseFloat(String(val).replace(/[₹,\s%]/g, ''));
  return Number.isFinite(n) ? n : null;
}

export const StockRankRow = memo(function StockRankRow({ data, showEntry = false }) {
  const styles = useFluidStyles(createStyles);
  const showLogo = useShowReportSymbolLogo();
  if (!data) return null;
  const col = showEntry ? ENTRY_COL : BASE_COL;
  const priceChangeText = formatPct(data.price_change);
  const priceChangeNum = sortNumber(data.price_change);
  const priceChangeColor = priceChangeNum > 0 ? GREEN : priceChangeNum < 0 ? RED : NEUTRAL;

  const pplText = formatPpl(data['5_days_ppl']);
  const pplNum = sortNumber(data['5_days_ppl']);
  const pplColor = pplNum > 0 ? GREEN : pplNum < 0 ? RED : NEUTRAL;

  const rankDeltaText = formatRankDelta(data['5_days_rank']);
  const rankDeltaNum = sortNumber(data['5_days_rank']);
  const rankDeltaColor = rankDeltaNum > 0 ? GREEN : rankDeltaNum < 0 ? RED : NEUTRAL;
  const entryDate = typeof data.date_at_entry === 'string' ? data.date_at_entry.trim() : '';

  return (
    <>
      <View style={[styles.cell, { flex: col.symbol }]}>
        <SymbolLink label={`Open ${data.symbol} profile`} onPress={() => openFutureProfile({ symbol: data.symbol })}>
          <SymbolWithLogo symbol={data.symbol} showLogo={showLogo}>
            <Text style={styles.symbol} numberOfLines={1}>{data.symbol || '—'}</Text>
          </SymbolWithLogo>
        </SymbolLink>
      </View>
      <View style={[styles.cell, showEntry ? styles.cellCenter : styles.cellEnd, showEntry && styles.rankGap, { flex: col.rank }]}>
        <Text style={[styles.rank, showEntry && styles.alignCenter]} numberOfLines={1}>{data.rank != null ? data.rank : '—'}</Text>
        {rankDeltaText ? (
          <Text style={[styles.rankDelta, showEntry && styles.alignCenter, { color: rankDeltaColor }]} numberOfLines={1}>{rankDeltaText}</Text>
        ) : null}
      </View>
      <View style={[styles.cell, styles.cellEnd, showEntry && styles.cmpGap, { flex: col.cmp }]}>
        <Text style={styles.cmp} numberOfLines={1}>{formatMoney(data.price)}</Text>
        <Text style={[styles.change, { color: priceChangeColor }]} numberOfLines={1}>{priceChangeText}</Text>
      </View>
      {showEntry ? (
        <View style={[styles.cell, styles.cellEnd, styles.entryGap, { flex: col.entry }]}>
          <Text style={styles.cmp} numberOfLines={1}>{formatMoney(data.price_at_entry)}</Text>
          {entryDate ? <Text style={styles.entryDate} numberOfLines={1}>{`( ${entryDate} )`}</Text> : null}
        </View>
      ) : null}
      <View style={[styles.cell, styles.cellEnd, { flex: col.ppl5Days }]}>
        <Text style={[styles.ppl, { color: pplColor }]} numberOfLines={1}>{pplText}</Text>
      </View>
    </>
  );
});

export function StockRankHeader({ sort, onSort, showEntry = false }) {
  const styles = useFluidStyles(createStyles);
  const col = showEntry ? ENTRY_COL : BASE_COL;
  return (
    <>
      <TableHeaderCell label="SYMBOL" flex={col.symbol} align="left" sortKey="symbol" getValue={(row) => row?.symbol ?? ''} sort={sort} onSort={onSort} style={styles.symbolHeader} />
      <TableHeaderCell label="RANK" flex={col.rank} align={showEntry ? 'center' : 'right'} sortKey="rank" getValue={(row) => sortNumber(row?.rank)} sort={sort} onSort={onSort} style={[styles.endHeader, showEntry && styles.rankGap]} />
      <TableHeaderCell label="CMP" flex={col.cmp} align="right" sortKey="price" getValue={(row) => sortNumber(row?.price)} sort={sort} onSort={onSort} style={[styles.endHeader, showEntry && styles.cmpGap]} />
      {showEntry ? (
        <TableHeaderCell label={'Price at\nEntry'} flex={col.entry} align="right" sortKey="price_at_entry" getValue={(row) => sortNumber(row?.price_at_entry)} sort={sort} onSort={onSort} style={[styles.endHeader, styles.entryGap]} />
      ) : null}
      <TableHeaderCell label={'PPL\n5 DAYS'} flex={col.ppl5Days} align="right" sortKey="5_days_ppl" getValue={(row) => sortNumber(row?.['5_days_ppl'])} sort={sort} onSort={onSort} style={styles.endHeader} />
    </>
  );
}

const createStyles = (f) => ({
  cell: { minWidth: 0, justifyContent: 'center', paddingLeft: f(2, 6), paddingRight: f(2, 6) },
  cellEnd: { alignItems: 'flex-end', paddingLeft: 0, paddingRight: 0 },
  cellCenter: { alignItems: 'center', paddingLeft: 0, paddingRight: 0 },
  symbolHeader: { paddingLeft: f(2, 6), paddingRight: f(2, 6) },
  endHeader: { paddingLeft: 0, paddingRight: 0 },
  rankGap: { paddingRight: f(4, 8) },
  cmpGap: { paddingRight: f(4, 6) },
  entryGap: { paddingRight: f(4, 6) },
  symbol: { fontSize: f(12, 15), lineHeight: f(16, 20), fontFamily: 'Inter_600SemiBold', color: '#0F172A' },
  rank: { alignSelf: 'stretch', fontSize: f(12, 15), lineHeight: f(16, 20), fontFamily: 'Inter_500Medium', color: '#0F172A', textAlign: 'right' },
  alignCenter: { textAlign: 'center' },
  rankDelta: { alignSelf: 'stretch', marginTop: f(2, 3), fontSize: f(10, 12.5), lineHeight: f(13, 16), fontFamily: 'Inter_500Medium', textAlign: 'right' },
  cmp: { fontSize: f(12, 15), lineHeight: f(16, 20), fontFamily: 'Inter_500Medium', color: '#0F172A', textAlign: 'right' },
  change: { marginTop: f(2, 3), fontSize: f(10, 12.5), lineHeight: f(13, 16), fontFamily: 'Inter_500Medium', textAlign: 'right' },
  entryDate: { marginTop: f(2, 3), fontSize: f(10, 12.5), lineHeight: f(13, 16), fontFamily: 'Inter_500Medium', color: '#64748B', textAlign: 'right' },
  ppl: { fontSize: f(12, 15), lineHeight: f(16, 20), fontFamily: 'Inter_500Medium', textAlign: 'right' },
});
