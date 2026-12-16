import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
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
import { StructureType } from '@collegenepal/shared';
import { MobileApiClient } from '../services/mobile-client';
import { MOBILE_THEME } from '../theme/theme';
import { SoftDeletedGate } from '../components/SoftDeletedGate';
import { MobileExportDatasetOption, MobileExportPanel } from '../components/MobileExportPanel';

interface UniversityPortalScreenProps {
  client: MobileApiClient;
  onBack: () => void;
  onLogout: () => Promise<void> | void;
  onOpenCollege?: (collegeIdOrSlug: string) => void;
}

type UniSubTab = 'programs' | 'syllabus' | 'colleges' | 'profile' | 'export';

const UNI_EXPORT_DATASETS: MobileExportDatasetOption[] = [
  { id: 'courses', label: 'University Courses / Programs', description: 'Academic degrees, credits, syllabus terms & subjects.' },
  { id: 'colleges', label: 'Affiliated Colleges', description: 'All affiliated colleges with district & approval status.' },
  { id: 'universities', label: 'University Profile Data', description: 'Official profile, contact info, and catalog totals.' },
  { id: 'offerings', label: 'Affiliated Course Offerings', description: 'Seats, fees (NPR), scholarships & intakes across colleges.' },
  { id: 'applications', label: 'Student Applications', description: 'Student applications submitted across affiliated colleges.' },
  { id: 'all', label: 'All University Data Bundle', description: 'Combined workbook/PDF of your university catalog.' },
];

export function UniversityPortalScreen({
  client,
  onBack,
  onLogout,
  onOpenCollege,
}: UniversityPortalScreenProps) {
  const [subTab, setSubTab] = useState<UniSubTab>('programs');
  const [university, setUniversity] = useState<any>(null);
  const [programs, setPrograms] = useState<any[]>([]);
  const [levels, setLevels] = useState<{ id: string; name: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Create program form
  const [progName, setProgName] = useState('');
  const [progCode, setProgCode] = useState('');
  const [levelId, setLevelId] = useState('');
  const [structureType, setStructureType] = useState<StructureType>(StructureType.SEMESTER);
  const [durationUnits, setDurationUnits] = useState('8');
  const [baseEligibility, setBaseEligibility] = useState('');
  const [progQ, setProgQ] = useState('');

  // Syllabus editor
  const [selectedProgId, setSelectedProgId] = useState('');
  const [programDetail, setProgramDetail] = useState<any>(null);
  const [termNumber, setTermNumber] = useState('1');
  const [termTitle, setTermTitle] = useState('');
  const [selectedTermId, setSelectedTermId] = useState('');
  const [subCode, setSubCode] = useState('');
  const [subName, setSubName] = useState('');
  const [subCredits, setSubCredits] = useState('3');
  const [subElective, setSubElective] = useState(false);

  // Affiliated colleges
  const [colleges, setColleges] = useState<any[]>([]);
  const [colTotal, setColTotal] = useState(0);
  const [colPage, setColPage] = useState(1);
  const [colQ, setColQ] = useState('');

  // Profile form
  const [website, setWebsite] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [address, setAddress] = useState('');
  const [description, setDescription] = useState('');

  const loadPortal = useCallback(async () => {
    setLoading(true);
    try {
      const [uniRes, lvlRes] = await Promise.all([
        client.getMyUniversity(),
        client.getProgramLevels().catch(() => []),
      ]);
      setUniversity(uniRes);
      const progs = Array.isArray(uniRes?.programs) ? uniRes.programs : [];
      setPrograms(progs);
      if (Array.isArray(lvlRes) && lvlRes.length > 0) {
        setLevels(lvlRes);
        setLevelId((prev) => prev || lvlRes[0].id);
      }
      if (progs.length > 0) {
        setSelectedProgId((prev) => prev || progs[0].id);
      }
      setWebsite(uniRes?.website || '');
      setContactEmail(uniRes?.contactEmail || '');
      setContactPhone(uniRes?.contactPhone || '');
      setAddress(uniRes?.address || '');
      setDescription(uniRes?.description || '');
    } catch (err: any) {
      setFeedback({ type: 'err', text: err?.message || 'Could not load university portal.' });
    } finally {
      setLoading(false);
    }
  }, [client]);

  useEffect(() => {
    void loadPortal();
  }, [loadPortal]);

  useEffect(() => {
    if (!university?.id || university?.isSoftDeleted) return;
    let active = true;
    client
      .getUniversityAffiliatedColleges(university.id, colPage, 10, colQ)
      .then((res) => {
        if (!active) return;
        setColleges(Array.isArray(res?.data) ? res.data : []);
        setColTotal(res?.meta?.total ?? 0);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [client, university?.id, university?.isSoftDeleted, colPage, colQ]);

  const loadProgramDetail = useCallback(async () => {
    if (!selectedProgId) return;
    try {
      const d = await client.getProgramDetail(selectedProgId);
      setProgramDetail(d);
      const terms = Array.isArray(d?.terms) ? d.terms : [];
      if (terms.length > 0) {
        setSelectedTermId((prev) => (terms.some((t: any) => t.id === prev) ? prev : terms[0].id));
      } else {
        setSelectedTermId('');
      }
    } catch {
      setProgramDetail(null);
    }
  }, [client, selectedProgId]);

  useEffect(() => {
    if (subTab === 'syllabus' && selectedProgId) {
      void loadProgramDetail();
    }
  }, [subTab, selectedProgId, loadProgramDetail]);

  const filteredPrograms = useMemo(() => {
    const q = progQ.trim().toLowerCase();
    if (!q) return programs;
    return programs.filter((p) => `${p.name} ${p.code} ${p.levelName || ''}`.toLowerCase().includes(q));
  }, [programs, progQ]);

  if (loading && !university) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={MOBILE_THEME.colors.primary} />
      </View>
    );
  }

  if (university?.isSoftDeleted || client.currentUser?.institutionDeleted) {
    return (
      <SoftDeletedGate
        client={client}
        institutionType="UNIVERSITY"
        institutionName={university?.name || client.currentUser?.deletedInstitutionName}
        deletedAt={university?.deletedAt || client.currentUser?.deletedAt}
        initialRequested={Boolean(university?.restoreRequested ?? client.currentUser?.restoreRequested)}
        initialRequestedAt={university?.restoreRequestedAt || client.currentUser?.restoreRequestedAt}
        initialReason={university?.restoreRequestReason}
        onRecheck={loadPortal}
        onLogout={onLogout}
      />
    );
  }

  const handleCreateProgram = async () => {
    setFeedback(null);
    try {
      const created = await client.createProgram({
        levelId: levelId || undefined,
        name: progName.trim(),
        code: progCode.trim(),
        structureType,
        durationUnits: Number(durationUnits) || 8,
        baseEligibility: baseEligibility.trim() || undefined,
      });
      setProgName('');
      setProgCode('');
      setBaseEligibility('');
      setSelectedProgId(created.id);
      setFeedback({ type: 'ok', text: `Created program "${created.name}".` });
      await loadPortal();
    } catch (err: any) {
      setFeedback({ type: 'err', text: err?.message || 'Failed to create program.' });
    }
  };

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={loading} onRefresh={() => void loadPortal()} tintColor={MOBILE_THEME.colors.primary} />
      }
    >
      <View style={styles.topRow}>
        <TouchableOpacity style={styles.backBtn} onPress={onBack}>
          <Ionicons name="arrow-back" size={14} color={MOBILE_THEME.colors.primary} />
          <Text style={styles.backText}>Back</Text>
        </TouchableOpacity>
        <Text style={styles.pageTitle} numberOfLines={1}>
          {university?.name || 'University Portal'}
        </Text>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabStrip}>
        {(
          [
            ['programs', `Programs (${programs.length})`],
            ['syllabus', 'Syllabus'],
            ['colleges', `Colleges (${colTotal})`],
            ['profile', 'Profile'],
            ['export', 'Export'],
          ] as [UniSubTab, string][]
        ).map(([key, label]) => (
          <TouchableOpacity
            key={key}
            onPress={() => setSubTab(key)}
            style={[styles.tabPill, subTab === key && styles.tabPillActive]}
          >
            <Text style={[styles.tabPillText, subTab === key && styles.tabPillTextActive]}>
              {label}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {feedback && (
        <View style={[styles.feedback, feedback.type === 'ok' ? styles.feedbackOk : styles.feedbackErr]}>
          <Text style={feedback.type === 'ok' ? styles.okText : styles.errText}>{feedback.text}</Text>
        </View>
      )}

      {subTab === 'programs' && (
        <View style={styles.sectionGap}>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Create Academic Program</Text>
            <TextInput value={progName} onChangeText={setProgName} placeholder="Program Name (e.g. Bachelor in Data Science)" placeholderTextColor={MOBILE_THEME.colors.textMuted} style={styles.input} />
            <View style={styles.row2}>
              <TextInput value={progCode} onChangeText={setProgCode} placeholder="Code (e.g. BDS)" placeholderTextColor={MOBILE_THEME.colors.textMuted} style={[styles.input, { flex: 1 }]} />
              <TextInput value={durationUnits} onChangeText={setDurationUnits} keyboardType="number-pad" placeholder="Units (8)" placeholderTextColor={MOBILE_THEME.colors.textMuted} style={[styles.input, { width: 90 }]} />
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {levels.map((lvl) => (
                <TouchableOpacity
                  key={lvl.id}
                  onPress={() => setLevelId(lvl.id)}
                  style={[styles.chip, levelId === lvl.id && styles.chipActive]}
                >
                  <Text style={[styles.chipText, levelId === lvl.id && styles.chipTextActive]}>{lvl.name}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
            <View style={styles.row2}>
              {[StructureType.SEMESTER, StructureType.YEARLY].map((st) => (
                <TouchableOpacity
                  key={st}
                  onPress={() => setStructureType(st)}
                  style={[styles.chip, structureType === st && styles.chipActive]}
                >
                  <Text style={[styles.chipText, structureType === st && styles.chipTextActive]}>{st}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <TextInput value={baseEligibility} onChangeText={setBaseEligibility} placeholder="Base Eligibility (optional)" placeholderTextColor={MOBILE_THEME.colors.textMuted} style={styles.input} />
            <TouchableOpacity style={styles.primaryBtn} onPress={() => void handleCreateProgram()}>
              <Text style={styles.primaryBtnText}>Save Program</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>University Programs ({filteredPrograms.length})</Text>
            <TextInput value={progQ} onChangeText={setProgQ} placeholder="Filter programs..." placeholderTextColor={MOBILE_THEME.colors.textMuted} style={styles.input} />
            {filteredPrograms.map((p) => (
              <View key={p.id} style={styles.rowItem}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.itemTitle}>{p.name} ({p.code})</Text>
                  <Text style={styles.muted}>{p.levelName || 'Degree'} • {p.structureType} • {p.durationUnits} units</Text>
                </View>
                <TouchableOpacity
                  onPress={() =>
                    Alert.alert('Delete program?', p.name, [
                      { text: 'Cancel', style: 'cancel' },
                      {
                        text: 'Delete',
                        style: 'destructive',
                        onPress: async () => {
                          try {
                            await client.deleteProgram(p.id);
                            setFeedback({ type: 'ok', text: `Removed "${p.name}".` });
                            await loadPortal();
                          } catch (err: any) {
                            setFeedback({ type: 'err', text: err?.message || 'Delete failed.' });
                          }
                        },
                      },
                    ])
                  }
                >
                  <Ionicons name="trash-outline" size={18} color={MOBILE_THEME.colors.danger} />
                </TouchableOpacity>
              </View>
            ))}
          </View>
        </View>
      )}

      {subTab === 'syllabus' && (
        <View style={styles.sectionGap}>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Select Program</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {programs.map((p) => (
                <TouchableOpacity
                  key={p.id}
                  onPress={() => setSelectedProgId(p.id)}
                  style={[styles.chip, selectedProgId === p.id && styles.chipActive]}
                >
                  <Text style={[styles.chipText, selectedProgId === p.id && styles.chipTextActive]}>{p.code || p.name}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <Text style={styles.fieldLabel}>Add Year / Semester Term</Text>
            <View style={styles.row2}>
              <TextInput value={termNumber} onChangeText={setTermNumber} keyboardType="number-pad" placeholder="Term #" placeholderTextColor={MOBILE_THEME.colors.textMuted} style={[styles.input, { width: 85 }]} />
              <TextInput value={termTitle} onChangeText={setTermTitle} placeholder="Title (e.g. Semester I)" placeholderTextColor={MOBILE_THEME.colors.textMuted} style={[styles.input, { flex: 1 }]} />
            </View>
            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={async () => {
                if (!selectedProgId) return;
                setFeedback(null);
                try {
                  const type = programDetail?.structureType === 'YEARLY' ? 'YEAR' : 'SEMESTER';
                  await client.addProgramTerm(selectedProgId, {
                    type,
                    termNumber: Number(termNumber) || 1,
                    title: termTitle.trim() || undefined,
                  });
                  setTermTitle('');
                  setFeedback({ type: 'ok', text: 'Syllabus term added.' });
                  await loadProgramDetail();
                } catch (err: any) {
                  setFeedback({ type: 'err', text: err?.message || 'Could not add term.' });
                }
              }}
            >
              <Text style={styles.primaryBtnText}>Add Term</Text>
            </TouchableOpacity>
          </View>

          {Array.isArray(programDetail?.terms) && programDetail.terms.length > 0 && (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Add Subject to Term</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                {programDetail.terms.map((t: any) => (
                  <TouchableOpacity
                    key={t.id}
                    onPress={() => setSelectedTermId(t.id)}
                    style={[styles.chip, selectedTermId === t.id && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, selectedTermId === t.id && styles.chipTextActive]}>
                      {t.title || `Term ${t.termNumber}`}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
              <View style={styles.row2}>
                <TextInput value={subCode} onChangeText={setSubCode} placeholder="Code (CSC101)" placeholderTextColor={MOBILE_THEME.colors.textMuted} style={[styles.input, { flex: 1 }]} />
                <TextInput value={subCredits} onChangeText={setSubCredits} keyboardType="decimal-pad" placeholder="Credits (3)" placeholderTextColor={MOBILE_THEME.colors.textMuted} style={[styles.input, { width: 95 }]} />
              </View>
              <TextInput value={subName} onChangeText={setSubName} placeholder="Subject Name" placeholderTextColor={MOBILE_THEME.colors.textMuted} style={styles.input} />
              <View style={styles.switchRow}>
                <Text style={styles.fieldLabel}>Elective Subject</Text>
                <Switch value={subElective} onValueChange={setSubElective} />
              </View>
              <TouchableOpacity
                style={styles.primaryBtn}
                onPress={async () => {
                  if (!selectedTermId) return;
                  setFeedback(null);
                  try {
                    await client.addTermSubject(selectedTermId, {
                      code: subCode.trim(),
                      name: subName.trim(),
                      creditHours: Number(subCredits) || 3,
                      isElective: subElective,
                    });
                    setSubCode('');
                    setSubName('');
                    setFeedback({ type: 'ok', text: 'Subject added to syllabus.' });
                    await loadProgramDetail();
                  } catch (err: any) {
                    setFeedback({ type: 'err', text: err?.message || 'Could not add subject.' });
                  }
                }}
              >
                <Text style={styles.primaryBtnText}>Add Subject</Text>
              </TouchableOpacity>

              {programDetail.terms.map((t: any) => (
                <View key={t.id} style={styles.termBlock}>
                  <Text style={styles.itemTitle}>{t.title || `Term ${t.termNumber}`}</Text>
                  {(t.subjects || []).map((s: any) => (
                    <Text key={s.id} style={styles.muted}>• {s.code}: {s.name} ({s.creditHours} Cr)</Text>
                  ))}
                </View>
              ))}
            </View>
          )}
        </View>
      )}

      {subTab === 'colleges' && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Affiliated Colleges ({colTotal})</Text>
          <TextInput value={colQ} onChangeText={(v) => { setColQ(v); setColPage(1); }} placeholder="Search affiliated colleges..." placeholderTextColor={MOBILE_THEME.colors.textMuted} style={styles.input} />
          {colleges.map((c) => (
            <View key={c.id} style={styles.colItem}>
              <TouchableOpacity onPress={() => onOpenCollege?.(c.slug || c.id)}>
                <Text style={styles.itemTitle}>{c.name}</Text>
                <Text style={styles.muted}>{c.address || 'Nepal'} • Affiliation: {c.affiliationStatus}</Text>
              </TouchableOpacity>
              <View style={styles.row2}>
                <TouchableOpacity
                  style={styles.approveBtn}
                  onPress={async () => {
                    try {
                      await client.updateCollegeAffiliation(university.id, c.id, 'APPROVED');
                      setFeedback({ type: 'ok', text: `Approved ${c.name}.` });
                      await loadPortal();
                    } catch (err: any) {
                      setFeedback({ type: 'err', text: err?.message || 'Action failed.' });
                    }
                  }}
                >
                  <Text style={styles.primaryBtnText}>Approve</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.rejectBtn}
                  onPress={async () => {
                    try {
                      await client.updateCollegeAffiliation(university.id, c.id, 'REJECTED');
                      setFeedback({ type: 'ok', text: `Rejected ${c.name}.` });
                      await loadPortal();
                    } catch (err: any) {
                      setFeedback({ type: 'err', text: err?.message || 'Action failed.' });
                    }
                  }}
                >
                  <Text style={styles.primaryBtnText}>Reject</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))}
          <View style={styles.row2}>
            <TouchableOpacity disabled={colPage <= 1} onPress={() => setColPage((p) => Math.max(1, p - 1))} style={[styles.pageBtn, colPage <= 1 && styles.disabled]}>
              <Text style={styles.pageBtnText}>Prev</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setColPage((p) => p + 1)} style={styles.pageBtn}>
              <Text style={styles.pageBtnText}>Next</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {subTab === 'profile' && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>University Profile</Text>
          <TextInput value={address} onChangeText={setAddress} placeholder="Address" placeholderTextColor={MOBILE_THEME.colors.textMuted} style={styles.input} />
          <TextInput value={contactEmail} onChangeText={setContactEmail} placeholder="Contact Email" placeholderTextColor={MOBILE_THEME.colors.textMuted} style={styles.input} />
          <TextInput value={contactPhone} onChangeText={setContactPhone} placeholder="Contact Phone" placeholderTextColor={MOBILE_THEME.colors.textMuted} style={styles.input} />
          <TextInput value={website} onChangeText={setWebsite} placeholder="Website (https://...)" placeholderTextColor={MOBILE_THEME.colors.textMuted} style={styles.input} />
          <TextInput value={description} onChangeText={setDescription} multiline numberOfLines={3} placeholder="Description" placeholderTextColor={MOBILE_THEME.colors.textMuted} style={styles.input} />
          <TouchableOpacity
            style={styles.primaryBtn}
            onPress={async () => {
              setFeedback(null);
              try {
                await client.updateUniversityProfile(university.id, {
                  address,
                  contactEmail: contactEmail || undefined,
                  contactPhone: contactPhone || undefined,
                  website: website || '',
                  description,
                });
                setFeedback({ type: 'ok', text: 'University profile updated.' });
                await loadPortal();
              } catch (err: any) {
                setFeedback({ type: 'err', text: err?.message || 'Profile update failed.' });
              }
            }}
          >
            <Text style={styles.primaryBtnText}>Save University Profile</Text>
          </TouchableOpacity>
        </View>
      )}

      {subTab === 'export' && (
        <MobileExportPanel client={client} roleLabel="University" datasets={UNI_EXPORT_DATASETS} />
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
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
  fieldLabel: { fontSize: 12, fontWeight: '700', color: MOBILE_THEME.colors.text },
  input: {
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.accentBorder,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    color: MOBILE_THEME.colors.text,
  },
  row2: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  chip: {
    marginRight: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: MOBILE_THEME.colors.canvas,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.accentBorder,
  },
  chipActive: { backgroundColor: MOBILE_THEME.colors.primary, borderColor: MOBILE_THEME.colors.primary },
  chipText: { fontSize: 12, fontWeight: '600', color: MOBILE_THEME.colors.text },
  chipTextActive: { color: '#FFFFFF' },
  primaryBtn: {
    backgroundColor: MOBILE_THEME.colors.primary,
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: 'center',
  },
  approveBtn: { flex: 1, backgroundColor: '#059669', borderRadius: 10, paddingVertical: 8, alignItems: 'center' },
  rejectBtn: { flex: 1, backgroundColor: MOBILE_THEME.colors.danger, borderRadius: 10, paddingVertical: 8, alignItems: 'center' },
  primaryBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 12 },
  rowItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 8,
  },
  colItem: { borderTopWidth: 1, borderTopColor: '#F1F5F9', paddingTop: 10, gap: 6 },
  termBlock: { borderTopWidth: 1, borderTopColor: '#F1F5F9', paddingTop: 8, gap: 3 },
  itemTitle: { fontSize: 13, fontWeight: '700', color: MOBILE_THEME.colors.text },
  muted: { fontSize: 12, color: MOBILE_THEME.colors.textMuted },
  pageBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.accentBorder,
    borderRadius: 10,
    paddingVertical: 8,
    alignItems: 'center',
  },
  disabled: { opacity: 0.4 },
  pageBtnText: { fontSize: 12, fontWeight: '700', color: MOBILE_THEME.colors.text },
});
