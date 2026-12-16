import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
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
import { MobileApiClient } from '../services/mobile-client';
import { MOBILE_THEME, formatFee } from '../theme/theme';

interface CompareAnalysis {
  bestValueId: string | null;
  lowestFeeId: string | null;
  lowestNetFeeId: string | null;
  highestScholarshipId: string | null;
  mostSeatsId: string | null;
  highestCreditsId: string | null;
  verdictSummary: string;
  itemMetrics: Record<
    string,
    {
      maxScholarshipPct: number;
      bestNetFeeNpr: number;
      valueScore: number;
      badges: string[];
    }
  >;
}

interface CompareCoursesScreenProps {
  client: MobileApiClient;
  compareIds: string[];
  collegeCount?: number;
  onSwitchToColleges?: () => void;
  onToggleCourse?: (id: string) => void;
  onRemove: (id: string) => void;
  onClearAll: () => void;
  onOpenOffering: (id: string) => void;
  onBrowsePrograms: () => void;
  onBack: () => void;
}

const CRITERIA_COL_W = 136;
const ITEM_COL_W = 222;

export function CompareCoursesScreen({
  client,
  compareIds,
  collegeCount = 0,
  onSwitchToColleges,
  onToggleCourse,
  onRemove,
  onClearAll,
  onOpenOffering,
  onBrowsePrograms,
  onBack,
}: CompareCoursesScreenProps) {
  const [items, setItems] = useState<any[]>([]);
  const [analysis, setAnalysis] = useState<CompareAnalysis | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pickerQ, setPickerQ] = useState('');
  const [pickerResults, setPickerResults] = useState<
    { id: string; courseName: string; collegeName: string }[]
  >([]);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      client
        .searchOfferings({ q: pickerQ.trim() || undefined, page: 1, limit: 8 })
        .then((res) => {
          const rows = Array.isArray(res?.data) ? res.data : [];
          if (active) {
            setPickerResults(
              rows.map((o: any) => ({
                id: String(o.id),
                courseName: o.program?.name || 'Course',
                collegeName: o.college?.name || 'College',
              })),
            );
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
    const cleanIds = compareIds.slice(0, 3).filter(Boolean);
    if (cleanIds.length === 0) {
      setItems([]);
      setAnalysis(null);
      setError(null);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await client.compareOfferings(cleanIds);
      const rows = Array.isArray(res?.items) ? res.items : [];
      setItems(rows);
      setAnalysis(res?.analysis ?? null);
    } catch (err: any) {
      const cached = cleanIds
        .map((id) => client.offlineCache.getViewedItem('offering', id))
        .filter(Boolean);
      setItems(cached);
      setAnalysis(null);
      if (cached.length === 0) {
        setError(err?.message || 'Unable to load course comparison.');
      }
    } finally {
      setLoading(false);
    }
  }, [client, compareIds]);

  useEffect(() => {
    void loadComparison();
  }, [loadComparison]);

  const tableWidth = CRITERIA_COL_W + Math.max(1, items.length) * ITEM_COL_W;

  const handleShare = () => {
    if (items.length === 0) return;
    const titles = items
      .map((item) => `${item.program?.name || 'Course'} at ${item.college?.name || 'College'}`)
      .join(' vs ');
    void Share.share({
      title: 'Compare Courses in Nepal',
      message: `${titles}\ncollegenepal://compare`,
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
        {items.length > 0 && (
          <View style={styles.headerActions}>
            <TouchableOpacity style={styles.chipBtn} onPress={handleShare}>
              <Ionicons name="share-social-outline" size={14} color={MOBILE_THEME.colors.primary} />
              <Text style={styles.chipBtnText}>Share</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.clearBtn} onPress={onClearAll}>
              <Ionicons name="trash-outline" size={14} color={MOBILE_THEME.colors.danger} />
              <Text style={styles.clearBtnText}>Clear All</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      <View>
        <Text style={styles.eyebrow}>SIDE-BY-SIDE COURSE COMPARISON (MAX 3)</Text>
        <Text style={styles.pageTitle}>Compare Courses in Nepal</Text>
      </View>

      {onSwitchToColleges && (
        <View style={styles.switcherRow}>
          <View style={[styles.switchBtn, styles.switchBtnActive]}>
            <Text style={[styles.switchBtnText, styles.switchBtnTextActive]}>
              Compare Courses{compareIds.length > 0 ? ` (${compareIds.length}/3)` : ''}
            </Text>
          </View>
          <TouchableOpacity style={styles.switchBtn} onPress={onSwitchToColleges}>
            <Text style={styles.switchBtnText}>
              Compare Colleges{collegeCount > 0 ? ` (${collegeCount}/4)` : ''}
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {onToggleCourse && (
        <View style={styles.pickerCard}>
          <Text style={styles.pickerTitle}>
            Selected Courses ({compareIds.length}/3) — Pick up to 3 courses
          </Text>
          <TextInput
            value={pickerQ}
            onChangeText={setPickerQ}
            placeholder="Search courses to add (e.g. BSc CSIT, BIT, BBA, MBBS)..."
            placeholderTextColor={MOBILE_THEME.colors.textMuted}
            style={styles.pickerInput}
          />
          {items.length > 0 && (
            <View style={styles.chipWrap}>
              {items.map((item) => (
                <TouchableOpacity
                  key={`sel-${item.id}`}
                  onPress={() => onRemove(item.id)}
                  style={styles.selectedChip}
                >
                  <Text style={styles.selectedChipText} numberOfLines={1}>
                    {item.program?.name || 'Course'} • {item.college?.name || 'College'}
                  </Text>
                  <Ionicons name="close" size={13} color={MOBILE_THEME.colors.primary} />
                </TouchableOpacity>
              ))}
            </View>
          )}
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {pickerResults
              .filter((r) => !compareIds.includes(r.id))
              .slice(0, 6)
              .map((r) => (
                <TouchableOpacity
                  key={r.id}
                  onPress={() => onToggleCourse(r.id)}
                  style={styles.addChip}
                >
                  <Ionicons name="add" size={13} color={MOBILE_THEME.colors.primary} />
                  <Text style={styles.addChipText} numberOfLines={1}>
                    {r.courseName} • {r.collegeName}
                  </Text>
                </TouchableOpacity>
              ))}
          </ScrollView>
        </View>
      )}

      {error && <Text style={styles.errorText}>{error}</Text>}
      {loading && items.length === 0 && (
        <ActivityIndicator color={MOBILE_THEME.colors.primary} style={{ marginVertical: 20 }} />
      )}

      {!loading && items.length === 0 ? (
        <View style={styles.emptyCard}>
          <Ionicons name="git-compare-outline" size={38} color={MOBILE_THEME.colors.primary} />
          <Text style={styles.emptyTitle}>No Courses Selected for Comparison</Text>
          <Text style={styles.emptySub}>
            Search above or select up to 3 courses from Search to compare fees, credit hours, scholarships, seats, and entrance requirements side by side.
          </Text>
          <TouchableOpacity style={styles.primaryBtn} onPress={onBrowsePrograms}>
            <Text style={styles.primaryBtnText}>Browse Programs</Text>
            <Ionicons name="arrow-forward" size={15} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      ) : items.length > 0 ? (
        <View style={styles.tableOuter}>
          <ScrollView horizontal showsHorizontalScrollIndicator={true}>
            <View style={{ width: tableWidth }}>
              {/* Table Header Row */}
              <View style={[styles.tableRow, styles.headerRow]}>
                <View style={styles.criteriaCol}>
                  <Text style={styles.criteriaHeadText}>Comparison Criteria</Text>
                </View>
                {items.map((item) => {
                  const m = analysis?.itemMetrics?.[item.id];
                  const isBestValue = analysis?.bestValueId === item.id;
                  return (
                    <View key={`hdr-${item.id}`} style={styles.itemCol}>
                      {m && (
                        <View style={[styles.scorePill, isBestValue && styles.scorePillBest]}>
                          <Text
                            style={[styles.scorePillText, isBestValue && styles.scorePillTextBest]}
                          >
                            {isBestValue
                              ? `Best Value • ${m.valueScore}/100`
                              : `Value ${m.valueScore}/100`}
                          </Text>
                        </View>
                      )}
                      <Text style={styles.uniText} numberOfLines={1}>
                        {item.university?.name || 'University'}
                      </Text>
                      <Text style={styles.progText} numberOfLines={2}>
                        {item.program?.name || 'Program'}
                      </Text>
                      <Text style={styles.colNameText} numberOfLines={2}>
                        {item.college?.name || 'College'}
                      </Text>
                      <TouchableOpacity onPress={() => onRemove(item.id)} style={{ marginTop: 4 }}>
                        <Text style={styles.removeLink}>Remove</Text>
                      </TouchableOpacity>
                    </View>
                  );
                })}
              </View>

              {/* Row 1: Level & Structure */}
              <View style={styles.tableRow}>
                <View style={styles.criteriaCol}>
                  <Text style={styles.criteriaLabel}>Level &amp; Structure</Text>
                </View>
                {items.map((item) => (
                  <View key={`lvl-${item.id}`} style={styles.itemCol}>
                    <Text style={styles.cellText}>
                      {item.program?.levelName || 'Degree'} • {item.program?.structureType || 'SEMESTER'} (
                      {item.program?.durationUnits || item.program?.durationYears || '—'}{' '}
                      {item.program?.structureType === 'YEARLY' ? 'Years' : 'Semesters'})
                    </Text>
                  </View>
                ))}
              </View>

              {/* Row 2: Total Credit Hours */}
              <View style={styles.tableRow}>
                <View style={styles.criteriaCol}>
                  <Text style={styles.criteriaLabel}>Total Credit Hours</Text>
                </View>
                {items.map((item) => (
                  <View key={`cr-${item.id}`} style={styles.itemCol}>
                    <Text style={styles.creditText}>
                      {item.program?.totalCreditHours ?? 0} Credit Hours
                    </Text>
                    {analysis?.highestCreditsId === item.id && items.length >= 2 && (
                      <View style={styles.slateBadge}>
                        <Text style={styles.slateBadgeText}>Highest Credits</Text>
                      </View>
                    )}
                  </View>
                ))}
              </View>

              {/* Row 3: Total Estimated Fee */}
              <View style={styles.tableRow}>
                <View style={styles.criteriaCol}>
                  <Text style={styles.criteriaLabel}>Total Estimated Fee</Text>
                </View>
                {items.map((item) => (
                  <View key={`fee-${item.id}`} style={styles.itemCol}>
                    <Text style={styles.feeBoldText}>
                      {formatFee(item.feeStructure?.totalEstimatedFee)}
                    </Text>
                    {analysis?.lowestFeeId === item.id && items.length >= 2 && (
                      <View style={styles.emeraldBadge}>
                        <Text style={styles.emeraldBadgeText}>Lowest Tuition</Text>
                      </View>
                    )}
                    <Text style={styles.subCellText}>
                      Admission: {formatFee(item.feeStructure?.admissionFee)} | Per Term:{' '}
                      {formatFee(item.feeStructure?.tuitionPerTerm)}
                    </Text>
                  </View>
                ))}
              </View>

              {/* Row 4: Est. Net Fee (With Max Merit) */}
              <View style={styles.tableRow}>
                <View style={styles.criteriaCol}>
                  <Text style={styles.criteriaLabel}>Est. Net Fee (With Max Merit)</Text>
                </View>
                {items.map((item) => {
                  const m = analysis?.itemMetrics?.[item.id];
                  const net = m ? m.bestNetFeeNpr : Number(item.feeStructure?.totalEstimatedFee ?? 0);
                  return (
                    <View key={`net-${item.id}`} style={styles.itemCol}>
                      <Text style={styles.netFeeText}>
                        {net > 0 ? formatFee(net) : 'Contact Campus'}
                      </Text>
                      {analysis?.lowestNetFeeId === item.id && items.length >= 2 && (
                        <View style={styles.blueBadge}>
                          <Text style={styles.blueBadgeText}>Lowest Net Cost</Text>
                        </View>
                      )}
                    </View>
                  );
                })}
              </View>

              {/* Row 5: Course Scholarships */}
              <View style={styles.tableRow}>
                <View style={styles.criteriaCol}>
                  <Text style={styles.criteriaLabel}>Course Scholarships</Text>
                </View>
                {items.map((item) => (
                  <View key={`sch-${item.id}`} style={styles.itemCol}>
                    <Text style={styles.cellText}>
                      {Array.isArray(item.scholarships) && item.scholarships.length > 0
                        ? `${item.scholarships[0].title} (Up to ${item.scholarships[0].percentage}%)`
                        : 'None listed'}
                    </Text>
                    {analysis?.highestScholarshipId === item.id && items.length >= 2 && (
                      <View style={styles.emeraldBadge}>
                        <Text style={styles.emeraldBadgeText}>Top Scholarship</Text>
                      </View>
                    )}
                  </View>
                ))}
              </View>

              {/* Row 6: Seats & Intake */}
              <View style={styles.tableRow}>
                <View style={styles.criteriaCol}>
                  <Text style={styles.criteriaLabel}>Seats &amp; Intake</Text>
                </View>
                {items.map((item) => (
                  <View key={`seats-${item.id}`} style={styles.itemCol}>
                    <Text style={styles.boldCellText}>{item.seats || 0} seats</Text>
                    {Array.isArray(item.intakeMonths) && item.intakeMonths.length > 0 && (
                      <Text style={styles.subCellText}>{item.intakeMonths.join(', ')}</Text>
                    )}
                    {analysis?.mostSeatsId === item.id && items.length >= 2 && (
                      <View style={styles.slateBadge}>
                        <Text style={styles.slateBadgeText}>Most Seats</Text>
                      </View>
                    )}
                  </View>
                ))}
              </View>

              {/* Row 7: Entrance & Min GPA */}
              <View style={styles.tableRow}>
                <View style={styles.criteriaCol}>
                  <Text style={styles.criteriaLabel}>Entrance &amp; Min GPA</Text>
                </View>
                {items.map((item) => (
                  <View key={`gpa-${item.id}`} style={styles.itemCol}>
                    <Text style={styles.cellText}>
                      {item.entranceExam || 'University Entrance'} (Min GPA: {item.minGpa ?? '—'})
                    </Text>
                  </View>
                ))}
              </View>

              {/* Row 9: Action */}
              <View style={[styles.tableRow, { borderBottomWidth: 0 }]}>
                <View style={styles.criteriaCol}>
                  <Text style={styles.criteriaLabel}>Action</Text>
                </View>
                {items.map((item) => (
                  <View key={`act-${item.id}`} style={styles.itemCol}>
                    <TouchableOpacity
                      style={styles.applyBtn}
                      onPress={() => onOpenOffering(item.id)}
                    >
                      <Text style={styles.applyBtnText}>Details &amp; Apply Here</Text>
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
    maxWidth: 230,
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
    maxWidth: 220,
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
  creditText: { fontSize: 13, fontWeight: '700', color: MOBILE_THEME.colors.primary },
  feeBoldText: { fontSize: 14, fontWeight: '800', color: MOBILE_THEME.colors.text },
  netFeeText: { fontSize: 14, fontWeight: '800', color: MOBILE_THEME.colors.primary },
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
  slateBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#F1F5F9',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  slateBadgeText: { fontSize: 10, fontWeight: '800', color: '#334155' },
  applyBtn: {
    backgroundColor: MOBILE_THEME.colors.primary,
    borderRadius: 10,
    paddingVertical: 9,
    paddingHorizontal: 12,
    alignItems: 'center',
  },
  applyBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
});
