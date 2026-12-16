import React, { useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { MobileApiClient } from '../services/mobile-client';
import { MOBILE_THEME } from '../theme/theme';

export type MobileExportDatasetId =
  | 'courses'
  | 'offerings'
  | 'colleges'
  | 'universities'
  | 'applications'
  | 'users'
  | 'all';

export interface MobileExportDatasetOption {
  id: MobileExportDatasetId;
  label: string;
  description: string;
}

interface MobileExportPanelProps {
  client: MobileApiClient;
  roleLabel: string;
  datasets: MobileExportDatasetOption[];
  showIncludeDeleted?: boolean;
}

export function MobileExportPanel({
  client,
  roleLabel,
  datasets,
  showIncludeDeleted = false,
}: MobileExportPanelProps) {
  const [includeDeleted, setIncludeDeleted] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const handleExport = async (
    datasetId: MobileExportDatasetId,
    format: 'csv' | 'xlsx' | 'pdf',
  ) => {
    const key = `${datasetId}:${format}`;
    setBusyKey(key);
    setStatusMsg(null);
    try {
      const link = await client.createExportDownloadLink(
        datasetId,
        format,
        showIncludeDeleted && includeDeleted,
      );
      await Linking.openURL(link.url);
      setStatusMsg({
        type: 'ok',
        text: `Opened download for ${link.filename} (${format.toUpperCase()}).`,
      });
    } catch (error: any) {
      setStatusMsg({
        type: 'err',
        text: error?.message || `Failed to prepare ${format.toUpperCase()} export.`,
      });
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.headerCard}>
        <Text style={styles.title}>{roleLabel} Export Center — CSV, Excel &amp; PDF</Text>
        <Text style={styles.subtitle}>
          Generate verified {roleLabel.toLowerCase()}-scoped downloads in CSV, Excel (.xlsx), or PDF.
        </Text>
        {showIncludeDeleted && (
          <View style={styles.switchRow}>
            <Text style={styles.switchLabel}>Include soft-deleted records</Text>
            <Switch value={includeDeleted} onValueChange={setIncludeDeleted} />
          </View>
        )}
      </View>

      {statusMsg && (
        <View style={[styles.feedback, statusMsg.type === 'ok' ? styles.feedbackOk : styles.feedbackErr]}>
          <Text style={statusMsg.type === 'ok' ? styles.okText : styles.errText}>
            {statusMsg.text}
          </Text>
        </View>
      )}

      {datasets.map((item) => (
        <View key={item.id} style={styles.card}>
          <Text style={styles.cardTitle}>{item.label}</Text>
          <Text style={styles.cardDesc}>{item.description}</Text>
          <View style={styles.btnRow}>
            {(
              [
                { format: 'csv', label: 'CSV', icon: 'download-outline', bg: '#1E293B' },
                { format: 'xlsx', label: 'Excel', icon: 'grid-outline', bg: '#059669' },
                { format: 'pdf', label: 'PDF', icon: 'document-text-outline', bg: MOBILE_THEME.colors.primary },
              ] as const
            ).map((btn) => {
              const key = `${item.id}:${btn.format}`;
              const isBusy = busyKey === key;
              return (
                <TouchableOpacity
                  key={btn.format}
                  disabled={busyKey !== null}
                  onPress={() => void handleExport(item.id, btn.format)}
                  style={[styles.fmtBtn, { backgroundColor: btn.bg }, busyKey !== null && !isBusy && styles.disabled]}
                >
                  {isBusy ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Ionicons name={btn.icon} size={14} color="#FFFFFF" />
                  )}
                  <Text style={styles.fmtBtnText}>{btn.label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 10 },
  headerCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.accentBorder,
    gap: 6,
  },
  title: { fontSize: 15, fontWeight: '800', color: MOBILE_THEME.colors.text },
  subtitle: { fontSize: 12, color: MOBILE_THEME.colors.textMuted },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  switchLabel: { fontSize: 12, fontWeight: '700', color: MOBILE_THEME.colors.text },
  feedback: { borderRadius: 10, padding: 10 },
  feedbackOk: { backgroundColor: '#DCFCE7' },
  feedbackErr: { backgroundColor: '#FEE2E2' },
  okText: { color: '#166534', fontSize: 12, fontWeight: '700' },
  errText: { color: '#991B1B', fontSize: 12, fontWeight: '700' },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.accentBorder,
    gap: 6,
  },
  cardTitle: { fontSize: 14, fontWeight: '700', color: MOBILE_THEME.colors.text },
  cardDesc: { fontSize: 12, color: MOBILE_THEME.colors.textMuted },
  btnRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
  fmtBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    borderRadius: 10,
    paddingVertical: 9,
  },
  fmtBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 12 },
  disabled: { opacity: 0.5 },
});
