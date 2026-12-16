import React, { useCallback, useEffect, useRef, useState } from 'react';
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
import { CollegeProgramStatus, SCHOLARSHIP_MERIT_TIERS } from '@collegenepal/shared';
import { MobileApiClient } from '../services/mobile-client';
import { MOBILE_THEME, formatFee } from '../theme/theme';
import { SoftDeletedGate } from '../components/SoftDeletedGate';
import { MobileExportDatasetOption, MobileExportPanel } from '../components/MobileExportPanel';

interface CollegePortalScreenProps {
  client: MobileApiClient;
  onBack: () => void;
  onLogout: () => Promise<void> | void;
}

type CollegeSubTab = 'courses' | 'applications' | 'qa' | 'profile' | 'export';

const COLLEGE_EXPORT_DATASETS: MobileExportDatasetOption[] = [
  { id: 'courses', label: 'College Courses & Fees', description: 'Course offerings, seats, fee structures, scholarships & cutoffs.' },
  { id: 'colleges', label: 'College Profile Data', description: 'Directory record, province/district, hostel & contact details.' },
  { id: 'universities', label: 'Affiliated University Data', description: 'Details of your affiliated university.' },
  { id: 'applications', label: 'Received Applications', description: 'Applicant details, GPA, status, scholarships & remarks.' },
  { id: 'all', label: 'All College Data Bundle', description: 'Complete workbook/PDF of your courses, profile & applications.' },
];

type MobileSchDraft = {
  title: string;
  percentage: string;
  seatsCount: string;
  minGpa: string;
  meritTier: (typeof SCHOLARSHIP_MERIT_TIERS)[number];
  criteria: string;
};

export function CollegePortalScreen({ client, onBack, onLogout }: CollegePortalScreenProps) {
  const scrollRef = useRef<any>(null);
  const [subTab, setSubTab] = useState<CollegeSubTab>('courses');
  const [college, setCollege] = useState<any>(null);
  const [offerings, setOfferings] = useState<any[]>([]);
  const [eligiblePrograms, setEligiblePrograms] = useState<any[]>([]);
  const [applications, setApplications] = useState<any[]>([]);
  const [appStatusFilter, setAppStatusFilter] = useState('ALL');
  const [questions, setQuestions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingOffering, setSavingOffering] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Add / Edit course offering + scholarship rules form
  const [editingOfferingId, setEditingOfferingId] = useState<string | null>(null);
  const [editingOfferingTitle, setEditingOfferingTitle] = useState('');
  const [selProgramId, setSelProgramId] = useState('');
  const [offeringStatus, setOfferingStatus] = useState<CollegeProgramStatus>(CollegeProgramStatus.ACTIVE);
  const [seats, setSeats] = useState('48');
  const [minGpa, setMinGpa] = useState('2.4');
  const [entranceExam, setEntranceExam] = useState('University Entrance Exam');
  const [eligibility, setEligibility] = useState('');
  const [admissionRequirements, setAdmissionRequirements] = useState('');
  const [careerProspects, setCareerProspects] = useState('');
  const [durationNotes, setDurationNotes] = useState('');
  const [totalFee, setTotalFee] = useState('650000');
  const [admissionFee, setAdmissionFee] = useState('50000');
  const [tuitionPerTerm, setTuitionPerTerm] = useState('75000');
  const [otherFees, setOtherFees] = useState('0');
  const [intakes, setIntakes] = useState('September, February');
  const [schList, setSchList] = useState<MobileSchDraft[]>([]);
  const [schTitle, setSchTitle] = useState('');
  const [schPct, setSchPct] = useState('50');
  const [schSeats, setSchSeats] = useState('5');
  const [schMinGpa, setSchMinGpa] = useState('3.6');
  const [schTier, setSchTier] = useState<(typeof SCHOLARSHIP_MERIT_TIERS)[number]>('top10');

  // Application decision state
  const [schPctByApp, setSchPctByApp] = useState<Record<string, string>>({});
  const [waiverByApp, setWaiverByApp] = useState<Record<string, string>>({});
  const [rejectRemarksByApp, setRejectRemarksByApp] = useState<Record<string, string>>({});

  // Q&A replies
  const [replyByQuestion, setReplyByQuestion] = useState<Record<string, string>>({});

  // Profile / Hostel state
  const [address, setAddress] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [website, setWebsite] = useState('');
  const [hostelAvail, setHostelAvail] = useState(false);
  const [boysHostel, setBoysHostel] = useState(false);
  const [girlsHostel, setGirlsHostel] = useState(false);
  const [hostelFee, setHostelFee] = useState('');

  const loadPortal = useCallback(async () => {
    setLoading(true);
    try {
      const col = await client.getMyCollege();
      setCollege(col);
      setOfferings(Array.isArray(col?.offerings) ? col.offerings : []);
      setAddress(col?.address || '');
      setContactEmail(col?.contactEmail || '');
      setContactPhone(col?.contactPhone || '');
      setWebsite(col?.website || '');
      setHostelAvail(Boolean(col?.hostel?.isAvailable));
      setBoysHostel(Boolean(col?.hostel?.boysAvailable));
      setGirlsHostel(Boolean(col?.hostel?.girlsAvailable));
      setHostelFee(col?.hostel?.monthlyFee != null ? String(col.hostel.monthlyFee) : '');

      if (col?.id && !col?.isSoftDeleted) {
        const [eligRes, appsRes, qRes] = await Promise.all([
          client.getCollegeEligiblePrograms(col.id).catch(() => []),
          client.getCollegeApplications(col.id, 1, 25, appStatusFilter).catch(() => ({ data: [] })),
          client.getCollegeQuestions(col.id).catch(() => []),
        ]);
        const eligList = Array.isArray(eligRes?.data) ? eligRes.data : Array.isArray(eligRes) ? eligRes : [];
        setEligiblePrograms(eligList);
        if (eligList.length > 0) setSelProgramId((p) => p || eligList[0].id);
        setApplications(Array.isArray(appsRes?.data) ? appsRes.data : []);
        setQuestions(Array.isArray(qRes) ? qRes : []);
      }
    } catch (err: any) {
      setFeedback({ type: 'err', text: err?.message || 'Could not load college portal.' });
    } finally {
      setLoading(false);
    }
  }, [client, appStatusFilter]);

  useEffect(() => {
    void loadPortal();
  }, [loadPortal]);

  if (loading && !college) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={MOBILE_THEME.colors.primary} />
      </View>
    );
  }

  if (college?.isSoftDeleted || client.currentUser?.institutionDeleted) {
    return (
      <SoftDeletedGate
        client={client}
        institutionType="COLLEGE"
        institutionName={college?.name || client.currentUser?.deletedInstitutionName}
        deletedAt={college?.deletedAt || client.currentUser?.deletedAt}
        initialRequested={Boolean(college?.restoreRequested ?? client.currentUser?.restoreRequested)}
        initialRequestedAt={college?.restoreRequestedAt || client.currentUser?.restoreRequestedAt}
        initialReason={college?.restoreRequestReason}
        onRecheck={loadPortal}
        onLogout={onLogout}
      />
    );
  }

  const resetOfferingForm = () => {
    setEditingOfferingId(null);
    setEditingOfferingTitle('');
    setOfferingStatus(CollegeProgramStatus.ACTIVE);
    setSeats('48');
    setMinGpa('2.4');
    setEntranceExam('University Entrance Exam');
    setEligibility('');
    setAdmissionRequirements('');
    setCareerProspects('');
    setDurationNotes('');
    setTotalFee('650000');
    setAdmissionFee('50000');
    setTuitionPerTerm('75000');
    setOtherFees('0');
    setIntakes('September, February');
    setSchList([]);
    setSchTitle('');
    setSchPct('50');
    setSchSeats('5');
    setSchMinGpa('3.6');
    setSchTier('top10');
  };

  const startEditingOffering = (o: any) => {
    const fee = o.feeStructure || {};
    const existingSch = Array.isArray(o.scholarships) ? o.scholarships : [];
    setEditingOfferingId(o.id);
    setEditingOfferingTitle(o.program?.name || 'Course Offering');
    setOfferingStatus(
      o.status === CollegeProgramStatus.INACTIVE
        ? CollegeProgramStatus.INACTIVE
        : CollegeProgramStatus.ACTIVE,
    );
    setSeats(String(o.seats ?? 48));
    setMinGpa(o.minGpa != null ? String(o.minGpa) : '');
    setEntranceExam(o.entranceExam || '');
    setEligibility(o.eligibility || '');
    setAdmissionRequirements(o.admissionRequirements || '');
    setCareerProspects(o.careerProspects || '');
    setDurationNotes(o.durationNotes || '');
    setTotalFee(String(fee.totalEstimatedFee ?? o.totalEstimatedFee ?? 0));
    setAdmissionFee(String(fee.admissionFee ?? 0));
    setTuitionPerTerm(String(fee.tuitionPerTerm ?? 0));
    setOtherFees(String(fee.otherFees ?? 0));
    setIntakes(Array.isArray(o.intakeMonths) ? o.intakeMonths.join(', ') : '');
    setSchList(
      existingSch.map((s: any) => ({
        title: s.title || 'Merit Scholarship',
        percentage: String(s.percentage ?? 0),
        seatsCount: s.seatsCount != null ? String(s.seatsCount) : '',
        minGpa: s.minGpa != null ? String(s.minGpa) : '',
        meritTier: SCHOLARSHIP_MERIT_TIERS.includes(s.meritTier) ? s.meritTier : 'any',
        criteria: s.criteria || '',
      })),
    );
    setSchTitle('');
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  };

  const handleAddSchDraft = () => {
    if (!schTitle.trim()) {
      setFeedback({ type: 'err', text: 'Enter a scholarship title before adding it.' });
      return;
    }
    setSchList((prev) => [
      ...prev,
      {
        title: schTitle.trim(),
        percentage: String(Number(schPct) || 0),
        seatsCount: schSeats.trim(),
        minGpa: schMinGpa.trim(),
        meritTier: schTier,
        criteria: `+2 GPA >= ${schMinGpa.trim() || '3.0'} (${schTier})`,
      },
    ]);
    setSchTitle('');
    setFeedback(null);
  };

  const handleSaveOffering = async () => {
    if (!college?.id) return;
    if (!editingOfferingId && !selProgramId) return;
    setFeedback(null);
    setSavingOffering(true);
    try {
      const drafts = [...schList];
      if (schTitle.trim()) {
        drafts.push({
          title: schTitle.trim(),
          percentage: String(Number(schPct) || 0),
          seatsCount: schSeats.trim(),
          minGpa: schMinGpa.trim(),
          meritTier: schTier,
          criteria: `+2 GPA >= ${schMinGpa.trim() || '3.0'} (${schTier})`,
        });
      }

      const scholarships = drafts.map((d) => ({
        title: d.title.trim(),
        type: 'MERIT',
        criteria: d.criteria.trim() || `+2 GPA >= ${d.minGpa || '3.0'} (${d.meritTier})`,
        percentage: Number(d.percentage) || 0,
        seatsCount: d.seatsCount ? Number(d.seatsCount) : null,
        minGpa: d.minGpa ? Number(d.minGpa) : null,
        meritTier: d.meritTier,
      }));

      const commonPayload = {
        seats: Number(seats) || 40,
        minGpa: minGpa.trim() ? Number(minGpa) : null,
        entranceExam: entranceExam.trim() || null,
        eligibility: eligibility.trim(),
        admissionRequirements: admissionRequirements.trim(),
        careerProspects: careerProspects.trim(),
        durationNotes: durationNotes.trim(),
        intakeMonths: intakes
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        status: offeringStatus,
        feeStructure: {
          admissionFee: Number(admissionFee) || 0,
          tuitionPerTerm: Number(tuitionPerTerm) || 0,
          totalEstimatedFee: Number(totalFee) || 0,
          otherFees: Number(otherFees) || 0,
          currency: 'NPR',
        },
        scholarships,
      };

      if (editingOfferingId) {
        await client.updateCollegeOffering(college.id, editingOfferingId, commonPayload);
        setFeedback({ type: 'ok', text: `Updated details, fees & scholarships for ${editingOfferingTitle}.` });
      } else {
        await client.createCollegeOffering(college.id, {
          programId: selProgramId,
          ...commonPayload,
        });
        setFeedback({ type: 'ok', text: 'Course offering & scholarship policy saved.' });
      }
      resetOfferingForm();
      await loadPortal();
    } catch (err: any) {
      setFeedback({ type: 'err', text: err?.message || 'Failed to save course offering.' });
    } finally {
      setSavingOffering(false);
    }
  };

  return (
    <ScrollView
      ref={scrollRef}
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
          {college?.name || 'College Portal'}
        </Text>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabStrip}>
        {(
          [
            ['courses', `Courses (${offerings.length})`],
            ['applications', `Apps (${applications.length})`],
            ['qa', `Q&A (${questions.length})`],
            ['profile', 'Profile'],
            ['export', 'Export'],
          ] as [CollegeSubTab, string][]
        ).map(([key, label]) => (
          <TouchableOpacity
            key={key}
            onPress={() => setSubTab(key)}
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

      {subTab === 'courses' && (
        <View style={styles.sectionGap}>
          <View style={styles.card}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <Text style={[styles.cardTitle, { flex: 1 }]}>
                {editingOfferingId
                  ? `Edit Program: ${editingOfferingTitle}`
                  : 'Publish Course Offering & Scholarship Rules'}
              </Text>
              {editingOfferingId && (
                <TouchableOpacity onPress={resetOfferingForm}>
                  <Text style={styles.cancelLink}>Cancel Edit</Text>
                </TouchableOpacity>
              )}
            </View>
            {!editingOfferingId && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                {eligiblePrograms.map((p) => (
                  <TouchableOpacity
                    key={p.id}
                    onPress={() => setSelProgramId(p.id)}
                    style={[styles.chip, selProgramId === p.id && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, selProgramId === p.id && styles.chipTextActive]}>
                      {p.code || p.name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}
            {editingOfferingId && (
              <>
                <Text style={styles.fieldLabel}>Offering Status</Text>
                <View style={styles.row2}>
                  {([
                    CollegeProgramStatus.ACTIVE,
                    CollegeProgramStatus.INACTIVE,
                  ] as const).map((st) => (
                    <TouchableOpacity
                      key={st}
                      onPress={() => setOfferingStatus(st)}
                      style={[styles.chip, offeringStatus === st && styles.chipActive]}
                    >
                      <Text style={[styles.chipText, offeringStatus === st && styles.chipTextActive]}>
                        {st}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </>
            )}
            <View style={styles.row2}>
              <TextInput value={seats} onChangeText={setSeats} keyboardType="number-pad" placeholder="Seats" placeholderTextColor={MOBILE_THEME.colors.textMuted} style={[styles.input, { flex: 1 }]} />
              <TextInput value={minGpa} onChangeText={setMinGpa} keyboardType="decimal-pad" placeholder="Min GPA" placeholderTextColor={MOBILE_THEME.colors.textMuted} style={[styles.input, { flex: 1 }]} />
            </View>
            <TextInput value={entranceExam} onChangeText={setEntranceExam} placeholder="Entrance Exam (e.g. CMAT / IOE)" placeholderTextColor={MOBILE_THEME.colors.textMuted} style={styles.input} />
            <TextInput value={eligibility} onChangeText={setEligibility} multiline numberOfLines={2} placeholder="Eligibility Criteria (e.g. +2 pass with min 2.4 GPA)" placeholderTextColor={MOBILE_THEME.colors.textMuted} style={styles.input} />
            <TextInput value={admissionRequirements} onChangeText={setAdmissionRequirements} placeholder="Admission Requirements" placeholderTextColor={MOBILE_THEME.colors.textMuted} style={styles.input} />
            <TextInput value={careerProspects} onChangeText={setCareerProspects} placeholder="Career Prospects" placeholderTextColor={MOBILE_THEME.colors.textMuted} style={styles.input} />
            <TextInput value={durationNotes} onChangeText={setDurationNotes} placeholder="Shift / Duration Notes (optional)" placeholderTextColor={MOBILE_THEME.colors.textMuted} style={styles.input} />

            <Text style={styles.fieldLabel}>Fee Structure (NPR)</Text>
            <View style={styles.row2}>
              <TextInput value={totalFee} onChangeText={setTotalFee} keyboardType="number-pad" placeholder="Total Fee" placeholderTextColor={MOBILE_THEME.colors.textMuted} style={[styles.input, { flex: 1 }]} />
              <TextInput value={otherFees} onChangeText={setOtherFees} keyboardType="number-pad" placeholder="Other Fees" placeholderTextColor={MOBILE_THEME.colors.textMuted} style={[styles.input, { flex: 1 }]} />
            </View>
            <View style={styles.row2}>
              <TextInput value={admissionFee} onChangeText={setAdmissionFee} keyboardType="number-pad" placeholder="Admission Fee" placeholderTextColor={MOBILE_THEME.colors.textMuted} style={[styles.input, { flex: 1 }]} />
              <TextInput value={tuitionPerTerm} onChangeText={setTuitionPerTerm} keyboardType="number-pad" placeholder="Tuition/Term" placeholderTextColor={MOBILE_THEME.colors.textMuted} style={[styles.input, { flex: 1 }]} />
            </View>
            <TextInput value={intakes} onChangeText={setIntakes} placeholder="Intakes (September, February)" placeholderTextColor={MOBILE_THEME.colors.textMuted} style={styles.input} />

            <Text style={styles.fieldLabel}>Scholarship Rules ({schList.length})</Text>
            {schList.map((sch, idx) => (
              <View key={`${sch.title}-${idx}`} style={styles.schRowBox}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.itemTitle}>
                    {sch.title} • {sch.percentage}%
                  </Text>
                  <Text style={styles.muted}>
                    {sch.seatsCount ? `${sch.seatsCount} seats • ` : ''}
                    Min GPA {sch.minGpa || 'Any'} • {sch.meritTier}
                  </Text>
                </View>
                <TouchableOpacity onPress={() => setSchList((prev) => prev.filter((_, i) => i !== idx))}>
                  <Ionicons name="trash-outline" size={16} color={MOBILE_THEME.colors.danger} />
                </TouchableOpacity>
              </View>
            ))}
            <TextInput value={schTitle} onChangeText={setSchTitle} placeholder="Scholarship Title (e.g. +2 Merit Scholarship)" placeholderTextColor={MOBILE_THEME.colors.textMuted} style={styles.input} />
            <View style={styles.row2}>
              <TextInput value={schPct} onChangeText={setSchPct} keyboardType="number-pad" placeholder="Waiver %" placeholderTextColor={MOBILE_THEME.colors.textMuted} style={[styles.input, { flex: 1 }]} />
              <TextInput value={schSeats} onChangeText={setSchSeats} keyboardType="number-pad" placeholder="Seats" placeholderTextColor={MOBILE_THEME.colors.textMuted} style={[styles.input, { flex: 1 }]} />
              <TextInput value={schMinGpa} onChangeText={setSchMinGpa} keyboardType="decimal-pad" placeholder="+2 GPA" placeholderTextColor={MOBILE_THEME.colors.textMuted} style={[styles.input, { flex: 1 }]} />
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {SCHOLARSHIP_MERIT_TIERS.map((tier) => (
                <TouchableOpacity
                  key={tier}
                  onPress={() => setSchTier(tier)}
                  style={[styles.chip, schTier === tier && styles.chipActive]}
                >
                  <Text style={[styles.chipText, schTier === tier && styles.chipTextActive]}>{tier}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
            <View style={styles.row2}>
              <TouchableOpacity style={styles.reviewBtn} onPress={handleAddSchDraft}>
                <Text style={styles.reviewBtnText}>+ Add Scholarship Rule</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.primaryBtn, { flex: 1 }]}
                disabled={savingOffering}
                onPress={() => void handleSaveOffering()}
              >
                <Text style={styles.primaryBtnText}>
                  {savingOffering
                    ? 'Saving...'
                    : editingOfferingId
                      ? 'Save Program Changes'
                      : 'Publish Offering'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Active Offerings ({offerings.length})</Text>
            {offerings.map((o) => {
              const sCount = Array.isArray(o.scholarships) ? o.scholarships.length : 0;
              return (
                <View key={o.id} style={styles.itemBlock}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.itemTitle}>{o.program?.name || 'Course'}</Text>
                      <Text style={styles.muted}>
                        {formatFee(o.feeStructure?.totalEstimatedFee)} • Seats: {o.seats} • {o.status}
                        {sCount > 0 ? ` • ${sCount} scholarship${sCount === 1 ? '' : 's'}` : ''}
                      </Text>
                    </View>
                    <TouchableOpacity style={styles.editChip} onPress={() => startEditingOffering(o)}>
                      <Ionicons name="create-outline" size={14} color={MOBILE_THEME.colors.primary} />
                      <Text style={styles.editChipText}>Edit Details</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })}
          </View>
        </View>
      )}

      {subTab === 'applications' && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Received Applications</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {['ALL', 'SUBMITTED', 'UNDER_REVIEW', 'ACCEPTED', 'REJECTED'].map((st) => (
              <TouchableOpacity
                key={st}
                onPress={() => setAppStatusFilter(st)}
                style={[styles.chip, appStatusFilter === st && styles.chipActive]}
              >
                <Text style={[styles.chipText, appStatusFilter === st && styles.chipTextActive]}>
                  {st.replace(/_/g, ' ')}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          {applications.length === 0 ? (
            <Text style={styles.muted}>No applications in this status filter.</Text>
          ) : (
            applications.map((a) => (
              <View key={a.id} style={styles.itemBlock}>
                <Text style={styles.itemTitle}>{a.fullName} — {a.offering?.program?.name || 'Course'}</Text>
                <Text style={styles.muted}>
                  GPA: {a.gpaOrPercentage} • Status: {a.status} • {a.preferredIntake}
                </Text>
                <View style={styles.row2}>
                  <TextInput
                    value={schPctByApp[a.id] ?? '0'}
                    onChangeText={(v) => setSchPctByApp((p) => ({ ...p, [a.id]: v }))}
                    keyboardType="number-pad"
                    placeholder="Sch %"
                    placeholderTextColor={MOBILE_THEME.colors.textMuted}
                    style={[styles.input, { flex: 1 }]}
                  />
                  <TextInput
                    value={waiverByApp[a.id] ?? '0'}
                    onChangeText={(v) => setWaiverByApp((p) => ({ ...p, [a.id]: v }))}
                    keyboardType="number-pad"
                    placeholder="Fee Waiver NPR"
                    placeholderTextColor={MOBILE_THEME.colors.textMuted}
                    style={[styles.input, { flex: 1 }]}
                  />
                </View>
                <TextInput
                  value={rejectRemarksByApp[a.id] ?? ''}
                  onChangeText={(v) => setRejectRemarksByApp((p) => ({ ...p, [a.id]: v }))}
                  placeholder="Optional rejection remarks..."
                  placeholderTextColor={MOBILE_THEME.colors.textMuted}
                  style={styles.input}
                />
                <View style={styles.row2}>
                  <TouchableOpacity
                    style={styles.reviewBtn}
                    onPress={async () => {
                      try {
                        await client.updateApplicationStatus(a.id, { status: 'UNDER_REVIEW' });
                        setFeedback({ type: 'ok', text: `Marked ${a.fullName} under review.` });
                        await loadPortal();
                      } catch (err: any) {
                        setFeedback({ type: 'err', text: err?.message || 'Update failed.' });
                      }
                    }}
                  >
                    <Text style={styles.reviewBtnText}>Review</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.approveBtn}
                    onPress={async () => {
                      try {
                        await client.updateApplicationStatus(a.id, {
                          status: 'ACCEPTED',
                          award: {
                            scholarshipPct: Number(schPctByApp[a.id] ?? 0) || 0,
                            feeWaiver: Number(waiverByApp[a.id] ?? 0) || 0,
                          },
                        });
                        setFeedback({ type: 'ok', text: `Accepted ${a.fullName}.` });
                        await loadPortal();
                      } catch (err: any) {
                        setFeedback({ type: 'err', text: err?.message || 'Approval failed.' });
                      }
                    }}
                  >
                    <Text style={styles.primaryBtnText}>Approve</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.rejectBtn}
                    onPress={async () => {
                      try {
                        await client.updateApplicationStatus(a.id, {
                          status: 'REJECTED',
                          rejectionRemarks: rejectRemarksByApp[a.id]?.trim() || undefined,
                        });
                        setFeedback({ type: 'ok', text: `Rejected ${a.fullName}.` });
                        await loadPortal();
                      } catch (err: any) {
                        setFeedback({ type: 'err', text: err?.message || 'Rejection failed.' });
                      }
                    }}
                  >
                    <Text style={styles.primaryBtnText}>Reject</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))
          )}
        </View>
      )}

      {subTab === 'qa' && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Student Questions ({questions.length})</Text>
          {questions.length === 0 ? (
            <Text style={styles.muted}>No student questions yet.</Text>
          ) : (
            questions.map((q) => (
              <View key={q.id} style={styles.itemBlock}>
                <Text style={styles.itemTitle}>{q.question}</Text>
                {q.answer ? <Text style={styles.okText}>Answered: {q.answer}</Text> : null}
                <TextInput
                  value={replyByQuestion[q.id] ?? ''}
                  onChangeText={(v) => setReplyByQuestion((p) => ({ ...p, [q.id]: v }))}
                  placeholder="Write official admissions reply..."
                  placeholderTextColor={MOBILE_THEME.colors.textMuted}
                  style={styles.input}
                />
                <TouchableOpacity
                  style={styles.primaryBtn}
                  onPress={async () => {
                    const ans = (replyByQuestion[q.id] || '').trim();
                    if (!ans) return;
                    try {
                      await client.answerCollegeQuestion(q.id, ans);
                      setReplyByQuestion((p) => ({ ...p, [q.id]: '' }));
                      setFeedback({ type: 'ok', text: 'Reply published.' });
                      await loadPortal();
                    } catch (err: any) {
                      setFeedback({ type: 'err', text: err?.message || 'Reply failed.' });
                    }
                  }}
                >
                  <Text style={styles.primaryBtnText}>Post Official Reply</Text>
                </TouchableOpacity>
              </View>
            ))
          )}
        </View>
      )}

      {subTab === 'profile' && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>College Profile &amp; Hostel</Text>
          <TextInput value={address} onChangeText={setAddress} placeholder="Address" placeholderTextColor={MOBILE_THEME.colors.textMuted} style={styles.input} />
          <TextInput value={contactEmail} onChangeText={setContactEmail} placeholder="Contact Email" placeholderTextColor={MOBILE_THEME.colors.textMuted} style={styles.input} />
          <TextInput value={contactPhone} onChangeText={setContactPhone} placeholder="Contact Phone" placeholderTextColor={MOBILE_THEME.colors.textMuted} style={styles.input} />
          <TextInput value={website} onChangeText={setWebsite} placeholder="Website" placeholderTextColor={MOBILE_THEME.colors.textMuted} style={styles.input} />
          <View style={styles.switchRow}>
            <Text style={styles.fieldLabel}>Hostel Available</Text>
            <Switch value={hostelAvail} onValueChange={setHostelAvail} />
          </View>
          {hostelAvail && (
            <>
              <View style={styles.switchRow}>
                <Text style={styles.fieldLabel}>Boys Hostel</Text>
                <Switch value={boysHostel} onValueChange={setBoysHostel} />
              </View>
              <View style={styles.switchRow}>
                <Text style={styles.fieldLabel}>Girls Hostel</Text>
                <Switch value={girlsHostel} onValueChange={setGirlsHostel} />
              </View>
              <TextInput value={hostelFee} onChangeText={setHostelFee} keyboardType="number-pad" placeholder="Monthly Hostel Fee (NPR)" placeholderTextColor={MOBILE_THEME.colors.textMuted} style={styles.input} />
            </>
          )}
          <TouchableOpacity
            style={styles.primaryBtn}
            onPress={async () => {
              setFeedback(null);
              try {
                await client.updateCollegeProfile(college.id, {
                  address,
                  contactEmail: contactEmail || undefined,
                  contactPhone: contactPhone || undefined,
                  website: website || '',
                  hostel: {
                    isAvailable: hostelAvail,
                    boysAvailable: boysHostel,
                    girlsAvailable: girlsHostel,
                    monthlyFee: hostelFee ? Number(hostelFee) : null,
                    facilities: [],
                  },
                });
                setFeedback({ type: 'ok', text: 'College profile updated.' });
                await loadPortal();
              } catch (err: any) {
                setFeedback({ type: 'err', text: err?.message || 'Update failed.' });
              }
            }}
          >
            <Text style={styles.primaryBtnText}>Save College Profile</Text>
          </TouchableOpacity>
        </View>
      )}

      {subTab === 'export' && (
        <MobileExportPanel client={client} roleLabel="College" datasets={COLLEGE_EXPORT_DATASETS} />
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
  primaryBtn: { backgroundColor: MOBILE_THEME.colors.primary, borderRadius: 10, paddingVertical: 11, alignItems: 'center' },
  reviewBtn: { flex: 1, backgroundColor: MOBILE_THEME.colors.accentBg, borderRadius: 10, paddingVertical: 8, alignItems: 'center', borderWidth: 1, borderColor: MOBILE_THEME.colors.accentBorder },
  reviewBtnText: { color: MOBILE_THEME.colors.primary, fontWeight: '700', fontSize: 12 },
  approveBtn: { flex: 1, backgroundColor: '#059669', borderRadius: 10, paddingVertical: 8, alignItems: 'center' },
  rejectBtn: { flex: 1, backgroundColor: MOBILE_THEME.colors.danger, borderRadius: 10, paddingVertical: 8, alignItems: 'center' },
  primaryBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 12 },
  itemBlock: { borderTopWidth: 1, borderTopColor: '#F1F5F9', paddingTop: 10, gap: 6 },
  itemTitle: { fontSize: 13, fontWeight: '700', color: MOBILE_THEME.colors.text },
  cancelLink: { fontSize: 12, fontWeight: '700', color: MOBILE_THEME.colors.danger },
  editChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.accentBorder,
    backgroundColor: MOBILE_THEME.colors.accentBg,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  editChipText: { fontSize: 11, fontWeight: '700', color: MOBILE_THEME.colors.primary },
  schRowBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.accentBorder,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  muted: { fontSize: 12, color: MOBILE_THEME.colors.textMuted },
});
