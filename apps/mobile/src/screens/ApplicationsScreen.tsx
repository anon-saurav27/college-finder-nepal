import React, { useEffect, useState } from 'react';
import {
  Alert,
  Button,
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

interface ApplicationsScreenProps {
  client: MobileApiClient;
  onGoProfile: () => void;
  onOpenOffering?: (offeringId: string) => void;
  onGoSearch?: () => void;
}

function getStatusBadgeStyle(status: string) {
  if (status === 'ACCEPTED') {
    return { bg: '#DCFCE7', text: '#166534' };
  }
  if (status === 'REJECTED' || status === 'WITHDRAWN') {
    return { bg: '#FEE2E2', text: '#991B1B' };
  }
  if (status === 'UNDER_REVIEW') {
    return { bg: '#FEF3C7', text: '#92400E' };
  }
  return { bg: MOBILE_THEME.colors.accentBg, text: MOBILE_THEME.colors.primary };
}

export function ApplicationsScreen({
  client,
  onGoProfile,
  onOpenOffering,
  onGoSearch,
}: ApplicationsScreenProps) {
  const [page,setPage] = useState(1);
  const [total,setTotal] = useState(0);
  const [pages,setPages] = useState(1);
  const [apps, setApps] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadApps = async () => {
    const token = await client.getAccessToken();
    if (!token) {
      setApps([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await client.getMyApplications(page);
      setTotal(res.meta.total); setPages(res.meta.totalPages);
      setApps(Array.isArray(res?.data) ? res.data : []);
    } catch (err: any) {
      setError(err?.message || 'Unable to load applications.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadApps();
  }, [client,page]);

  const handleWithdraw = async (id: string) => {
    setError(null);
    try {
      await client.withdrawApplication(id);
      await loadApps();
    } catch (err: any) {
      setError(err?.message || 'Failed to withdraw.');
    }
  };

  const handleDownloadReceipt = async (appId: string) => {
    setError(null);
    setDownloadingId(appId);
    try {
      const link = await client.createApplicationReceiptLink(appId);
      await Linking.openURL(link.url);
    } catch {
      setError('Could not download the receipt PDF right now. Please try again.');
    } finally {
      setDownloadingId(null);
    }
  };

  if (!client.currentUser) {
    return (
      <View style={styles.emptyCard}>
        <Ionicons name="lock-closed-outline" size={28} color={MOBILE_THEME.colors.primary} />
        <Text style={styles.sectionTitle}>Sign In to Track Applications</Text>
        <Text style={styles.muted}>
          Track admission status updates, college notes, and submission history in real time.
        </Text>
        <TouchableOpacity style={styles.primaryBtn} onPress={onGoProfile}>
          <Ionicons name="person-outline" size={15} color="#FFFFFF" />
          <Text style={styles.primaryBtnText}>Go to Profile</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={loading} onRefresh={() => void loadApps()} />
      }
    >
      <Text style={styles.sectionTitle}>My Applications ({total})</Text>
      {error && <Text style={styles.errorText}>{error}</Text>}

      {!loading && apps.length === 0 && (
        <View style={styles.emptyCard}>
          <Ionicons name="document-text-outline" size={28} color={MOBILE_THEME.colors.primary} />
          <Text style={styles.cardTitle}>No applications submitted yet</Text>
          <Text style={styles.muted}>
            Explore courses across 1,560+ colleges and submit your Common Application in seconds.
          </Text>
          {onGoSearch && (
            <TouchableOpacity style={styles.primaryBtn} onPress={onGoSearch}>
              <Ionicons name="search-outline" size={15} color="#FFFFFF" />
              <Text style={styles.primaryBtnText}>Browse Courses</Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      {apps.map((app) => {
        const badge = getStatusBadgeStyle(app.status);
        const offeringId = app.collegeProgramId || app.offering?.id;
        return (
          <View key={app.id} style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <Text style={[styles.cardTitle, { flex: 1 }]}>
                {app.offering?.program?.name || 'Program'}
              </Text>
              <View style={[styles.statusBadge, { backgroundColor: badge.bg }]}>
                <Text style={[styles.statusBadgeText, { color: badge.text }]}>
                  {String(app.status).replace(/_/g, ' ')}
                </Text>
              </View>
            </View>
            <Text style={styles.muted}>
              {app.offering?.college?.name || 'College'} • {app.preferredIntake || 'Intake'}
            </Text>
            {app.award && <View>
              <Text style={styles.muted}>Program fee: {app.award.currency} {app.award.programFee.toLocaleString()}</Text>
              <Text style={styles.muted}>Tuition scholarship ({app.award.scholarshipPct}%): {app.award.currency} {app.award.scholarshipAmount.toLocaleString()}</Text>
              <Text style={styles.muted}>Additional fee waiver: {app.award.currency} {app.award.feeWaiver.toLocaleString()}</Text>
              <Text style={styles.cardTitle}>Program fee payable: {app.award.currency} {app.award.payable.toLocaleString()}</Text>
            </View>}
            {app.status === 'REJECTED' && !!app.rejectionRemarks && (
              <Text style={styles.errorText}>Rejection remarks: {app.rejectionRemarks}</Text>
            )}
            {(app.statusHistory || []).map((h: {id:string;toStatus:string;createdAt:string}) =>
              <Text key={h.id} style={styles.muted}>{h.createdAt.slice(0,10)} • {h.toStatus.replace(/_/g,' ')}</Text>)}
            <View style={styles.cardActions}>
              <View style={styles.leftActions}>
                {offeringId && onOpenOffering && (
                  <TouchableOpacity
                    style={styles.openLink}
                    onPress={() => onOpenOffering(offeringId)}
                  >
                    <Ionicons name="open-outline" size={14} color={MOBILE_THEME.colors.primary} />
                    <Text style={styles.openLinkText}>View Course</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity
                  style={styles.openLink}
                  disabled={downloadingId === app.id}
                  onPress={() => void handleDownloadReceipt(app.id)}
                >
                  <Ionicons name="document-text-outline" size={14} color={MOBILE_THEME.colors.primary} />
                  <Text style={styles.openLinkText}>
                    {downloadingId === app.id ? 'Preparing...' : 'Receipt PDF'}
                  </Text>
                </TouchableOpacity>
              </View>
              {app.status !== 'WITHDRAWN' && (
                <TouchableOpacity onPress={() => Alert.alert('Withdraw this application?', app.offering?.program?.name, [
                  {text:'Keep application',style:'cancel'},{text:'Withdraw',style:'destructive',onPress:() => void handleWithdraw(app.id)},
                ])}>
                  <Text style={styles.withdrawText}>Withdraw</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        );
      })}
      {pages > 1 && <View style={styles.cardActions}><Button title="Previous" disabled={loading || page <= 1} onPress={() => setPage(page-1)} />
        <Text>{page} / {pages}</Text><Button title="Next" disabled={loading || page >= pages} onPress={() => setPage(page+1)} /></View>}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  emptyCard: {
    margin: 16,
    padding: 20,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.accentBorder,
    gap: 10,
    alignItems: 'flex-start',
  },
  content: { padding: 16, paddingBottom: 32, gap: 10 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: MOBILE_THEME.colors.text },
  muted: { fontSize: 12, color: MOBILE_THEME.colors.textMuted },
  errorText: { fontSize: 12, color: MOBILE_THEME.colors.danger },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: MOBILE_THEME.colors.primary,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  primaryBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.accentBorder,
    gap: 6,
  },
  cardHeaderRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  cardTitle: { fontSize: 15, fontWeight: '700', color: MOBILE_THEME.colors.text },
  statusBadge: { borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3 },
  statusBadgeText: { fontSize: 10, fontWeight: '800' },
  cardActions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4, gap: 8 },
  leftActions: { flexDirection: 'row', alignItems: 'center', gap: 14, flexWrap: 'wrap' },
  openLink: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  openLinkText: { fontSize: 12, fontWeight: '700', color: MOBILE_THEME.colors.primary },
  withdrawText: { fontSize: 12, fontWeight: '700', color: MOBILE_THEME.colors.danger },
});
