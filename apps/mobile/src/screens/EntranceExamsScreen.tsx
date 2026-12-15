import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { MobileApiClient } from '../services/mobile-client';
import { MOBILE_THEME } from '../theme/theme';

interface EntranceExamsScreenProps {
  client: MobileApiClient;
  onBack: () => void;
}

const PAGE_SIZE = 6;

export function EntranceExamsScreen({ client, onBack }: EntranceExamsScreenProps) {
  const [exams, setExams] = useState<any[]>([]);
  const [examPage, setExamPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      setStatusMsg(null);
      const eList = await client.getExams();
      setExamPage(1);
      if (Array.isArray(eList)) setExams(eList);
    } catch {
      setStatusMsg('Unable to load university exam announcements.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, [client]);

  const examTotalPages = Math.max(1, Math.ceil(exams.length / PAGE_SIZE));
  const pagedExams = exams.slice((examPage - 1) * PAGE_SIZE, examPage * PAGE_SIZE);

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={loading}
          onRefresh={() => void loadData()}
          tintColor={MOBILE_THEME.colors.primary}
        />
      }
    >
      <View style={styles.topRow}>
        <TouchableOpacity style={styles.backBtn} onPress={onBack}>
          <Ionicons name="arrow-back" size={14} color={MOBILE_THEME.colors.primary} />
          <Text style={styles.backText}>Back</Text>
        </TouchableOpacity>
        <Text style={styles.pageTitle}>University entrance exams</Text>
      </View>

      {statusMsg && (
        <View style={styles.msgBox}>
          <Text style={styles.msgText}>{statusMsg}</Text>
        </View>
      )}

      {loading && exams.length === 0 && (
        <ActivityIndicator color={MOBILE_THEME.colors.primary} style={{ marginVertical: 16 }} />
      )}

        <View style={styles.listGap}>
          {pagedExams.length === 0 ? (
            <Text style={styles.muted}>No entrance exams scheduled right now.</Text>
          ) : (
            pagedExams.map((ex) => (
              <View key={ex.id} style={styles.card}>
                <View style={styles.badgeRow}>
                  <Text style={styles.badgeText}>{ex.shortCode || ex.authority}</Text>
                  <Text style={styles.daysText}>{ex.conductingBody}</Text>
                </View>
                <Text style={styles.cardTitle}>{ex.name}</Text>
                {ex.sampleSchedule && <Text style={styles.metaText}>Sample schedule ? Confirm dates with the university</Text>}
                <Text style={styles.metaText}>{ex.syllabusSummary}</Text>
                <Text style={styles.summaryText}>
                  Exam Date: {String(ex.examDate || '').slice(0, 10) || 'TBA'} • Form Deadline:{' '}
                  {String(ex.formDeadline || '').slice(0, 10) || 'TBA'}
                </Text>
                {ex.eligibility && <Text style={styles.muted}>{ex.eligibility}</Text>}
                {ex.officialUrl && (
                  <TouchableOpacity
                    style={{ marginTop: 6 }}
                    onPress={() => void Linking.openURL(ex.officialUrl)}
                  >
                    <Text style={styles.linkText}>Official Info ↗</Text>
                  </TouchableOpacity>
                )}
              </View>
            ))
          )}
          {examTotalPages > 1 && (
            <View style={styles.pagerRow}>
              <TouchableOpacity
                disabled={examPage <= 1}
                onPress={() => setExamPage((p) => Math.max(1, p - 1))}
                style={[styles.pageBtn, examPage <= 1 && styles.disabledBtn]}
              >
                <Text style={styles.pageBtnText}>Prev</Text>
              </TouchableOpacity>
              <Text style={styles.muted}>
                Page {examPage} of {examTotalPages}
              </Text>
              <TouchableOpacity
                disabled={examPage >= examTotalPages}
                onPress={() => setExamPage((p) => p + 1)}
                style={[styles.pageBtn, examPage >= examTotalPages && styles.disabledBtn]}
              >
                <Text style={styles.pageBtnText}>Next</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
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
  tabRow: { flexDirection: 'row', gap: 8 },
  segBtn: {
    flex: 1,
    flexDirection: 'row',
    gap: 6,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.accentBorder,
    backgroundColor: '#FFFFFF',
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segBtnActive: {
    backgroundColor: MOBILE_THEME.colors.primary,
    borderColor: MOBILE_THEME.colors.primary,
  },
  segText: { fontSize: 12, fontWeight: '700', color: MOBILE_THEME.colors.text },
  segTextActive: { color: '#FFFFFF' },
  msgBox: {
    borderRadius: 10,
    backgroundColor: MOBILE_THEME.colors.accentBg,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.accentBorder,
    padding: 10,
  },
  msgText: { fontSize: 12, fontWeight: '600', color: MOBILE_THEME.colors.primary },
  listGap: { gap: 10 },
  chipScroll: { flexGrow: 0 },
  chip: {
    marginRight: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.accentBorder,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  chipActive: {
    backgroundColor: MOBILE_THEME.colors.primary,
    borderColor: MOBILE_THEME.colors.primary,
  },
  chipText: { fontSize: 11, fontWeight: '600', color: MOBILE_THEME.colors.text },
  chipTextActive: { color: '#FFFFFF' },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.accentBorder,
    gap: 4,
  },
  badgeRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  badgeText: { fontSize: 10, fontWeight: '800', color: MOBILE_THEME.colors.primary },
  daysText: { fontSize: 11, fontWeight: '700', color: '#047857' },
  cardTitle: { fontSize: 14, fontWeight: '700', color: MOBILE_THEME.colors.text },
  metaText: { fontSize: 12, fontWeight: '600', color: MOBILE_THEME.colors.textMuted },
  summaryText: { fontSize: 12, color: MOBILE_THEME.colors.text },
  muted: { fontSize: 12, color: MOBILE_THEME.colors.textMuted },
  actionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6 },
  remindBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 8,
    backgroundColor: MOBILE_THEME.colors.accentBg,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  remindText: { fontSize: 11, fontWeight: '700', color: MOBILE_THEME.colors.primary },
  linkText: { fontSize: 12, fontWeight: '700', color: MOBILE_THEME.colors.primary },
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
    paddingHorizontal: 14,
    paddingVertical: 7,
    backgroundColor: '#FFFFFF',
  },
  disabledBtn: { opacity: 0.4 },
  pageBtnText: { fontSize: 12, fontWeight: '700', color: MOBILE_THEME.colors.text },
});
