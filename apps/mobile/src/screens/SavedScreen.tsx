import { CollegeLibrary } from './CollegeDiscovery';
import React, { useEffect, useState } from 'react';
import { RefreshControl, ScrollView, Share, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { MobileApiClient } from '../services/mobile-client';
import { MOBILE_THEME, formatFee } from '../theme/theme';

interface SavedScreenProps {
  client: MobileApiClient;
  savedIds: string[];
  onToggleFavorite: (id: string) => void;
  compareIds?: string[];
  onToggleCompare?: (id: string) => void;
  onOpenCompareCourses?: () => void;
  onOpenOffering: (id: string) => void;
  onOpenCollege?: (idOrSlug: string) => void;
  onOpenUniversity?: (idOrSlug: string) => void;
}

export function SavedScreen({
  client,
  savedIds,
  onToggleFavorite,
  compareIds = [],
  onToggleCompare,
  onOpenCompareCourses,
  onOpenOffering,
  onOpenCollege,
  onOpenUniversity,
}: SavedScreenProps) {
  const [hydrated, setHydrated] = useState<any[]>([]);
  const [compareAnalysis, setCompareAnalysis] = useState<any>(null);
  const [refreshTick, setRefreshTick] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const cachedItems = client.offlineCache.listAllViewed();

  const effectiveCompareList = compareIds.length > 0 ? compareIds : savedIds;

  useEffect(() => {
    const compareSlice = effectiveCompareList.slice(0, 3);
    if (compareSlice.length === 0) {
      setHydrated([]);
      setCompareAnalysis(null);
      setRefreshing(false);
      return;
    }

    let active = true;
    client
      .compareOfferings(compareSlice)
      .then((res) => {
        if (!active) return;
        const items = Array.isArray(res?.items) ? res.items : [];
        setHydrated(items);
        setCompareAnalysis(res?.analysis ?? null);
      })
      .catch(() => {
        if (!active) return;
        const fromCache = compareSlice
          .map((id) => client.offlineCache.getViewedItem('offering', id))
          .filter(Boolean);
        setHydrated(fromCache);
        setCompareAnalysis(null);
      })
      .finally(() => {
        if (active) setRefreshing(false);
      });

    return () => {
      active = false;
    };
  }, [client, effectiveCompareList, refreshTick]);

  const hydratedMap = new Map(hydrated.map((item) => [item.id, item]));

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            setRefreshTick((t) => t + 1);
          }}
          tintColor={MOBILE_THEME.colors.primary}
        />
      }
    >
      <CollegeLibrary client={client} refreshTick={refreshTick} onOpen={slug => onOpenCollege?.(slug)} />
      <Text style={styles.sectionTitle}>Saved courses ({savedIds.length})</Text>
      {savedIds.length === 0 ? (
        <Text style={styles.muted}>No saved offerings yet. Tap Save from Search.</Text>
      ) : (
        savedIds.map((id) => {
          const detail = hydratedMap.get(id) || client.offlineCache.getViewedItem('offering', id);
          return (
            <View key={id} style={styles.cardRow}>
              <View style={styles.cardInfo}>
                <Text style={styles.cardTitle} numberOfLines={1}>
                  {detail?.program?.name || id}
                </Text>
                <Text style={styles.muted} numberOfLines={1}>
                  {detail?.college?.name
                    ? `${detail.college.name} • ${formatFee(detail.feeStructure?.totalEstimatedFee)}`
                    : 'Saved offering'}
                </Text>
              </View>
              <View style={styles.btnRow}>
                {onToggleCompare && (
                  <TouchableOpacity onPress={() => onToggleCompare(id)}>
                    <Text style={styles.openText}>
                      {compareIds.includes(id) ? 'Comparing ✓' : 'Compare'}
                    </Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity onPress={() => onOpenOffering(id)}>
                  <Text style={styles.openText}>Open</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => onToggleFavorite(id)}>
                  <Text style={styles.removeText}>Remove</Text>
                </TouchableOpacity>
              </View>
            </View>
          );
        })
      )}

      {hydrated.length >= 2 && (
        <View style={styles.compareSection}>
          <View style={styles.compareHeaderRow}>
            <Text style={styles.sectionTitle}>Compare Courses ({hydrated.length})</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              {onOpenCompareCourses && (
                <TouchableOpacity style={styles.shareCompareBtn} onPress={onOpenCompareCourses}>
                  <Ionicons name="git-compare-outline" size={14} color={MOBILE_THEME.colors.primary} />
                  <Text style={styles.shareCompareText}>Full Table</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity
                style={styles.shareCompareBtn}
                onPress={() => {
                  const names = hydrated
                    .map((h) => `${h.program?.name || 'Course'} at ${h.college?.name || 'College'}`)
                    .join(' vs ');
                  void Share.share({
                    title: 'Compare Courses in Nepal',
                    message: `${names}\ncollegenepal://compare`,
                  });
                }}
              >
                <Ionicons name="share-social-outline" size={14} color={MOBILE_THEME.colors.primary} />
                <Text style={styles.shareCompareText}>Share</Text>
              </TouchableOpacity>
            </View>
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {hydrated.map((off) => {
              const metrics = compareAnalysis?.itemMetrics?.[off.id];
              const isBestValue = compareAnalysis?.bestValueId === off.id;
              const isLowestFee = compareAnalysis?.lowestFeeId === off.id;
              const isLowestNet = compareAnalysis?.lowestNetFeeId === off.id;
              const isTopSch = compareAnalysis?.highestScholarshipId === off.id;
              const isMostSeats = compareAnalysis?.mostSeatsId === off.id;
              return (
                <TouchableOpacity
                  key={off.id}
                  style={styles.compareCol}
                  onPress={() => onOpenOffering(off.id)}
                >
                  {metrics && (
                    <View style={[styles.valuePill, isBestValue && styles.valuePillWinner]}>
                      <Text
                        style={[styles.valuePillText, isBestValue && styles.valuePillTextWinner]}
                      >
                        {isBestValue
                          ? `Best Value • ${metrics.valueScore}/100`
                          : `Value ${metrics.valueScore}/100`}
                      </Text>
                    </View>
                  )}
                  <Text style={styles.muted} numberOfLines={1}>
                    {off.university?.name || 'University'}
                  </Text>
                  <Text style={styles.compareProg} numberOfLines={2}>
                    {off.program?.name}
                  </Text>
                  <Text style={styles.muted} numberOfLines={1}>
                    {off.college?.name}
                  </Text>
                  <View style={styles.compareMetric}>
                    <Text style={styles.metricLabel}>Level, Structure &amp; Credits</Text>
                    <Text style={styles.metricVal}>
                      {off.program?.levelName} • {off.program?.structureType} ({off.program?.durationUnits || off.program?.durationYears || '—'}{' '}
                      {off.program?.structureType === 'YEARLY' ? 'Yrs' : 'Sem'}) • {off.program?.totalCreditHours ?? 0} Cr
                    </Text>
                  </View>
                  <View style={styles.compareMetric}>
                    <Text style={styles.metricLabel}>
                      Total Fee {isLowestFee ? '(Lowest Tuition)' : ''}
                    </Text>
                    <Text style={styles.metricVal}>
                      {formatFee(off.feeStructure?.totalEstimatedFee)}
                    </Text>
                    <Text style={styles.muted}>
                      Adm: {formatFee(off.feeStructure?.admissionFee)} | Term: {formatFee(off.feeStructure?.tuitionPerTerm)}
                    </Text>
                  </View>
                  <View style={styles.compareMetric}>
                    <Text style={styles.metricLabel}>
                      Est. Net Fee {isLowestNet ? '(Lowest Net Cost)' : ''}
                    </Text>
                    <Text style={[styles.metricVal, isLowestNet && styles.lowestNetText]}>
                      {metrics && metrics.bestNetFeeNpr > 0
                        ? formatFee(metrics.bestNetFeeNpr)
                        : formatFee(off.feeStructure?.totalEstimatedFee)}
                    </Text>
                  </View>
                  <View style={styles.compareMetric}>
                    <Text style={styles.metricLabel}>
                      Scholarships {isTopSch ? '(Top Scholarship)' : ''}
                    </Text>
                    <Text style={styles.metricVal}>
                      {Array.isArray(off.scholarships) && off.scholarships.length > 0
                        ? `${off.scholarships[0].title} (Up to ${off.scholarships[0].percentage}%)`
                        : 'None listed'}
                    </Text>
                  </View>
                  <View style={styles.compareMetric}>
                    <Text style={styles.metricLabel}>
                      Seats &amp; Intake {isMostSeats ? '(Most Seats)' : ''}
                    </Text>
                    <Text style={styles.metricVal}>
                      {off.seats ?? 0} seats
                      {Array.isArray(off.intakeMonths) && off.intakeMonths.length > 0
                        ? ` • ${off.intakeMonths.join(', ')}`
                        : ''}
                    </Text>
                  </View>
                  <View style={styles.compareMetric}>
                    <Text style={styles.metricLabel}>Entrance &amp; Min GPA</Text>
                    <Text style={styles.metricVal}>
                      {off.entranceExam || 'University Entrance'} (Min GPA: {off.minGpa ?? '—'})
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      )}

      <Text style={styles.sectionTitle}>Offline Cached ({cachedItems.length})</Text>
      {cachedItems.length === 0 ? (
        <Text style={styles.muted}>View any course, college, or university detail to cache it offline.</Text>
      ) : (
        cachedItems.map((item: any, idx: number) => {
          const isUni = Array.isArray(item.affiliatedColleges) || Array.isArray(item.programs);
          const isOffering = Boolean(item.program?.name);
          const subtitle = isOffering
            ? item.college?.name || 'Cached Course'
            : isUni
              ? `${item.programs?.length ?? 0} Programs • ${item.affiliatedColleges?.length ?? 0} Colleges`
              : item.universityName || 'Cached College';
          const handleOpenCached = () => {
            if (isOffering) {
              onOpenOffering(item.id);
            } else if (isUni) {
              onOpenUniversity?.(item.slug || item.id);
            } else {
              onOpenCollege?.(item.slug || item.id);
            }
          };
          return (
            <TouchableOpacity key={item.id || idx} style={styles.cardRow} onPress={handleOpenCached}>
              <View style={styles.cardInfo}>
                <Text style={styles.cardTitle} numberOfLines={1}>
                  {item.program?.name || item.name}
                </Text>
                <Text style={styles.muted} numberOfLines={1}>
                  {subtitle}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={MOBILE_THEME.colors.primary} />
            </TouchableOpacity>
          );
        })
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 32, gap: 10 },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: MOBILE_THEME.colors.text, marginTop: 4 },
  muted: { fontSize: 12, color: MOBILE_THEME.colors.textMuted },
  cardRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.accentBorder,
    gap: 8,
  },
  cardInfo: { flex: 1, gap: 2 },
  btnRow: { flexDirection: 'row', gap: 12 },
  openText: { fontSize: 12, fontWeight: '700', color: MOBILE_THEME.colors.primary },
  removeText: { fontSize: 12, fontWeight: '700', color: MOBILE_THEME.colors.danger },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.accentBorder,
  },
  cardTitle: { fontSize: 14, fontWeight: '700', color: MOBILE_THEME.colors.text },
  compareSection: { marginTop: 6, gap: 8 },
  compareHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  shareCompareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.accentBorder,
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  shareCompareText: { fontSize: 11, fontWeight: '700', color: MOBILE_THEME.colors.primary },
  valuePill: {
    alignSelf: 'flex-start',
    borderRadius: 999,
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  valuePillWinner: { backgroundColor: '#059669' },
  valuePillText: { fontSize: 10, fontWeight: '700', color: '#334155' },
  valuePillTextWinner: { color: '#FFFFFF' },
  lowestNetText: { color: MOBILE_THEME.colors.primary },
  compareCol: {
    width: 210,
    marginRight: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.accentBorder,
    gap: 6,
  },
  compareProg: { fontSize: 13, fontWeight: '800', color: MOBILE_THEME.colors.primary },
  compareMetric: {
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 5,
  },
  metricLabel: { fontSize: 10, fontWeight: '600', color: MOBILE_THEME.colors.textMuted },
  metricVal: { fontSize: 12, fontWeight: '700', color: MOBILE_THEME.colors.text },
});
