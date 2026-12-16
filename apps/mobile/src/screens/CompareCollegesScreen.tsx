import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ComparedCollege, MobileApiClient } from '../services/mobile-client';
import { MOBILE_THEME, formatFee } from '../theme/theme';

interface CompareCollegesScreenProps {
  client: MobileApiClient;
  selectedColleges: { slug: string; name: string }[];
  onToggleCollege: (choice: { slug: string; name: string }) => void;
  onClearAll: () => void;
  onOpenCollege: (slug: string) => void;
  onBrowseColleges: () => void;
  onSwitchToCourses: () => void;
  courseCount: number;
  onBack: () => void;
}

const CRITERIA_COL_W = 136;
const ITEM_COL_W = 228;

export function CompareCollegesScreen({
  client,
  selectedColleges,
  onToggleCollege,
  onClearAll,
  onOpenCollege,
  onBrowseColleges,
  onSwitchToCourses,
  courseCount,
  onBack,
}: CompareCollegesScreenProps) {
  const [data, setData] = useState<ComparedCollege[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [pickerQ, setPickerQ] = useState('');
  const [pickerResults, setPickerResults] = useState<{ slug: string; name: string }[]>([]);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      client
        .getColleges(1, 8, pickerQ.trim() || undefined)
        .then((res) => {
          if (active && Array.isArray(res?.data)) {
            setPickerResults(res.data.map((c: any) => ({ slug: c.slug, name: c.name })));
          }
        })
        .catch(() => undefined);
    }, 200);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [client, pickerQ]);

  const loadComparison = useCallback(async () => {
    const slugs = selectedColleges.map((c) => c.slug).filter(Boolean).slice(0, 4);
    if (slugs.length < 2) {
      setData([]);
      setError('');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const rows = await client.compareColleges(slugs);
      setData(Array.isArray(rows) ? rows : []);
    } catch (err: any) {
      setError(err?.message || 'Unable to load college comparison.');
    } finally {
      setLoading(false);
    }
  }, [client, selectedColleges]);

  useEffect(() => {
    void loadComparison();
  }, [loadComparison]);

  const highlights = useMemo(() => {
    if (data.length < 2) return null;
    const positiveFees = data
      .map((c) => Number(c.minEstimatedFee || 0))
      .filter((n) => n > 0);
    const maxFee = Math.max(1, ...positiveFees);
    const maxPrograms = Math.max(
      1,
      ...data.map((c) => Number(c.offeringCount ?? c.offerings.length ?? 0)),
    );

    const collegeScores: Record<string, number> = {};
    for (const c of data) {
      const minFee = Number(c.minEstimatedFee || 0);
      const affordScore =
        minFee > 0 ? Math.round(35 * (1 - minFee / (maxFee * 1.2))) : 18;
      const schScore = Math.round(
        (Math.min(100, Number(c.maxScholarshipPct || 0)) / 100) * 20,
      );
      const progCount = Number(c.offeringCount ?? c.offerings.length ?? 0);
      const progScore = Math.round((progCount / maxPrograms) * 15);
      const hostelScore = c.hostel?.isAvailable ? 10 : 0;
      const facScore = Math.min(
        10,
        (Array.isArray(c.facilities) ? c.facilities.length : 0) * 2,
      );
      const ratingScore =
        Number(c.ratingAverage || 0) > 0
          ? Math.round((Number(c.ratingAverage) / 5) * 10)
          : 4;
      collegeScores[c.slug] = Math.min(
        99,
        Math.max(20, affordScore + schScore + progScore + hostelScore + facScore + ratingScore),
      );
    }

    const bestValueSlug =
      [...data].sort((a, b) => collegeScores[b.slug] - collegeScores[a.slug])[0]?.slug || null;

    const byPrograms = [...data].sort(
      (a, b) => (b.offeringCount ?? b.offerings.length) - (a.offeringCount ?? a.offerings.length),
    );
    const withFee = data.filter((c) => typeof c.minEstimatedFee === 'number' && c.minEstimatedFee > 0);
    const byFee = [...withFee].sort((a, b) => Number(a.minEstimatedFee) - Number(b.minEstimatedFee));
    const withSch = data.filter((c) => (c.maxScholarshipPct ?? 0) > 0);
    const bySch = [...withSch].sort((a, b) => (b.maxScholarshipPct ?? 0) - (a.maxScholarshipPct ?? 0));
    const withRating = data.filter((c) => (c.ratingAverage ?? 0) > 0);
    const byRating = [...withRating].sort((a, b) => (b.ratingAverage ?? 0) - (a.ratingAverage ?? 0));

    const mostProgramsSlug =
      (byPrograms[0]?.offeringCount ?? byPrograms[0]?.offerings.length ?? 0) > 0
        ? byPrograms[0].slug
        : null;
    const lowestFeeSlug = byFee[0]?.slug || null;
    const topScholarshipSlug = bySch[0]?.slug || null;
    const highestRatedSlug = byRating[0]?.slug || null;

    const parts: string[] = [];
    if (bestValueSlug) {
      const winner = data.find((c) => c.slug === bestValueSlug);
      if (winner) {
        parts.push(`${winner.name} ranks highest overall (${collegeScores[bestValueSlug]}/100 Value Score)`);
      }
    }
    if (lowestFeeSlug) {
      parts.push(`${byFee[0].name} starts at ${formatFee(byFee[0].minEstimatedFee)}`);
    }
    if (topScholarshipSlug) {
      parts.push(`${bySch[0].name} up to ${bySch[0].maxScholarshipPct}% scholarships`);
    }
    return {
      collegeScores,
      bestValueSlug,
      mostProgramsSlug,
      lowestFeeSlug,
      topScholarshipSlug,
      highestRatedSlug,
      summary: parts.join(' • ') || 'Side-by-side comparison ready.',
    };
  }, [data]);

  const tableWidth = CRITERIA_COL_W + Math.max(1, data.length) * ITEM_COL_W;

  const handleShare = () => {
    if (data.length < 2) return;
    const names = data.map((c) => c.name).join(' vs ');
    void Share.share({
      title: 'Compare Colleges in Nepal',
      message: `${names}\ncollegenepal://compare/colleges`,
    });
  };

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={loading}
          onRefresh={() => void loadComparison()}
          tintColor={MOBILE_THEME.colors.primary}
        />
      }
    >
      <View style={styles.topRow}>
        <TouchableOpacity style={styles.backBtn} onPress={onBack}>
          <Ionicons name="arrow-back" size={14} color={MOBILE_THEME.colors.primary} />
          <Text style={styles.backText}>Back</Text>
        </TouchableOpacity>
        {selectedColleges.length > 0 && (
          <View style={styles.headerActions}>
            {data.length >= 2 && (
              <TouchableOpacity style={styles.chipBtn} onPress={handleShare}>
                <Ionicons name="share-social-outline" size={14} color={MOBILE_THEME.colors.primary} />
                <Text style={styles.chipBtnText}>Share</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity style={styles.clearBtn} onPress={onClearAll}>
              <Ionicons name="trash-outline" size={14} color={MOBILE_THEME.colors.danger} />
              <Text style={styles.clearBtnText}>Clear All</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      {/* Unified Switcher */}
      <View style={styles.switcherRow}>
        <TouchableOpacity style={styles.switchBtn} onPress={onSwitchToCourses}>
          <Text style={styles.switchBtnText}>
            Compare Courses{courseCount > 0 ? ` (${courseCount}/3)` : ''}
          </Text>
        </TouchableOpacity>
        <View style={[styles.switchBtn, styles.switchBtnActive]}>
          <Text style={[styles.switchBtnText, styles.switchBtnTextActive]}>
            Compare Colleges{selectedColleges.length > 0 ? ` (${selectedColleges.length}/4)` : ''}
          </Text>
        </View>
      </View>

      <View>
        <Text style={styles.eyebrow}>SIDE-BY-SIDE COMPARISON (2 TO 4 CAMPUSES)</Text>
        <Text style={styles.pageTitle}>Compare Colleges in Nepal</Text>
      </View>

      {/* Quick College Selector */}
      <View style={styles.pickerCard}>
        <Text style={styles.pickerTitle}>
          Selected Colleges ({selectedColleges.length}/4) — Pick 2 to 4 campuses
        </Text>
        <TextInput
          value={pickerQ}
          onChangeText={setPickerQ}
          placeholder="Search colleges to add (e.g. WhiteHouse, Xavier, KCC)..."
          placeholderTextColor={MOBILE_THEME.colors.textMuted}
          style={styles.pickerInput}
        />
        {selectedColleges.length > 0 && (
          <View style={styles.chipWrap}>
            {selectedColleges.map((c) => (
              <TouchableOpacity
                key={c.slug}
                onPress={() => onToggleCollege(c)}
                style={styles.selectedChip}
              >
                <Text style={styles.selectedChipText} numberOfLines={1}>
                  {c.name}
                </Text>
                <Ionicons name="close" size={13} color={MOBILE_THEME.colors.primary} />
              </TouchableOpacity>
            ))}
          </View>
        )}
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {pickerResults
            .filter((c) => !selectedColleges.some((s) => s.slug === c.slug))
            .slice(0, 6)
            .map((c) => (
              <TouchableOpacity
                key={c.slug}
                onPress={() => onToggleCollege(c)}
                style={styles.addChip}
              >
                <Ionicons name="add" size={13} color={MOBILE_THEME.colors.primary} />
                <Text style={styles.addChipText} numberOfLines={1}>
                  {c.name}
                </Text>
              </TouchableOpacity>
            ))}
        </ScrollView>
      </View>

      {error ? <Text style={styles.errorText}>{error}</Text> : null}
      {loading && <ActivityIndicator color={MOBILE_THEME.colors.primary} />}

      {!loading && selectedColleges.length < 2 ? (
        <View style={styles.emptyCard}>
          <Ionicons name="business-outline" size={36} color={MOBILE_THEME.colors.primary} />
          <Text style={styles.emptyTitle}>Select 2 to 4 Colleges to Compare</Text>
          <Text style={styles.emptySub}>
            Tap colleges in the quick search above or browse the Colleges directory to compare affiliation, location, capacity, fee range, scholarships, hostel, and facilities side by side.
          </Text>
          <TouchableOpacity style={styles.primaryBtn} onPress={onBrowseColleges}>
            <Text style={styles.primaryBtnText}>Browse Colleges</Text>
            <Ionicons name="arrow-forward" size={15} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      ) : data.length >= 2 ? (
        <View style={styles.tableOuter}>
          <ScrollView horizontal showsHorizontalScrollIndicator={true}>
            <View style={{ width: tableWidth }}>
              {/* Header */}
              <View style={[styles.tableRow, styles.headerRow]}>
                <View style={styles.criteriaCol}>
                  <Text style={styles.criteriaHeadText}>Comparison Criteria</Text>
                </View>
                {data.map((c) => {
                  const score = highlights?.collegeScores?.[c.slug];
                  const isBestValue = highlights?.bestValueSlug === c.slug;
                  return (
                    <View key={`hdr-${c.slug}`} style={styles.itemCol}>
                      {score !== undefined && (
                        <View style={[styles.scorePill, isBestValue && styles.scorePillBest]}>
                          <Text
                            style={[styles.scorePillText, isBestValue && styles.scorePillTextBest]}
                          >
                            {isBestValue ? `Best Value • ${score}/100` : `Value ${score}/100`}
                          </Text>
                        </View>
                      )}
                      <Text style={styles.uniText} numberOfLines={1}>
                        {c.university || 'Affiliated University'}
                      </Text>
                      <Text style={styles.progText} numberOfLines={2}>
                        {c.name}
                      </Text>
                      <Text style={styles.colNameText} numberOfLines={1}>
                        {[c.districtName, c.provinceName].filter(Boolean).join(', ') || c.location || 'Nepal'}
                      </Text>
                      <TouchableOpacity
                        onPress={() => onToggleCollege({ slug: c.slug, name: c.name })}
                        style={{ marginTop: 4 }}
                      >
                        <Text style={styles.removeLink}>Remove</Text>
                      </TouchableOpacity>
                    </View>
                  );
                })}
              </View>

              {/* Row 1: University Affiliation */}
              <View style={styles.tableRow}>
                <View style={styles.criteriaCol}>
                  <Text style={styles.criteriaLabel}>University Affiliation</Text>
                </View>
                {data.map((c) => (
                  <View key={`uni-${c.slug}`} style={styles.itemCol}>
                    <Text style={styles.cellText}>{c.university || 'Not listed'}</Text>
                  </View>
                ))}
              </View>

              {/* Row 2: Location */}
              <View style={styles.tableRow}>
                <View style={styles.criteriaCol}>
                  <Text style={styles.criteriaLabel}>Location</Text>
                </View>
                {data.map((c) => (
                  <View key={`loc-${c.slug}`} style={styles.itemCol}>
                    <Text style={styles.cellText}>{c.location || 'Nepal'}</Text>
                    {(c.districtName || c.provinceName) && (
                      <Text style={styles.subCellText}>
                        {[c.districtName, c.provinceName].filter(Boolean).join(' • ')}
                      </Text>
                    )}
                  </View>
                ))}
              </View>

              {/* Row 3: Institution Type & Est. */}
              <View style={styles.tableRow}>
                <View style={styles.criteriaCol}>
                  <Text style={styles.criteriaLabel}>Institution Type &amp; Est.</Text>
                </View>
                {data.map((c) => (
                  <View key={`type-${c.slug}`} style={styles.itemCol}>
                    <Text style={styles.cellText}>
                      {c.institutionType || 'Affiliated'}
                      {c.establishedYear ? ` • Est. ${c.establishedYear}` : ''}
                    </Text>
                  </View>
                ))}
              </View>

              {/* Row 4: Programs & Intake Capacity (counts only — NO course list) */}
              <View style={styles.tableRow}>
                <View style={styles.criteriaCol}>
                  <Text style={styles.criteriaLabel}>Programs &amp; Intake Capacity</Text>
                </View>
                {data.map((c) => (
                  <View key={`progs-${c.slug}`} style={styles.itemCol}>
                    <Text style={styles.boldCellText}>
                      {c.offeringCount ?? c.offerings.length} Programs • {c.totalSeats ?? 0} Total Seats
                    </Text>
                    {highlights?.mostProgramsSlug === c.slug && (
                      <View style={styles.emeraldBadge}>
                        <Text style={styles.emeraldBadgeText}>Most Programs</Text>
                      </View>
                    )}
                  </View>
                ))}
              </View>

              {/* Row 5: Estimated Fee Range (range only — NO per-course list) */}
              <View style={styles.tableRow}>
                <View style={styles.criteriaCol}>
                  <Text style={styles.criteriaLabel}>Estimated Fee Range (NPR)</Text>
                </View>
                {data.map((c) => (
                  <View key={`fee-${c.slug}`} style={styles.itemCol}>
                    <Text style={styles.feeBoldText}>
                      {c.minEstimatedFee != null
                        ? c.maxEstimatedFee && c.maxEstimatedFee !== c.minEstimatedFee
                          ? `${formatFee(c.minEstimatedFee)} - ${formatFee(c.maxEstimatedFee)}`
                          : formatFee(c.minEstimatedFee)
                        : 'Contact Campus'}
                    </Text>
                    {highlights?.lowestFeeSlug === c.slug && (
                      <View style={styles.blueBadge}>
                        <Text style={styles.blueBadgeText}>Most Affordable</Text>
                      </View>
                    )}
                  </View>
                ))}
              </View>

              {/* Row 6: Scholarships (college-level max waiver only) */}
              <View style={styles.tableRow}>
                <View style={styles.criteriaCol}>
                  <Text style={styles.criteriaLabel}>Scholarships</Text>
                </View>
                {data.map((c) => (
                  <View key={`sch-${c.slug}`} style={styles.itemCol}>
                    <Text style={styles.boldCellText}>
                      {(c.maxScholarshipPct ?? 0) > 0
                        ? `Up to ${c.maxScholarshipPct}% Merit Waiver`
                        : 'None listed'}
                    </Text>
                    {highlights?.topScholarshipSlug === c.slug && (
                      <View style={styles.emeraldBadge}>
                        <Text style={styles.emeraldBadgeText}>Top Scholarship</Text>
                      </View>
                    )}
                  </View>
                ))}
              </View>

              {/* Row 7: Hostel Facility */}
              <View style={styles.tableRow}>
                <View style={styles.criteriaCol}>
                  <Text style={styles.criteriaLabel}>Hostel Facility</Text>
                </View>
                {data.map((c) => (
                  <View key={`hostel-${c.slug}`} style={styles.itemCol}>
                    <Text style={styles.cellText}>
                      {c.hostel?.isAvailable
                        ? `Available${c.hostel.boysAvailable ? ' (Boys' + (c.hostel.girlsAvailable ? ' & Girls)' : ')') : c.hostel.girlsAvailable ? ' (Girls)' : ''}${c.hostel.monthlyFee != null ? ` • NPR ${Number(c.hostel.monthlyFee).toLocaleString('en-IN')}/mo` : ''}`
                        : 'Not available on campus'}
                    </Text>
                  </View>
                ))}
              </View>

              {/* Row 8: Accreditations & Rating */}
              <View style={styles.tableRow}>
                <View style={styles.criteriaCol}>
                  <Text style={styles.criteriaLabel}>Accreditations &amp; Rating</Text>
                </View>
                {data.map((c) => (
                  <View key={`acc-${c.slug}`} style={styles.itemCol}>
                    <Text style={styles.boldCellText}>
                      {(c.reviewCount ?? 0) > 0
                        ? `${c.ratingAverage}/5 (${c.reviewCount} reviews)`
                        : 'No reviews yet'}
                    </Text>
                    {highlights?.highestRatedSlug === c.slug && (
                      <View style={styles.emeraldBadge}>
                        <Text style={styles.emeraldBadgeText}>Highest Rated</Text>
                      </View>
                    )}
                    <Text style={styles.subCellText}>
                      {c.accreditations?.length ? c.accreditations.join(', ') : 'University Recognized'}
                    </Text>
                  </View>
                ))}
              </View>

              {/* Row 9: Campus Facilities */}
              <View style={styles.tableRow}>
                <View style={styles.criteriaCol}>
                  <Text style={styles.criteriaLabel}>Campus Facilities</Text>
                </View>
                {data.map((c) => (
                  <View key={`fac-${c.slug}`} style={styles.itemCol}>
                    <Text style={styles.cellText}>
                      {c.facilities.length > 0 ? c.facilities.join(', ') : 'Not listed'}
                    </Text>
                  </View>
                ))}
              </View>

              {/* Row 10: Contact & Action */}
              <View style={[styles.tableRow, { borderBottomWidth: 0 }]}>
                <View style={styles.criteriaCol}>
                  <Text style={styles.criteriaLabel}>Contact &amp; Action</Text>
                </View>
                {data.map((c) => (
                  <View key={`act-${c.slug}`} style={styles.itemCol}>
                    {c.contactPhone ? (
                      <Text style={styles.subCellText}>{c.contactPhone}</Text>
                    ) : null}
                    {c.contactEmail ? (
                      <Text style={styles.subCellText}>{c.contactEmail}</Text>
                    ) : null}
                    {c.website ? (
                      <TouchableOpacity
                        onPress={() => {
                          const url = /^https?:\/\//i.test(c.website!)
                            ? c.website!
                            : `https://${c.website}`;
                          void Linking.openURL(url).catch(() => undefined);
                        }}
                      >
                        <Text style={styles.linkText}>Official Website</Text>
                      </TouchableOpacity>
                    ) : null}
                    <TouchableOpacity
                      style={styles.applyBtn}
                      onPress={() => onOpenCollege(c.slug)}
                    >
                      <Text style={styles.applyBtnText}>View College Profile</Text>
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            </View>
          </ScrollView>
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: 16, paddingBottom: 40, gap: 12 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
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
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  chipBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 10,
    backgroundColor: MOBILE_THEME.colors.accentBg,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.accentBorder,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  chipBtnText: { fontSize: 12, fontWeight: '700', color: MOBILE_THEME.colors.primary },
  clearBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#FECACA',
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  clearBtnText: { fontSize: 12, fontWeight: '700', color: MOBILE_THEME.colors.danger },
  switcherRow: { flexDirection: 'row', gap: 8 },
  switchBtn: {
    flex: 1,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.accentBorder,
    backgroundColor: '#FFFFFF',
    paddingVertical: 9,
    alignItems: 'center',
  },
  switchBtnActive: {
    backgroundColor: MOBILE_THEME.colors.primary,
    borderColor: MOBILE_THEME.colors.primary,
  },
  switchBtnText: { fontSize: 12, fontWeight: '700', color: MOBILE_THEME.colors.text },
  switchBtnTextActive: { color: '#FFFFFF' },
  eyebrow: { fontSize: 11, fontWeight: '800', color: MOBILE_THEME.colors.primary, letterSpacing: 0.5 },
  pageTitle: { fontSize: 20, fontWeight: '800', color: MOBILE_THEME.colors.text, marginTop: 2 },
  pickerCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.accentBorder,
    padding: 12,
    gap: 8,
  },
  pickerTitle: { fontSize: 12, fontWeight: '700', color: MOBILE_THEME.colors.text },
  pickerInput: {
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.accentBorder,
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingVertical: 8,
    fontSize: 12,
    color: MOBILE_THEME.colors.text,
  },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  selectedChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: MOBILE_THEME.colors.accentBg,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
    maxWidth: 210,
  },
  selectedChipText: { fontSize: 11, fontWeight: '700', color: MOBILE_THEME.colors.primary },
  addChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginRight: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.accentBorder,
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 10,
    paddingVertical: 5,
    maxWidth: 200,
  },
  addChipText: { fontSize: 11, fontWeight: '600', color: MOBILE_THEME.colors.text },
  errorText: { fontSize: 12, color: MOBILE_THEME.colors.danger },
  emptyCard: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.accentBorder,
    borderRadius: 18,
    padding: 24,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: { fontSize: 17, fontWeight: '800', color: MOBILE_THEME.colors.text, textAlign: 'center' },
  emptySub: { fontSize: 13, color: MOBILE_THEME.colors.textMuted, textAlign: 'center', lineHeight: 19 },
  primaryBtn: {
    marginTop: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: MOBILE_THEME.colors.primary,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  primaryBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  tableOuter: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.accentBorder,
    overflow: 'hidden',
  },
  tableRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  headerRow: {
    backgroundColor: '#EFF6FF',
    borderBottomColor: '#CBD5E1',
  },
  criteriaCol: {
    width: CRITERIA_COL_W,
    padding: 12,
    borderRightWidth: 1,
    borderRightColor: '#F1F5F9',
    justifyContent: 'flex-start',
  },
  itemCol: {
    width: ITEM_COL_W,
    padding: 12,
    borderRightWidth: 1,
    borderRightColor: '#F1F5F9',
    gap: 4,
  },
  criteriaHeadText: { fontSize: 12, fontWeight: '800', color: '#334155' },
  criteriaLabel: { fontSize: 12, fontWeight: '700', color: '#334155' },
  scorePill: {
    alignSelf: 'flex-start',
    backgroundColor: '#E2E8F0',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
    marginBottom: 2,
  },
  scorePillBest: { backgroundColor: '#059669' },
  scorePillText: { fontSize: 10, fontWeight: '800', color: '#334155' },
  scorePillTextBest: { color: '#FFFFFF' },
  uniText: { fontSize: 11, fontWeight: '700', color: MOBILE_THEME.colors.primary },
  progText: { fontSize: 14, fontWeight: '800', color: MOBILE_THEME.colors.text },
  colNameText: { fontSize: 12, fontWeight: '600', color: MOBILE_THEME.colors.textMuted },
  removeLink: { fontSize: 12, fontWeight: '700', color: MOBILE_THEME.colors.danger },
  cellText: { fontSize: 12, color: MOBILE_THEME.colors.text, lineHeight: 17 },
  boldCellText: { fontSize: 13, fontWeight: '700', color: MOBILE_THEME.colors.text },
  subCellText: { fontSize: 11, color: MOBILE_THEME.colors.textMuted },
  feeBoldText: { fontSize: 14, fontWeight: '800', color: MOBILE_THEME.colors.primary },
  linkText: { fontSize: 11, fontWeight: '600', color: MOBILE_THEME.colors.primary, textDecorationLine: 'underline' },
  emeraldBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#DCFCE7',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  emeraldBadgeText: { fontSize: 10, fontWeight: '800', color: '#166534' },
  blueBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#DBEAFE',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  blueBadgeText: { fontSize: 10, fontWeight: '800', color: '#1E40AF' },
  applyBtn: {
    backgroundColor: MOBILE_THEME.colors.primary,
    borderRadius: 10,
    paddingVertical: 9,
    paddingHorizontal: 12,
    alignItems: 'center',
  },
  applyBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
});
