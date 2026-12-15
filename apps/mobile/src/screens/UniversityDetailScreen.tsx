import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Linking,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { MobileApiClient } from '../services/mobile-client';
import { MOBILE_THEME } from '../theme/theme';

interface UniversityDetailScreenProps {
  client: MobileApiClient;
  universityIdOrSlug: string;
  onBack: () => void;
  onOpenCollege: (collegeIdOrSlug: string) => void;
  onSearchProgram: (programQuery: string) => void;
}

const DEFAULT_BANNER =
  'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?auto=format&fit=crop&w=1200&q=85';

const PAGE_SIZE = 10;

export function UniversityDetailScreen({
  client,
  universityIdOrSlug,
  onBack,
  onOpenCollege,
  onSearchProgram,
}: UniversityDetailScreenProps) {
  const [detail, setDetail] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeSubTab, setActiveSubTab] = useState<'programs' | 'colleges'>('programs');
  const [progQ, setProgQ] = useState('');
  const [progPage, setProgPage] = useState(1);
  const [colQ, setColQ] = useState('');
  const [colPage, setColPage] = useState(1);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    setProgQ('');
    setProgPage(1);
    setColQ('');
    setColPage(1);

    client
      .getUniversityDetail(universityIdOrSlug)
      .then((d) => {
        if (active) setDetail(d);
      })
      .catch((err: any) => {
        if (active) setError(err?.message || 'Failed to load university details.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [client, universityIdOrSlug]);

  useEffect(() => {
    setProgPage(1);
  }, [progQ]);

  useEffect(() => {
    setColPage(1);
  }, [colQ]);

  const programs: any[] = useMemo(
    () => (Array.isArray(detail?.programs) ? detail.programs : []),
    [detail],
  );
  const affiliatedColleges: any[] = useMemo(
    () => (Array.isArray(detail?.affiliatedColleges) ? detail.affiliatedColleges : []),
    [detail],
  );

  const filteredPrograms = useMemo(() => {
    const q = progQ.trim().toLowerCase();
    if (!q) return programs;
    return programs.filter((p) => {
      const hay = `${p.name || ''} ${p.code || ''} ${p.levelName || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [programs, progQ]);

  const filteredColleges = useMemo(() => {
    const q = colQ.trim().toLowerCase();
    if (!q) return affiliatedColleges;
    return affiliatedColleges.filter((c) => {
      const hay = `${c.name || ''} ${c.address || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [affiliatedColleges, colQ]);

  const progTotalPages = Math.max(1, Math.ceil(filteredPrograms.length / PAGE_SIZE));
  const pagedPrograms = useMemo(
    () => filteredPrograms.slice((progPage - 1) * PAGE_SIZE, progPage * PAGE_SIZE),
    [filteredPrograms, progPage],
  );

  const colTotalPages = Math.max(1, Math.ceil(filteredColleges.length / PAGE_SIZE));
  const pagedColleges = useMemo(
    () => filteredColleges.slice((colPage - 1) * PAGE_SIZE, colPage * PAGE_SIZE),
    [filteredColleges, colPage],
  );

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={MOBILE_THEME.colors.primary} size="large" />
      </View>
    );
  }

  if (error || !detail) {
    return (
      <View style={styles.content}>
        <TouchableOpacity style={styles.backBtn} onPress={onBack}>
          <Ionicons name="arrow-back" size={16} color={MOBILE_THEME.colors.primary} />
          <Text style={styles.backText}>Back</Text>
        </TouchableOpacity>
        <Text style={styles.errorText}>{error || 'University not found.'}</Text>
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.topActionRow}>
        <TouchableOpacity style={styles.backBtn} onPress={onBack}>
          <Ionicons name="arrow-back" size={16} color={MOBILE_THEME.colors.primary} />
          <Text style={styles.backText}>Back</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.shareChip}
          onPress={() =>
            void Share.share({
              title: detail.name,
              message: `${detail.name} — collegenepal://universities/${detail.slug || detail.id}`,
            })
          }
        >
          <Ionicons name="share-social-outline" size={15} color={MOBILE_THEME.colors.primary} />
          <Text style={styles.shareChipText}>Share</Text>
        </TouchableOpacity>
      </View>

      {detail._fromOfflineCache && (
        <View style={styles.offlineBanner}>
          <Text style={styles.offlineText}>Viewing offline cached university profile.</Text>
        </View>
      )}

      {/* Hero Banner */}
      <View style={styles.heroCard}>
        <Image
          source={{ uri: detail.bannerUrl || DEFAULT_BANNER }}
          style={styles.heroImage}
          resizeMode="cover"
        />
        <View style={styles.heroOverlay} />
        <View style={styles.heroBody}>
          {detail.establishedYear && (
            <Text style={styles.heroEyebrow}>Established {detail.establishedYear}</Text>
          )}
          <Text style={styles.heroTitle}>{detail.name}</Text>
          <Text style={styles.heroMeta}>
            {detail.address || detail.cityName || 'Nepal'} • {programs.length} Courses •{' '}
            {affiliatedColleges.length} Colleges
          </Text>
        </View>
      </View>

      {detail.description ? (
        <View style={styles.card}>
          <Text style={styles.bodyText}>{detail.description}</Text>
          {detail.website && (
            <TouchableOpacity
              style={styles.infoRow}
              onPress={() => {
                const url = /^https?:\/\//i.test(detail.website)
                  ? detail.website
                  : `https://${detail.website}`;
                void Linking.openURL(url).catch(() => undefined);
              }}
            >
              <Ionicons name="globe-outline" size={14} color={MOBILE_THEME.colors.primary} />
              <Text style={styles.infoLink}>{detail.website}</Text>
            </TouchableOpacity>
          )}
        </View>
      ) : null}

      {/* Segmented Switch */}
      <View style={styles.segmentRow}>
        <TouchableOpacity
          style={[styles.segmentBtn, activeSubTab === 'programs' && styles.segmentBtnActive]}
          onPress={() => setActiveSubTab('programs')}
        >
          <Ionicons
            name="book-outline"
            size={15}
            color={activeSubTab === 'programs' ? '#FFFFFF' : MOBILE_THEME.colors.textMuted}
          />
          <Text
            style={[
              styles.segmentText,
              activeSubTab === 'programs' && styles.segmentTextActive,
            ]}
          >
            Programs ({programs.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.segmentBtn, activeSubTab === 'colleges' && styles.segmentBtnActive]}
          onPress={() => setActiveSubTab('colleges')}
        >
          <Ionicons
            name="business-outline"
            size={15}
            color={activeSubTab === 'colleges' ? '#FFFFFF' : MOBILE_THEME.colors.textMuted}
          />
          <Text
            style={[
              styles.segmentText,
              activeSubTab === 'colleges' && styles.segmentTextActive,
            ]}
          >
            Colleges ({affiliatedColleges.length})
          </Text>
        </TouchableOpacity>
      </View>

      {activeSubTab === 'programs' ? (
        <View style={styles.card}>
          <View style={styles.searchWrap}>
            <Ionicons name="search-outline" size={15} color={MOBILE_THEME.colors.textMuted} />
            <TextInput
              value={progQ}
              onChangeText={setProgQ}
              placeholder="Search university courses..."
              placeholderTextColor={MOBILE_THEME.colors.textMuted}
              style={styles.searchInput}
            />
          </View>

          {pagedPrograms.length === 0 ? (
            <Text style={styles.bodyText}>No courses match your search.</Text>
          ) : (
            <View style={styles.listGap}>
              {pagedPrograms.map((prog) => (
                <TouchableOpacity
                  key={prog.id}
                  style={styles.listRow}
                  onPress={() => onSearchProgram(prog.code || prog.name)}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rowTitle}>
                      {prog.name} ({prog.code})
                    </Text>
                    <Text style={styles.rowMeta}>
                      {prog.levelName} • {prog.structureType} • {prog.durationUnits}{' '}
                      {prog.structureType === 'YEARLY' ? 'Years' : 'Semesters'}
                    </Text>
                  </View>
                  <Ionicons name="search" size={16} color={MOBILE_THEME.colors.primary} />
                </TouchableOpacity>
              ))}
            </View>
          )}

          {progTotalPages > 1 && (
            <View style={styles.pagerRow}>
              <TouchableOpacity
                disabled={progPage <= 1}
                onPress={() => setProgPage((p) => Math.max(1, p - 1))}
                style={[styles.pageBtn, progPage <= 1 && styles.disabledBtn]}
              >
                <Text style={styles.pageBtnText}>Prev</Text>
              </TouchableOpacity>
              <Text style={styles.pagerMeta}>
                Page {progPage} / {progTotalPages}
              </Text>
              <TouchableOpacity
                disabled={progPage >= progTotalPages}
                onPress={() => setProgPage((p) => p + 1)}
                style={[styles.pageBtn, progPage >= progTotalPages && styles.disabledBtn]}
              >
                <Text style={styles.pageBtnText}>Next</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      ) : (
        <View style={styles.card}>
          <View style={styles.searchWrap}>
            <Ionicons name="search-outline" size={15} color={MOBILE_THEME.colors.textMuted} />
            <TextInput
              value={colQ}
              onChangeText={setColQ}
              placeholder="Search affiliated colleges..."
              placeholderTextColor={MOBILE_THEME.colors.textMuted}
              style={styles.searchInput}
            />
          </View>

          {pagedColleges.length === 0 ? (
            <Text style={styles.bodyText}>No affiliated colleges match your search.</Text>
          ) : (
            <View style={styles.listGap}>
              {pagedColleges.map((col) => (
                <TouchableOpacity
                  key={col.id}
                  style={styles.listRow}
                  onPress={() => onOpenCollege(col.slug || col.id)}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rowTitle}>{col.name}</Text>
                    <Text style={styles.rowMeta}>
                      {col.address || 'Nepal'} • {col.offeringCount ?? 0} Programs
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={17} color={MOBILE_THEME.colors.primary} />
                </TouchableOpacity>
              ))}
            </View>
          )}

          {colTotalPages > 1 && (
            <View style={styles.pagerRow}>
              <TouchableOpacity
                disabled={colPage <= 1}
                onPress={() => setColPage((p) => Math.max(1, p - 1))}
                style={[styles.pageBtn, colPage <= 1 && styles.disabledBtn]}
              >
                <Text style={styles.pageBtnText}>Prev</Text>
              </TouchableOpacity>
              <Text style={styles.pagerMeta}>
                Page {colPage} / {colTotalPages}
              </Text>
              <TouchableOpacity
                disabled={colPage >= colTotalPages}
                onPress={() => setColPage((p) => p + 1)}
                style={[styles.pageBtn, colPage >= colTotalPages && styles.disabledBtn]}
              >
                <Text style={styles.pageBtnText}>Next</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  content: { padding: 16, paddingBottom: 32, gap: 12 },
  topActionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  backBtn: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  backText: { color: MOBILE_THEME.colors.primary, fontWeight: '700', fontSize: 13 },
  shareChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.accentBorder,
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  shareChipText: { fontSize: 12, fontWeight: '700', color: MOBILE_THEME.colors.primary },
  errorText: { color: MOBILE_THEME.colors.danger, fontSize: 13 },
  offlineBanner: {
    backgroundColor: '#FEF3C7',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  offlineText: { color: '#92400E', fontSize: 12, fontWeight: '600' },
  heroCard: {
    height: 185,
    borderRadius: 18,
    overflow: 'hidden',
    justifyContent: 'flex-end',
  },
  heroImage: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  heroOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.56)',
  },
  heroBody: { padding: 16, gap: 3 },
  heroEyebrow: { color: '#93C5FD', fontSize: 11, fontWeight: '700' },
  heroTitle: { color: '#FFFFFF', fontSize: 19, fontWeight: '800' },
  heroMeta: { color: '#DBEAFE', fontSize: 12 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.accentBorder,
    padding: 14,
    gap: 10,
  },
  bodyText: { fontSize: 12, color: MOBILE_THEME.colors.textMuted, lineHeight: 18 },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  infoText: { fontSize: 12, color: MOBILE_THEME.colors.text },
  infoLink: { fontSize: 12, color: MOBILE_THEME.colors.primary, fontWeight: '600' },
  segmentRow: {
    flexDirection: 'row',
    gap: 8,
  },
  segmentBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.accentBorder,
  },
  segmentBtnActive: {
    backgroundColor: MOBILE_THEME.colors.primary,
    borderColor: MOBILE_THEME.colors.primary,
  },
  segmentText: { fontSize: 12, fontWeight: '700', color: MOBILE_THEME.colors.textMuted },
  segmentTextActive: { color: '#FFFFFF' },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: MOBILE_THEME.colors.canvas,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.hairline,
    paddingHorizontal: 10,
  },
  searchInput: { flex: 1, paddingVertical: 8, fontSize: 12, color: MOBILE_THEME.colors.text },
  listGap: { gap: 8 },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.hairline,
    borderRadius: 12,
    padding: 12,
  },
  rowTitle: { fontSize: 13, fontWeight: '700', color: MOBILE_THEME.colors.text },
  rowMeta: { fontSize: 11, color: MOBILE_THEME.colors.textMuted, marginTop: 2 },
  pagerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 4,
  },
  pageBtn: {
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.accentBorder,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: '#FFFFFF',
  },
  disabledBtn: { opacity: 0.4 },
  pageBtnText: { fontSize: 12, fontWeight: '700', color: MOBILE_THEME.colors.text },
  pagerMeta: { fontSize: 11, color: MOBILE_THEME.colors.textMuted, fontWeight: '600' },
});
