import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, Pressable, Modal, Platform, Dimensions } from 'react-native';

import { ChevronIcon } from '@/components/icons/CommonIcons';
import TrendingTable from '@/components/home/TrendingTable';
import { useBreakpoint } from '@/hooks/useBreakpoint';
import { useFluidStyles } from '@/utils/responsive';

const BLUE = '#0071A9';

const KINDS = [
  { id: 'future', label: 'Future' },
  { id: 'option', label: 'Option' },
];

function TrendingCard({
  title,
  kindMenu = null,
  toggle,
  reports,
  selectedReport,
  onSelectReport,
  columns,
  rows,
  loading,
  onViewMore,
  viewMoreLabel,
  showSymbolLogo = false,
}) {
  const { isDesktop } = useBreakpoint();
  const styles = useFluidStyles(createStyles);

  return (
    <View style={[styles.container, isDesktop && styles.desktopContainer]}>
      <View style={styles.headerRow}>
        {kindMenu ? (
          <KindMenu title={title} titleStyle={[styles.title, isDesktop && styles.titleDesktop]} kind={kindMenu.kind} onChange={kindMenu.onChange} />
        ) : (
          <Text style={[styles.title, isDesktop && styles.titleDesktop]} numberOfLines={1}>{title}</Text>
        )}

        <View style={styles.toggleRow}>
          {toggle.options.map((option) => {
            const selected = option.id === toggle.value;
            return (
              <Pressable
                key={option.id}
                onPress={() => toggle.onChange(option.id)}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                accessibilityLabel={option.accessibilityLabel}
                style={[styles.pillBtn, selected ? pillActiveStyle(styles, option.tone) : styles.pillInactive, Platform.OS === 'web' ? styles.pointer : null]}
              >
                <Text style={[styles.pillText, isDesktop && styles.pillTextDesktop, selected ? styles.pillTextActive : styles.pillTextInactive]}>{option.label}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.reportRow}>
        {reports.map((report) => {
          const selected = report.id === selectedReport;
          return (
            <Pressable
              key={report.id}
              onPress={() => onSelectReport(report.id)}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              accessibilityLabel={report.label}
              style={[styles.reportBtn, selected ? styles.reportBtnSelected : null, Platform.OS === 'web' ? styles.pointer : null]}
            >
              <Text style={[styles.reportLabel, selected ? styles.reportLabelSelected : null]} numberOfLines={3}>{report.label}</Text>
            </Pressable>
          );
        })}
      </View>

      <TrendingTable columns={columns} rows={rows} loading={loading} showSymbolLogo={showSymbolLogo} />

      <Pressable
        onPress={onViewMore}
        accessibilityRole="button"
        accessibilityLabel={viewMoreLabel}
        style={[styles.viewMoreBtn, Platform.OS === 'web' ? styles.pointer : null]}
      >
        <Text style={styles.viewMoreBtnText}>View More →</Text>
      </Pressable>
    </View>
  );
}

function pillActiveStyle(styles, tone) {
  if (tone === 'positive') return styles.pillPositive;
  if (tone === 'negative') return styles.pillNegative;
  return styles.pillAccent;
}

function KindMenu({ title, titleStyle, kind, onChange }) {
  const styles = useFluidStyles(createStyles);
  const anchorRef = useRef(null);
  const menuRef = useRef(null);
  const changeTimer = useRef(null);
  const [open, setOpen] = useState(false);
  const [anchor, setAnchor] = useState(null);

  useEffect(() => () => clearTimeout(changeTimer.current), []);

  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    if (!open || Platform.OS !== 'web' || typeof document === 'undefined') return undefined;
    const onPointerDown = (event) => {
      const target = event.target;
      if (nodeContains(menuRef.current, target) || nodeContains(anchorRef.current, target)) return;
      setOpen(false);
    };
    const timer = setTimeout(() => {
      document.addEventListener('pointerdown', onPointerDown, true);
    }, 0);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('pointerdown', onPointerDown, true);
    };
  }, [open]);

  const toggleMenu = useCallback(() => {
    if (open) {
      setOpen(false);
      return;
    }
    anchorRef.current?.measureInWindow((x, y, width, height) => {
      const menuWidth = Math.max(width, 148);
      const screenWidth = Dimensions.get('window').width;
      const left = Math.max(8, Math.min(x, screenWidth - menuWidth - 8));
      setAnchor({ left, top: y + height + 6, width: menuWidth });
      setOpen(true);
    });
  }, [open]);

  const selectKind = useCallback((next) => {
    setOpen(false);
    if (next === kind) return;
    clearTimeout(changeTimer.current);
    changeTimer.current = setTimeout(() => onChange(next), 0);
  }, [kind, onChange]);

  return (
    <>
      <View ref={anchorRef} collapsable={false} style={styles.titleSlot}>
        <Pressable
          onPress={toggleMenu}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel={`${title}. Choose Future or Option`}
          accessibilityState={{ expanded: open }}
          style={[styles.titleBtn, Platform.OS === 'web' ? styles.pointer : null]}
        >
          <Text style={titleStyle} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{title}</Text>
          <ChevronIcon size={16} color="#0F172A" direction={open ? 'up' : 'down'} />
        </Pressable>
      </View>
      <Modal visible={open} transparent animationType="none" statusBarTranslucent onRequestClose={close}>
        <View
          collapsable={false}
          onStartShouldSetResponder={() => true}
          onResponderRelease={close}
          onTouchEnd={close}
          {...(Platform.OS === 'web' ? { onClick: close } : null)}
          style={[styles.overlay, { width: Dimensions.get('screen').width, height: Dimensions.get('screen').height }]}
        >
          {anchor ? (
            <View
              ref={menuRef}
              collapsable={false}
              onTouchEnd={(event) => event.stopPropagation?.()}
              {...(Platform.OS === 'web' ? { onClick: (event) => event.stopPropagation() } : null)}
              style={[styles.menu, { left: anchor.left, top: anchor.top, width: anchor.width }]}
            >
              {KINDS.map((item) => {
                const selected = item.id === kind;
                return (
                  <Pressable
                    key={item.id}
                    onPress={() => selectKind(item.id)}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    style={[styles.menuItem, selected ? styles.menuItemActive : null, Platform.OS === 'web' ? styles.pointer : null]}
                  >
                    <Text style={[styles.menuText, selected ? styles.menuTextActive : null]}>{item.label}</Text>
                  </Pressable>
                );
              })}
            </View>
          ) : null}
        </View>
      </Modal>
    </>
  );
}

function nodeContains(node, target) {
  if (!node || !target || typeof node.contains !== 'function') return false;
  return node.contains(target);
}

export default memo(TrendingCard);

const createStyles = (f) => ({
  pointer: { cursor: 'pointer' },
  container: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 16, backgroundColor: '#FFFFFF' },
  desktopContainer: { paddingHorizontal: 0, paddingTop: 0, paddingBottom: 0 },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 12 },
  titleSlot: { flexShrink: 1, minWidth: 0 },
  titleBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, minWidth: 0 },
  title: { flexShrink: 1, fontSize: f(18), fontFamily: 'Inter_700Bold', color: '#0F172A' },
  titleDesktop: { fontSize: f(17, 23) },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 0 },
  pillBtn: { paddingHorizontal: 11, paddingVertical: 5, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  pillPositive: { backgroundColor: '#16A34A', borderWidth: 1, borderColor: '#16A34A' },
  pillNegative: { backgroundColor: '#DC2626', borderWidth: 1, borderColor: '#DC2626' },
  pillAccent: { backgroundColor: BLUE, borderWidth: 1, borderColor: BLUE },
  pillInactive: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0' },
  pillText: { fontSize: f(11.5), fontFamily: 'Inter_600SemiBold' },
  pillTextDesktop: { fontSize: f(11.5, 14) },
  pillTextActive: { color: '#FFFFFF' },
  pillTextInactive: { color: '#64748B', fontFamily: 'Inter_500Medium' },
  reportRow: { flexDirection: 'row', alignItems: 'stretch', gap: 8, marginBottom: 12 },
  reportBtn: { flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'center', paddingVertical: 8, paddingHorizontal: 4, borderRadius: 12, borderWidth: 1, borderColor: '#E2E8F0', backgroundColor: '#FFFFFF' },
  reportBtnSelected: { borderColor: BLUE, backgroundColor: '#F0F7FF' },
  reportLabel: { alignSelf: 'stretch', fontSize: f(10.5, 13), lineHeight: f(14, 17), fontFamily: 'Inter_500Medium', color: '#0F172A', textAlign: 'center' },
  reportLabelSelected: { fontFamily: 'Inter_600SemiBold', color: BLUE },
  viewMoreBtn: { marginTop: 14, paddingVertical: 12, borderRadius: 10, backgroundColor: '#EFF6FF', alignItems: 'center', justifyContent: 'center' },
  viewMoreBtnText: { fontSize: f(14, 16), fontFamily: 'Inter_600SemiBold', color: BLUE },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.01)' },
  menu: { position: 'absolute', backgroundColor: '#FFFFFF', borderRadius: 10, borderWidth: 1, borderColor: '#E2E8F0', paddingVertical: 4, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.08, shadowRadius: 10, elevation: 4 },
  menuItem: { paddingHorizontal: 14, paddingVertical: 10 },
  menuItemActive: { backgroundColor: '#F0F7FF' },
  menuText: { fontSize: f(14, 16), lineHeight: f(18, 20), fontFamily: 'Inter_500Medium', color: '#0F172A' },
  menuTextActive: { color: BLUE, fontFamily: 'Inter_600SemiBold' },
});
