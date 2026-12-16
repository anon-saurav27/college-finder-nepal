import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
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
import { MobileExportDatasetOption, MobileExportPanel } from '../components/MobileExportPanel';

interface AdminPortalScreenProps {
  client: MobileApiClient;
  onBack: () => void;
}

type AdminSubTab = 'approvals' | 'universities' | 'colleges' | 'users' | 'audit' | 'export';

const ADMIN_EXPORT_DATASETS: MobileExportDatasetOption[] = [
  { id: 'universities', label: 'Universities Data', description: 'All universities with status, contact info, and totals.' },
  { id: 'colleges', label: 'Colleges Data', description: 'Colleges with affiliated university, district/province & hostel.' },
  { id: 'courses', label: 'Courses / Programs Data', description: 'University catalog with codes, duration & credits.' },
  { id: 'offerings', label: 'College Course Offerings', description: 'Seats, fees (NPR), scholarships & intakes.' },
  { id: 'applications', label: 'Student Applications', description: 'Submitted student applications, awards & remarks.' },
  { id: 'users', label: 'Platform Accounts / Users', description: 'Accounts across Admin, University, College, and Student.' },
  { id: 'all', label: 'All Platform Data Bundle', description: 'Combined export across every platform dataset.' },
];

export function AdminPortalScreen({ client, onBack }: AdminPortalScreenProps) {
  const [subTab, setSubTab] = useState<AdminSubTab>('approvals');
  const [stats, setStats] = useState<any>(null);
  const [restoreRequests, setRestoreRequests] = useState<any[]>([]);
  const [pendingUnis, setPendingUnis] = useState<any[]>([]);
  const [pendingCols, setPendingCols] = useState<any[]>([]);
  const [universities, setUniversities] = useState<any[]>([]);
  const [colleges, setColleges] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [q, setQ] = useState('');
  const [includeDeleted, setIncludeDeleted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [st, rr, pU, pC] = await Promise.all([
        client.getAdminStats(),
        client.getAdminRestoreRequests(),
        client.getAdminUniversities(1, 30, '', 'PENDING', false),
        client.getAdminColleges(1, 30, '', 'PENDING', false),
      ]);
      setStats(st);
      setRestoreRequests(Array.isArray(rr?.data) ? rr.data : []);
      setPendingUnis(Array.isArray(pU?.data) ? pU.data : []);
      setPendingCols(Array.isArray(pC?.data) ? pC.data : []);

      if (subTab === 'universities') {
        const res = await client.getAdminUniversities(1, 20, q, 'ALL', includeDeleted);
        setUniversities(Array.isArray(res?.data) ? res.data : []);
      } else if (subTab === 'colleges') {
        const res = await client.getAdminColleges(1, 20, q, 'ALL', includeDeleted);
        setColleges(Array.isArray(res?.data) ? res.data : []);
      } else if (subTab === 'users') {
        const res = await client.getAdminUsers(1, 20, q);
        setUsers(Array.isArray(res?.data) ? res.data : []);
      } else if (subTab === 'audit') {
        const res = await client.getAdminAuditLogs(1, 25, q);
        setAuditLogs(Array.isArray(res?.data) ? res.data : []);
      }
    } catch (err: any) {
      setFeedback({ type: 'err', text: err?.message || 'Failed to load Admin dashboard.' });
    } finally {
      setLoading(false);
    }
  }, [client, subTab, q, includeDeleted]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadData();
    }, 180);
    return () => clearTimeout(timer);
  }, [loadData]);

  const runAdminAction = async (fn: () => Promise<any>, okText: string) => {
    setFeedback(null);
    try {
      await fn();
      setFeedback({ type: 'ok', text: okText });
      await loadData();
    } catch (err: any) {
      setFeedback({ type: 'err', text: err?.message || 'Admin action failed.' });
    }
  };

  const pendingTotal = pendingUnis.length + pendingCols.length + restoreRequests.length;

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={loading} onRefresh={() => void loadData()} tintColor={MOBILE_THEME.colors.primary} />
      }
    >
      <View style={styles.topRow}>
        <TouchableOpacity style={styles.backBtn} onPress={onBack}>
          <Ionicons name="arrow-back" size={14} color={MOBILE_THEME.colors.primary} />
          <Text style={styles.backText}>Back</Text>
        </TouchableOpacity>
        <Text style={styles.pageTitle}>Admin Control Center</Text>
        <TouchableOpacity
          style={styles.syncBtn}
          onPress={() =>
            void runAdminAction(() => client.reloadFromDatabase(), 'Reloaded live PostgreSQL catalog.')
          }
        >
          <Ionicons name="sync-outline" size={14} color="#FFFFFF" />
          <Text style={styles.syncText}>Sync DB</Text>
        </TouchableOpacity>
      </View>

      {/* Stats Grid */}
      <View style={styles.statsGrid}>
        {[
          { label: 'Universities', val: stats?.totals?.universities ?? 0 },
          { label: 'Colleges', val: stats?.totals?.colleges ?? 0 },
          { label: 'Courses', val: stats?.totals?.programs ?? 0 },
          { label: 'Apps', val: stats?.totals?.applications ?? 0 },
          { label: 'Users', val: stats?.totals?.users ?? 0 },
          { label: 'Approvals', val: pendingTotal },
        ].map((s) => (
          <View key={s.label} style={styles.statTile}>
            <Text style={styles.statVal}>{s.val}</Text>
            <Text style={styles.statLbl}>{s.label}</Text>
          </View>
        ))}
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabStrip}>
        {(
          [
            ['approvals', `Approvals (${pendingTotal})`],
            ['universities', 'Universities'],
            ['colleges', 'Colleges'],
            ['users', 'Users'],
            ['audit', 'Audit Logs'],
            ['export', 'Export'],
          ] as [AdminSubTab, string][]
        ).map(([key, label]) => (
          <TouchableOpacity
            key={key}
            onPress={() => { setSubTab(key); setQ(''); }}
            style={[styles.tabPill, subTab === key && styles.tabPillActive]}
          >
            <Text style={[styles.tabPillText, subTab === key && styles.tabPillTextActive]}>{label}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {feedback && (
        <View style={[styles.feedback, feedback.type === 'ok' ? styles.feedbackOk : styles.feedbackErr]}>
          <Text style={feedback.type === 'ok' ? styles.okText : styles.errText}>{feedback.text}</Text>
        </View>
      )}

      {(subTab === 'universities' || subTab === 'colleges' || subTab === 'users' || subTab === 'audit') && (
        <View style={styles.filterBox}>
          <TextInput
            value={q}
            onChangeText={setQ}
            placeholder={`Search ${subTab}...`}
            placeholderTextColor={MOBILE_THEME.colors.textMuted}
            style={styles.input}
          />
          {(subTab === 'universities' || subTab === 'colleges') && (
            <View style={styles.switchRow}>
              <Text style={styles.muted}>Include soft-deleted records</Text>
              <Switch value={includeDeleted} onValueChange={setIncludeDeleted} />
            </View>
          )}
        </View>
      )}

      {loading && <ActivityIndicator color={MOBILE_THEME.colors.primary} />}

      {subTab === 'approvals' && (
        <View style={styles.sectionGap}>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>
              Soft-Deleted Restore &amp; Approval Requests ({restoreRequests.length})
            </Text>
            {restoreRequests.length === 0 ? (
              <Text style={styles.muted}>No pending restore requests.</Text>
            ) : (
              restoreRequests.map((req) => (
                <View key={req.id} style={styles.itemBlock}>
                  <Text style={styles.itemTitle}>{req.entityType}: {req.name}</Text>
                  <Text style={styles.muted}>{req.email || 'Institution'} • {req.reason || 'No note provided'}</Text>
                  <TouchableOpacity
                    style={styles.approveBtn}
                    onPress={() =>
                      void runAdminAction(
                        () =>
                          req.entityType === 'UNIVERSITY'
                            ? client.restoreUniversity(req.entityId || req.id)
                            : client.restoreCollege(req.entityId || req.id),
                        `Restored & approved ${req.name}.`,
                      )
                    }
                  >
                    <Text style={styles.btnText}>Approve &amp; Restore</Text>
                  </TouchableOpacity>
                </View>
              ))
            )}
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>
              Pending Registrations ({pendingUnis.length + pendingCols.length})
            </Text>
            {pendingUnis.length + pendingCols.length === 0 ? (
              <Text style={styles.muted}>No pending university or college registrations.</Text>
            ) : (
              <>
                {pendingUnis.map((u) => (
                  <View key={u.id} style={styles.itemBlock}>
                    <Text style={styles.itemTitle}>UNIVERSITY: {u.name}</Text>
                    <View style={styles.row2}>
                      <TouchableOpacity
                        style={styles.approveBtn}
                        onPress={() => void runAdminAction(() => client.updateUniversityApproval(u.id, 'APPROVED'), `Approved ${u.name}.`)}
                      >
                        <Text style={styles.btnText}>Approve</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.rejectBtn}
                        onPress={() => void runAdminAction(() => client.updateUniversityApproval(u.id, 'REJECTED'), `Rejected ${u.name}.`)}
                      >
                        <Text style={styles.btnText}>Reject</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ))}
                {pendingCols.map((c) => (
                  <View key={c.id} style={styles.itemBlock}>
                    <Text style={styles.itemTitle}>COLLEGE: {c.name}</Text>
                    <View style={styles.row2}>
                      <TouchableOpacity
                        style={styles.approveBtn}
                        onPress={() => void runAdminAction(() => client.updateCollegeApproval(c.id, 'APPROVED'), `Approved ${c.name}.`)}
                      >
                        <Text style={styles.btnText}>Approve</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.rejectBtn}
                        onPress={() => void runAdminAction(() => client.updateCollegeApproval(c.id, 'REJECTED'), `Rejected ${c.name}.`)}
                      >
                        <Text style={styles.btnText}>Reject</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ))}
              </>
            )}
          </View>
        </View>
      )}

      {subTab === 'universities' && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Universities ({universities.length})</Text>
          {universities.map((u) => (
            <View key={u.id} style={styles.itemBlock}>
              <Text style={styles.itemTitle}>{u.name}</Text>
              <Text style={styles.muted}>{u.approvalStatus} {u.deletedAt ? '• Soft-Deleted' : ''}</Text>
              {u.deletedAt ? (
                <TouchableOpacity
                  style={styles.approveBtn}
                  onPress={() => void runAdminAction(() => client.restoreUniversity(u.id), `Restored ${u.name}.`)}
                >
                  <Text style={styles.btnText}>Restore</Text>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  style={styles.rejectBtn}
                  onPress={() => void runAdminAction(() => client.softDeleteUniversity(u.id), `Soft-deleted ${u.name}.`)}
                >
                  <Text style={styles.btnText}>Soft Delete</Text>
                </TouchableOpacity>
              )}
            </View>
          ))}
        </View>
      )}

      {subTab === 'colleges' && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Colleges ({colleges.length})</Text>
          {colleges.map((c) => (
            <View key={c.id} style={styles.itemBlock}>
              <Text style={styles.itemTitle}>{c.name}</Text>
              <Text style={styles.muted}>{c.approvalStatus} {c.deletedAt ? '• Soft-Deleted' : ''}</Text>
              {c.deletedAt ? (
                <TouchableOpacity
                  style={styles.approveBtn}
                  onPress={() => void runAdminAction(() => client.restoreCollege(c.id), `Restored ${c.name}.`)}
                >
                  <Text style={styles.btnText}>Restore</Text>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  style={styles.rejectBtn}
                  onPress={() => void runAdminAction(() => client.softDeleteCollege(c.id), `Soft-deleted ${c.name}.`)}
                >
                  <Text style={styles.btnText}>Soft Delete</Text>
                </TouchableOpacity>
              )}
            </View>
          ))}
        </View>
      )}

      {subTab === 'users' && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Accounts ({users.length})</Text>
          {users.map((u) => (
            <View key={u.id} style={styles.itemBlock}>
              <Text style={styles.itemTitle}>{u.fullName} ({u.role})</Text>
              <Text style={styles.muted}>{u.email} • {u.status}</Text>
              {u.role !== 'ADMIN' && (
                <TouchableOpacity
                  style={u.status === 'ACTIVE' ? styles.rejectBtn : styles.approveBtn}
                  onPress={() =>
                    void runAdminAction(
                      () => client.updateAdminUserStatus(u.id, u.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE'),
                      `Updated ${u.fullName} status.`,
                    )
                  }
                >
                  <Text style={styles.btnText}>{u.status === 'ACTIVE' ? 'Suspend Account' : 'Activate Account'}</Text>
                </TouchableOpacity>
              )}
            </View>
          ))}
        </View>
      )}

      {subTab === 'audit' && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Audit Logs ({auditLogs.length})</Text>
          {auditLogs.map((log) => (
            <View key={log.id} style={styles.itemBlock}>
              <Text style={styles.itemTitle}>{log.action}</Text>
              <Text style={styles.muted}>{log.actorRole} • {log.entityType} • {String(log.createdAt || '').slice(0, 16)}</Text>
            </View>
          ))}
        </View>
      )}

      {subTab === 'export' && (
        <MobileExportPanel
          client={client}
          roleLabel="Admin"
          datasets={ADMIN_EXPORT_DATASETS}
          showIncludeDeleted={true}
        />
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
  syncBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#059669',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  syncText: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  statTile: {
    width: '31.5%',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.accentBorder,
    padding: 10,
  },
  statVal: { fontSize: 18, fontWeight: '800', color: MOBILE_THEME.colors.primary },
  statLbl: { fontSize: 11, fontWeight: '600', color: MOBILE_THEME.colors.textMuted },
  tabStrip: { flexGrow: 0 },
  tabPill: {
    marginRight: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.accentBorder,
  },
  tabPillActive: { backgroundColor: MOBILE_THEME.colors.primary, borderColor: MOBILE_THEME.colors.primary },
  tabPillText: { fontSize: 12, fontWeight: '700', color: MOBILE_THEME.colors.text },
  tabPillTextActive: { color: '#FFFFFF' },
  feedback: { borderRadius: 10, padding: 10 },
  feedbackOk: { backgroundColor: '#DCFCE7' },
  feedbackErr: { backgroundColor: '#FEE2E2' },
  okText: { color: '#166534', fontSize: 12, fontWeight: '700' },
  errText: { color: '#991B1B', fontSize: 12, fontWeight: '700' },
  filterBox: { backgroundColor: '#FFFFFF', borderRadius: 14, borderWidth: 1, borderColor: MOBILE_THEME.colors.accentBorder, padding: 12, gap: 8 },
  input: {
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.accentBorder,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    color: MOBILE_THEME.colors.text,
  },
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sectionGap: { gap: 12 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.accentBorder,
    padding: 14,
    gap: 10,
  },
  cardTitle: { fontSize: 15, fontWeight: '800', color: MOBILE_THEME.colors.text },
  itemBlock: { borderTopWidth: 1, borderTopColor: '#F1F5F9', paddingTop: 10, gap: 6 },
  itemTitle: { fontSize: 13, fontWeight: '700', color: MOBILE_THEME.colors.text },
  muted: { fontSize: 12, color: MOBILE_THEME.colors.textMuted },
  row2: { flexDirection: 'row', gap: 8 },
  approveBtn: { flex: 1, backgroundColor: '#059669', borderRadius: 10, paddingVertical: 9, alignItems: 'center' },
  rejectBtn: { flex: 1, backgroundColor: MOBILE_THEME.colors.danger, borderRadius: 10, paddingVertical: 9, alignItems: 'center' },
  btnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 12 },
});
