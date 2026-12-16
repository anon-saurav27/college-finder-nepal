import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { NEPAL_PROVINCE_DISTRICTS } from '@collegenepal/shared';
import { MobileApiClient } from '../services/mobile-client';
import { MOBILE_THEME } from '../theme/theme';

interface CampusMapScreenProps {
  client: MobileApiClient;
  onBack: () => void;
  onOpenCollege: (collegeIdOrSlug: string) => void;
}

const PROVINCES = ['All', ...Object.keys(NEPAL_PROVINCE_DISTRICTS)];
const NEPAL_BOUNDS = { minLat: 26.35, maxLat: 30.45, minLng: 80.05, maxLng: 88.2 };
const PAGE_SIZE = 10;

function projectPin(lat: number, lng: number) {
  const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
  const xRatio =
    (clamp(lng, NEPAL_BOUNDS.minLng, NEPAL_BOUNDS.maxLng) - NEPAL_BOUNDS.minLng) /
    (NEPAL_BOUNDS.maxLng - NEPAL_BOUNDS.minLng);
  const yRatio =
    1 -
    (clamp(lat, NEPAL_BOUNDS.minLat, NEPAL_BOUNDS.maxLat) - NEPAL_BOUNDS.minLat) /
      (NEPAL_BOUNDS.maxLat - NEPAL_BOUNDS.minLat);
  return {
    leftPct: clamp(xRatio * 88 + 4, 4, 92),
    topPct: clamp(yRatio * 80 + 8, 8, 86),
  };
}

export function CampusMapScreen({ client, onBack, onOpenCollege }: CampusMapScreenProps) {
  const [q, setQ] = useState('');
  const [province, setProvince] = useState('All');
  const [hostelOnly, setHostelOnly] = useState(false);
  const [pins, setPins] = useState<any[]>([]);
  const [totalMatched, setTotalMatched] = useState(0);
  const [selectedPin, setSelectedPin] = useState<any | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);

  const loadPins = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await client.getMapColleges({
        q: q.trim() || undefined,
        province: province !== 'All' ? province : undefined,
        hostelAvailable: hostelOnly || undefined,
      });
      const rows = Array.isArray(res?.data) ? res.data : [];
      setPins(rows);
      setTotalMatched(res?.totalMatched ?? rows.length);
      setPage(1);
      setSelectedPin((prev: any) => (prev ? rows.find((r: any) => r.id === prev.id) || rows[0] || null : rows[0] || null));
    } catch (err: any) {
      setError(err?.message || 'Unable to load campus coordinates.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadPins();
    }, 220);
    return () => clearTimeout(timer);
  }, [q, province, hostelOnly]);

  const totalPages = Math.max(1, Math.ceil(pins.length / PAGE_SIZE));
  const pagedPins = useMemo(
    () => pins.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [pins, page],
  );

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={loading} onRefresh={() => void loadPins()} tintColor={MOBILE_THEME.colors.primary} />
      }
    >
      <View style={styles.topRow}>
        <TouchableOpacity style={styles.backBtn} onPress={onBack}>
          <Ionicons name="arrow-back" size={14} color={MOBILE_THEME.colors.primary} />
          <Text style={styles.backText}>Back</Text>
        </TouchableOpacity>
        <Text style={styles.pageTitle}>Nepal Campus Map ({totalMatched})</Text>
      </View>

      <View style={styles.searchWrap}>
        <Ionicons name="search-outline" size={16} color={MOBILE_THEME.colors.textMuted} />
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder="Search WhiteHouse, Pulchowk, city, or university..."
          placeholderTextColor={MOBILE_THEME.colors.textMuted}
          style={styles.searchInput}
        />
        {!!q && (
          <TouchableOpacity onPress={() => setQ('')}>
            <Ionicons name="close-circle" size={16} color={MOBILE_THEME.colors.textMuted} />
          </TouchableOpacity>
        )}
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipScroll}>
        {PROVINCES.map((prov) => {
          const active = province === prov;
          return (
            <TouchableOpacity
              key={prov}
              style={[styles.chip, active && styles.chipActive]}
              onPress={() => setProvince(prov)}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>
                {prov === 'All' ? 'All Provinces' : prov.replace(' Province', '')}
              </Text>
            </TouchableOpacity>
          );
        })}
        <TouchableOpacity
          style={[styles.chip, hostelOnly && styles.chipActive]}
          onPress={() => setHostelOnly((v) => !v)}
        >
          <Text style={[styles.chipText, hostelOnly && styles.chipTextActive]}>Hostel Only</Text>
        </TouchableOpacity>
      </ScrollView>

      {error && <Text style={styles.errorText}>{error}</Text>}

      {/* Proportional Nepal Geo-Pin Canvas */}
      <View style={styles.mapCard}>
        <View style={styles.mapCanvas}>
          <Text style={styles.mapWatermark}>NEPAL GEO-MAP ({Math.min(60, pins.length)} pins shown)</Text>
          <View style={styles.gridLineH} />
          <View style={styles.gridLineV} />
          {pins.slice(0, 60).map((pin) => {
            const pos = projectPin(Number(pin.latitude), Number(pin.longitude));
            const isSelected = selectedPin?.id === pin.id;
            return (
              <TouchableOpacity
                key={pin.id}
                onPress={() => setSelectedPin(pin)}
                accessibilityLabel={pin.name}
                style={[
                  styles.pinDotWrap,
                  { left: `${pos.leftPct}%`, top: `${pos.topPct}%` },
                ]}
              >
                <Ionicons
                  name="location"
                  size={isSelected ? 24 : 16}
                  color={isSelected ? '#DC2626' : MOBILE_THEME.colors.primary}
                />
              </TouchableOpacity>
            );
          })}
          {loading && (
            <ActivityIndicator
              color={MOBILE_THEME.colors.primary}
              style={styles.mapSpinner}
            />
          )}
        </View>

        {selectedPin && (
          <View style={styles.calloutCard}>
            <Text style={styles.calloutTitle}>{selectedPin.name}</Text>
            <Text style={styles.calloutMeta}>
              {selectedPin.universityName} • {selectedPin.address || selectedPin.cityName || 'Nepal'}
              {selectedPin.provinceName ? ` (${selectedPin.provinceName})` : ''}
            </Text>
            <Text style={styles.coordText}>
              GPS: {Number(selectedPin.latitude).toFixed(4)}, {Number(selectedPin.longitude).toFixed(4)} •{' '}
              {selectedPin.offeringCount ?? 0} Programs
            </Text>
            <View style={styles.calloutActions}>
              <TouchableOpacity
                style={styles.primaryBtn}
                onPress={() => onOpenCollege(selectedPin.slug || selectedPin.id)}
              >
                <Text style={styles.primaryBtnText}>View College</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.secondaryBtn}
                onPress={() =>
                  void Linking.openURL(
                    `https://www.google.com/maps/search/?api=1&query=${selectedPin.latitude},${selectedPin.longitude}`,
                  ).catch(() => undefined)
                }
              >
                <Ionicons name="navigate-outline" size={14} color={MOBILE_THEME.colors.primary} />
                <Text style={styles.secondaryBtnText}>Google Maps</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </View>

      {/* Listed Campuses */}
      <Text style={styles.sectionTitle}>Mapped Campuses ({pins.length})</Text>
      {pagedPins.map((pin) => (
        <TouchableOpacity
          key={pin.id}
          style={[styles.rowCard, selectedPin?.id === pin.id && styles.rowCardSelected]}
          onPress={() => onOpenCollege(pin.slug || pin.id)}
        >
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>{pin.name}</Text>
            <Text style={styles.rowMeta}>
              {pin.address || pin.cityName || 'Nepal'} • {pin.universityName}
            </Text>
            <Text style={styles.coordText}>
              {pin.offeringCount ?? 0} Programs {pin.hasHostel ? '• Hostel Available' : ''}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={17} color={MOBILE_THEME.colors.primary} />
        </TouchableOpacity>
      ))}

      {totalPages > 1 && (
        <View style={styles.pagerRow}>
          <TouchableOpacity
            disabled={page <= 1}
            onPress={() => setPage((p) => Math.max(1, p - 1))}
            style={[styles.pageBtn, page <= 1 && styles.disabledBtn]}
          >
            <Text style={styles.pageBtnText}>Prev</Text>
          </TouchableOpacity>
          <Text style={styles.rowMeta}>
            Page {page} / {totalPages}
          </Text>
          <TouchableOpacity
            disabled={page >= totalPages}
            onPress={() => setPage((p) => p + 1)}
            style={[styles.pageBtn, page >= totalPages && styles.disabledBtn]}
          >
            <Text style={styles.pageBtnText}>Next</Text>
          </TouchableOpacity>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: 16, paddingBottom: 32, gap: 12 },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.accentBorder,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  backText: { fontSize: 12, fontWeight: '700', color: MOBILE_THEME.colors.primary },
  pageTitle: { fontSize: 16, fontWeight: '800', color: MOBILE_THEME.colors.text, flex: 1 },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.accentBorder,
    borderRadius: 12,
    paddingHorizontal: 12,
  },
  searchInput: { flex: 1, paddingVertical: 10, fontSize: 13, color: MOBILE_THEME.colors.text },
  chipScroll: { flexGrow: 0 },
  chip: {
    marginRight: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.accentBorder,
  },
  chipActive: { backgroundColor: MOBILE_THEME.colors.primary, borderColor: MOBILE_THEME.colors.primary },
  chipText: { fontSize: 12, fontWeight: '700', color: MOBILE_THEME.colors.text },
  chipTextActive: { color: '#FFFFFF' },
  errorText: { fontSize: 12, color: MOBILE_THEME.colors.danger },
  mapCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.accentBorder,
    overflow: 'hidden',
  },
  mapCanvas: {
    height: 220,
    backgroundColor: '#EFF6FF',
    position: 'relative',
  },
  mapWatermark: {
    position: 'absolute',
    top: 8,
    left: 10,
    fontSize: 10,
    fontWeight: '800',
    color: '#64748B',
  },
  gridLineH: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: '50%',
    height: 1,
    backgroundColor: '#DBEAFE',
  },
  gridLineV: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: '50%',
    width: 1,
    backgroundColor: '#DBEAFE',
  },
  pinDotWrap: { position: 'absolute', marginLeft: -10, marginTop: -20 },
  mapSpinner: { position: 'absolute', right: 12, top: 8 },
  calloutCard: {
    padding: 12,
    borderTopWidth: 1,
    borderTopColor: MOBILE_THEME.colors.accentBorder,
    gap: 5,
  },
  calloutTitle: { fontSize: 14, fontWeight: '800', color: MOBILE_THEME.colors.text },
  calloutMeta: { fontSize: 12, color: MOBILE_THEME.colors.textMuted },
  coordText: { fontSize: 11, fontWeight: '600', color: MOBILE_THEME.colors.primary },
  calloutActions: { flexDirection: 'row', gap: 8, marginTop: 4 },
  primaryBtn: {
    flex: 1,
    backgroundColor: MOBILE_THEME.colors.primary,
    borderRadius: 10,
    paddingVertical: 9,
    alignItems: 'center',
  },
  primaryBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 12 },
  secondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: MOBILE_THEME.colors.accentBg,
    borderRadius: 10,
    paddingVertical: 9,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.accentBorder,
  },
  secondaryBtnText: { color: MOBILE_THEME.colors.primary, fontWeight: '700', fontSize: 12 },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: MOBILE_THEME.colors.text },
  rowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.accentBorder,
  },
  rowCardSelected: { borderColor: MOBILE_THEME.colors.primary, backgroundColor: '#F8FAFC' },
  rowTitle: { fontSize: 13, fontWeight: '700', color: MOBILE_THEME.colors.text },
  rowMeta: { fontSize: 12, color: MOBILE_THEME.colors.textMuted },
  pagerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  pageBtn: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.accentBorder,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  disabledBtn: { opacity: 0.4 },
  pageBtnText: { fontSize: 12, fontWeight: '700', color: MOBILE_THEME.colors.text },
});
