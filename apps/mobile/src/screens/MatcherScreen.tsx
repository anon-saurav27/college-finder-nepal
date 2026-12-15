import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { MobileApiClient } from '../services/mobile-client';
import { MOBILE_THEME } from '../theme/theme';

interface MatcherScreenProps {
  client: MobileApiClient;
  onBack: () => void;
  onOpenOffering: (offeringId: string) => void;
}

const STREAMS = ['Science', 'Management', 'Humanities', 'Any'];
const INTERESTS = [
  'IT & Computing',
  'Engineering',
  'Business & Management',
  'Health & Medical',
  'Any',
];

export function MatcherScreen({ client, onBack, onOpenOffering }: MatcherScreenProps) {
  const [stream, setStream] = useState('Science');
  const [gpa, setGpa] = useState('3.4');
  const [maxBudget, setMaxBudget] = useState('1200000');
  const [interest, setInterest] = useState('IT & Computing');
  const [needsHostel, setNeedsHostel] = useState(false);
  const [needsScholarship, setNeedsScholarship] = useState(true);

  const [matches, setMatches] = useState<any[]>([]);
  const [evaluationMeta, setEvaluationMeta] = useState<any>(null);
  const [improvementTips, setImprovementTips] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runMatcher = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await client.recommendOfferings({
        level: 'Bachelor',
        stream: stream === 'Any' ? undefined : stream,
        gpa: Number(gpa || 3.0),
        maxBudgetNpr: maxBudget ? Number(maxBudget) : undefined,
        interest: interest === 'Any' ? undefined : interest,
        needsHostel: needsHostel || undefined,
        needsScholarship: needsScholarship || undefined,
        limit: 10,
      });
      setMatches(Array.isArray(res?.matches) ? res.matches : []);
      setEvaluationMeta(res?.evaluationMeta ?? null);
      setImprovementTips(Array.isArray(res?.improvementTips) ? res.improvementTips : []);
    } catch (err: any) {
      setError(err?.message || 'Unable to score course recommendations.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void runMatcher();
  }, []);

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <View style={styles.topRow}>
        <TouchableOpacity style={styles.backBtn} onPress={onBack}>
          <Ionicons name="arrow-back" size={14} color={MOBILE_THEME.colors.primary} />
          <Text style={styles.backText}>Back</Text>
        </TouchableOpacity>
        <Text style={styles.pageTitle}>Smart GPA &amp; Budget Matcher</Text>
      </View>

      <View style={styles.formCard}>
        <Text style={styles.fieldLabel}>+2 / Previous Stream</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipScroll}>
          {STREAMS.map((s) => (
            <TouchableOpacity
              key={s}
              onPress={() => setStream(s)}
              style={[styles.chip, stream === s && styles.chipActive]}
            >
              <Text style={[styles.chipText, stream === s && styles.chipTextActive]}>{s}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <Text style={styles.fieldLabel}>Career Track</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipScroll}>
          {INTERESTS.map((trk) => (
            <TouchableOpacity
              key={trk}
              onPress={() => setInterest(trk)}
              style={[styles.chip, interest === trk && styles.chipActive]}
            >
              <Text style={[styles.chipText, interest === trk && styles.chipTextActive]}>{trk}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <View style={styles.rowInputs}>
          <View style={styles.halfField}>
            <Text style={styles.fieldLabel}>GPA (0 - 4)</Text>
            <TextInput
              value={gpa}
              onChangeText={setGpa}
              keyboardType="decimal-pad"
              placeholder="3.4"
              style={styles.input}
            />
          </View>
          <View style={styles.halfField}>
            <Text style={styles.fieldLabel}>Max Budget (NPR)</Text>
            <TextInput
              value={maxBudget}
              onChangeText={setMaxBudget}
              keyboardType="numeric"
              placeholder="1200000"
              style={styles.input}
            />
          </View>
        </View>

        <View style={styles.switchRow}>
          <Text style={styles.switchLabel}>Needs Hostel</Text>
          <Switch value={needsHostel} onValueChange={setNeedsHostel} />
        </View>
        <View style={styles.switchRow}>
          <Text style={styles.switchLabel}>Prioritize Merit Scholarships</Text>
          <Switch value={needsScholarship} onValueChange={setNeedsScholarship} />
        </View>

        <TouchableOpacity style={styles.submitBtn} onPress={() => void runMatcher()}>
          <Ionicons name="sparkles-outline" size={15} color="#FFFFFF" />
          <Text style={styles.submitText}>Find Best Matches</Text>
        </TouchableOpacity>
      </View>

      {loading && <ActivityIndicator color={MOBILE_THEME.colors.primary} style={{ marginVertical: 12 }} />}
      {error && <Text style={styles.errorText}>{error}</Text>}

      {evaluationMeta && (
        <View style={styles.evalCard}>
          <Text style={styles.evalText}>
            Evaluated {evaluationMeta.totalEvaluated} courses in {evaluationMeta.evaluationMs} ms •{' '}
            {evaluationMeta.eligibleCount} Eligible • {evaluationMeta.uniqueCollegesInTop} Colleges
          </Text>
          {improvementTips[0] ? <Text style={styles.tipText}>{improvementTips[0]}</Text> : null}
        </View>
      )}

      <Text style={styles.resultCount}>Top Ranked Matches ({matches.length})</Text>
      {matches.map((match) => {
        const off = match.offering;
        if (!off) return null;
        return (
          <TouchableOpacity
            key={off.id}
            style={styles.matchCard}
            onPress={() => onOpenOffering(off.id)}
          >
            <View style={styles.badgeRow}>
              <View style={styles.scoreBadge}>
                <Text style={styles.scoreBadgeText}>{match.matchScore}% Match</Text>
              </View>
              <View style={styles.eligBadge}>
                <Text style={styles.eligBadgeText}>{match.eligibilityStatus}</Text>
              </View>
              {match.estimatedScholarshipPct > 0 && (
                <Text style={styles.schText}>Est. {match.estimatedScholarshipPct}% off</Text>
              )}
            </View>

            <Text style={styles.programName} numberOfLines={2}>
              {off.program?.name}
            </Text>
            <Text style={styles.collegeName} numberOfLines={1}>
              {off.college?.name} • {off.college?.cityName || 'Nepal'}
            </Text>

            <Text style={styles.feeText}>
              Est. Net Fee:{' '}
              {match.estimatedNetFeeNpr > 0
                ? `NPR ${Number(match.estimatedNetFeeNpr).toLocaleString('en-US')}`
                : 'Contact Campus'}
            </Text>

            {match.scoreBreakdown && (
              <View style={styles.axisRow}>
                <Text style={styles.axisChip}>
                  Elig {match.scoreBreakdown.eligibility?.score}/{match.scoreBreakdown.eligibility?.max}
                </Text>
                <Text style={styles.axisChip}>
                  Budget {match.scoreBreakdown.budget?.score}/{match.scoreBreakdown.budget?.max}
                </Text>
                <Text style={styles.axisChip}>
                  Track {match.scoreBreakdown.interest?.score}/{match.scoreBreakdown.interest?.max}
                </Text>
              </View>
            )}

            {Array.isArray(match.matchReasons) &&
              match.matchReasons.slice(0, 2).map((reason: string) => (
                <Text key={reason} style={styles.reasonText}>
                  • {reason}
                </Text>
              ))}
          </TouchableOpacity>
        );
      })}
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
  formCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.accentBorder,
    gap: 8,
  },
  fieldLabel: { fontSize: 12, fontWeight: '700', color: MOBILE_THEME.colors.text, marginTop: 4 },
  chipScroll: { flexGrow: 0 },
  chip: {
    marginRight: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.accentBorder,
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  chipActive: {
    backgroundColor: MOBILE_THEME.colors.primary,
    borderColor: MOBILE_THEME.colors.primary,
  },
  chipText: { fontSize: 12, fontWeight: '600', color: MOBILE_THEME.colors.text },
  chipTextActive: { color: '#FFFFFF' },
  rowInputs: { flexDirection: 'row', gap: 10 },
  halfField: { flex: 1 },
  input: {
    marginTop: 4,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.accentBorder,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13,
    color: MOBILE_THEME.colors.text,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 2,
  },
  switchLabel: { fontSize: 12, fontWeight: '600', color: MOBILE_THEME.colors.text },
  submitBtn: {
    marginTop: 6,
    flexDirection: 'row',
    gap: 6,
    borderRadius: 12,
    backgroundColor: MOBILE_THEME.colors.primary,
    paddingVertical: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  errorText: { fontSize: 12, color: MOBILE_THEME.colors.danger },
  resultCount: { fontSize: 14, fontWeight: '700', color: MOBILE_THEME.colors.text, marginTop: 4 },
  matchCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.accentBorder,
    gap: 4,
  },
  badgeRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
  scoreBadge: {
    borderRadius: 999,
    backgroundColor: MOBILE_THEME.colors.primary,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  scoreBadgeText: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
  eligBadge: {
    borderRadius: 999,
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  eligBadgeText: { color: '#047857', fontSize: 10, fontWeight: '700' },
  schText: { fontSize: 11, fontWeight: '700', color: '#047857' },
  programName: { fontSize: 15, fontWeight: '700', color: MOBILE_THEME.colors.text },
  collegeName: { fontSize: 12, color: MOBILE_THEME.colors.textMuted },
  feeText: { fontSize: 13, fontWeight: '800', color: MOBILE_THEME.colors.primary, marginTop: 4 },
  evalCard: {
    backgroundColor: '#EFF6FF',
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: '#BFDBFE',
    gap: 4,
  },
  evalText: { fontSize: 11, fontWeight: '700', color: '#1E3A8A' },
  tipText: { fontSize: 11, color: '#1E40AF' },
  axisRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4, marginBottom: 2 },
  axisChip: {
    fontSize: 10,
    fontWeight: '700',
    color: MOBILE_THEME.colors.text,
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  reasonText: { fontSize: 11, color: MOBILE_THEME.colors.textMuted },
});
