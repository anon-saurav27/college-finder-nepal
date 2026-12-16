import React, { useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { MobileApiClient } from '../services/mobile-client';
import { MOBILE_THEME } from '../theme/theme';

interface SoftDeletedGateProps {
  client: MobileApiClient;
  institutionType: 'UNIVERSITY' | 'COLLEGE';
  institutionName?: string | null;
  deletedAt?: string | null;
  initialRequested?: boolean;
  initialRequestedAt?: string | null;
  initialReason?: string | null;
  onRecheck: () => Promise<void> | void;
  onLogout: () => Promise<void> | void;
}

export function SoftDeletedGate({
  client,
  institutionType,
  institutionName,
  deletedAt,
  initialRequested = false,
  initialRequestedAt = null,
  initialReason = null,
  onRecheck,
  onLogout,
}: SoftDeletedGateProps) {
  const [reason, setReason] = useState(initialReason || '');
  const [requested, setRequested] = useState(initialRequested);
  const [requestedAt, setRequestedAt] = useState<string | null>(initialRequestedAt);
  const [submitting, setSubmitting] = useState(false);
  const [checking, setChecking] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const label = institutionType === 'UNIVERSITY' ? 'University' : 'College';

  const handleSubmitRequest = async () => {
    setSubmitting(true);
    setMsg(null);
    setErr(null);
    try {
      const res =
        institutionType === 'UNIVERSITY'
          ? await client.requestUniversityRestore(reason)
          : await client.requestCollegeRestore(reason);
      setRequested(true);
      setRequestedAt(res?.restoreRequestedAt || new Date().toISOString());
      setMsg(
        res?.message ||
          'Restore & approval request submitted to the platform administrator.',
      );
    } catch (error: any) {
      setErr(error?.message || 'Could not submit restore request.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRecheck = async () => {
    setChecking(true);
    setMsg(null);
    setErr(null);
    try {
      await onRecheck();
    } finally {
      setChecking(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.card}>
        <View style={styles.headerBanner}>
          <Ionicons name="lock-closed" size={26} color="#B91C1C" />
          <View style={{ flex: 1 }}>
            <Text style={styles.bannerTitle}>
              {label} Account Soft-Deleted — Admin Approval Required
            </Text>
            <Text style={styles.bannerSub}>
              {institutionName || label}
              {deletedAt ? ` • Soft-deleted ${String(deletedAt).slice(0, 10)}` : ''}
            </Text>
          </View>
        </View>

        <Text style={styles.bodyText}>
          All dashboard edits, course publishing, admissions reviews, and data exports are locked
          until a System Administrator reviews and restores this {label.toLowerCase()} account.
        </Text>

        <View style={styles.contactBox}>
          <Ionicons name="mail-outline" size={16} color={MOBILE_THEME.colors.primary} />
          <Text style={styles.contactText}>
            Administrator Contact: admin@collegenepal.edu.np
          </Text>
        </View>

        {requested && (
          <View style={styles.pendingBox}>
            <Ionicons name="time-outline" size={16} color="#92400E" />
            <Text style={styles.pendingText}>
              Restore request pending Admin approval
              {requestedAt ? ` (submitted ${String(requestedAt).slice(0, 10)})` : ''}.
            </Text>
          </View>
        )}

        {msg && <Text style={styles.okText}>{msg}</Text>}
        {err && <Text style={styles.errText}>{err}</Text>}

        <Text style={styles.fieldLabel}>Reason for Restoration / Note to Admin (optional)</Text>
        <TextInput
          value={reason}
          onChangeText={setReason}
          multiline
          numberOfLines={3}
          placeholder={`Explain why ${institutionName || 'this account'} should be restored...`}
          placeholderTextColor={MOBILE_THEME.colors.textMuted}
          style={styles.input}
        />

        <TouchableOpacity
          style={styles.primaryBtn}
          disabled={submitting}
          onPress={() => void handleSubmitRequest()}
        >
          {submitting ? (
            <ActivityIndicator color="#FFFFFF" size="small" />
          ) : (
            <Ionicons name="send-outline" size={15} color="#FFFFFF" />
          )}
          <Text style={styles.primaryBtnText}>
            {requested ? 'Update Restore & Approval Request' : 'Submit Restore & Approval Request'}
          </Text>
        </TouchableOpacity>

        <View style={styles.rowActions}>
          <TouchableOpacity
            style={styles.secondaryBtn}
            disabled={checking}
            onPress={() => void handleRecheck()}
          >
            <Ionicons name="refresh-outline" size={15} color={MOBILE_THEME.colors.primary} />
            <Text style={styles.secondaryBtnText}>
              {checking ? 'Checking...' : 'Check Status'}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.logoutBtn} onPress={() => void onLogout()}>
            <Ionicons name="log-out-outline" size={15} color="#FFFFFF" />
            <Text style={styles.primaryBtnText}>Sign Out</Text>
          </TouchableOpacity>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, paddingBottom: 32 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#FECACA',
    padding: 16,
    gap: 12,
  },
  headerBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FEF2F2',
    borderRadius: 12,
    padding: 12,
  },
  bannerTitle: { fontSize: 14, fontWeight: '800', color: '#991B1B' },
  bannerSub: { fontSize: 12, color: '#B91C1C', marginTop: 2 },
  bodyText: { fontSize: 12, color: MOBILE_THEME.colors.textMuted, lineHeight: 18 },
  contactBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: MOBILE_THEME.colors.accentBg,
    borderRadius: 10,
    padding: 10,
  },
  contactText: { fontSize: 12, fontWeight: '700', color: MOBILE_THEME.colors.primary, flex: 1 },
  pendingBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FEF3C7',
    borderRadius: 10,
    padding: 10,
  },
  pendingText: { fontSize: 12, fontWeight: '700', color: '#92400E', flex: 1 },
  okText: { fontSize: 12, fontWeight: '700', color: MOBILE_THEME.colors.success },
  errText: { fontSize: 12, fontWeight: '700', color: MOBILE_THEME.colors.danger },
  fieldLabel: { fontSize: 12, fontWeight: '700', color: MOBILE_THEME.colors.text },
  input: {
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.accentBorder,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: MOBILE_THEME.colors.text,
    minHeight: 74,
    textAlignVertical: 'top',
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: MOBILE_THEME.colors.primary,
    borderRadius: 12,
    paddingVertical: 12,
  },
  primaryBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  rowActions: { flexDirection: 'row', gap: 10 },
  secondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: MOBILE_THEME.colors.accentBg,
    borderRadius: 10,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.accentBorder,
  },
  secondaryBtnText: { color: MOBILE_THEME.colors.primary, fontWeight: '700', fontSize: 12 },
  logoutBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: MOBILE_THEME.colors.danger,
    borderRadius: 10,
    paddingVertical: 10,
  },
});
