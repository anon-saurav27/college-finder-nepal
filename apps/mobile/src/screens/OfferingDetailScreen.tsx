import * as DocumentPicker from 'expo-document-picker';
import { ALLOWED_DOCUMENT_MIMES, MAX_UPLOAD_FILES, MAX_UPLOAD_SIZE_BYTES } from '@collegenepal/shared';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Linking,
  ScrollView,
  Share,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { MobileApiClient } from '../services/mobile-client';
import { MOBILE_THEME, formatFee } from '../theme/theme';
import {
  ApplicationFieldKey,
  formatApplicationSubmitError,
  validateApplicationForm,
} from '../utils/application-validation';

interface OfferingDetailScreenProps {
  client: MobileApiClient;
  offeringId: string;
  onBack: () => void;
  onSubmitted: () => void;
  isSaved?: boolean;
  onToggleFavorite?: (id: string) => void;
  isCompared?: boolean;
  onToggleCompare?: (id: string) => void;
  onOpenCollege?: (collegeIdOrSlug: string) => void;
  onOpenUniversity?: (universityIdOrSlug: string) => void;
}

const DEFAULT_BANNER =
  'https://images.unsplash.com/photo-1562774053-701939374585?auto=format&fit=crop&w=1200&q=85';

export function OfferingDetailScreen({
  client,
  offeringId,
  onBack,
  onSubmitted,
  isSaved = false,
  onToggleFavorite,
  isCompared = false,
  onToggleCompare,
  onOpenCollege,
  onOpenUniversity,
}: OfferingDetailScreenProps) {
  const [detail, setDetail] = useState<any>(null);
  const [activeTermIdx, setActiveTermIdx] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [gpa, setGpa] = useState('');
  const [prevSchool, setPrevSchool] = useState('');
  const [passingYear, setPassingYear] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [gender, setGender] = useState<'Male' | 'Female' | 'Other' | 'Prefer not to say'>('Prefer not to say');
  const [address, setAddress] = useState('');
  const [intake, setIntake] = useState('');
  const [documents,setDocuments] = useState<DocumentPicker.DocumentPickerAsset[]>([]);
  const [consent, setConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitMsg, setSubmitMsg] = useState<string | null>(null);
  const [submitErr, setSubmitErr] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<ApplicationFieldKey, string>>>({});
  const [existingApp, setExistingApp] = useState<any | null>(null);

  const clearFieldError = (key: ApplicationFieldKey) => {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  // Live Scholarship & Net Fee Estimator
  const [estGpa, setEstGpa] = useState(3.6);
  const [estTier, setEstTier] = useState<'top10' | 'top25' | 'pass'>('top25');
  const [estNeedQuota, setEstNeedQuota] = useState(false);
  const [estIncludeHostel, setEstIncludeHostel] = useState(false);
  const [estimate, setEstimate] = useState<any>(null);

  useEffect(() => {
    let active = true;
    client
      .estimateOfferingFees(offeringId, {
        gpa: estGpa,
        entranceTier: estTier,
        needQuota: estNeedQuota,
        includeHostel: estIncludeHostel,
      })
      .then((res) => {
        if (active) setEstimate(res);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [client, offeringId, estGpa, estTier, estNeedQuota, estIncludeHostel]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    client
      .getOfferingDetail(offeringId)
      .then((d) => {
        if (!active) return;
        setDetail(d);
        if (Array.isArray(d?.intakeMonths) && d.intakeMonths.length > 0) {
          setIntake((prev) => prev.trim() || String(d.intakeMonths[0]));
        }
      })
      .catch((err: any) => {
        if (active) setError(err?.message || 'Failed to load offering.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [client, offeringId]);

  useEffect(() => {
    if (!client.currentUser) return;
    let active = true;
    if (client.currentUser.fullName) setFullName(client.currentUser.fullName);
    if (client.currentUser.email) setEmail(client.currentUser.email);
    client
      .getStudentProfile()
      .then((p) => {
        if (!active || !p) return;
        if (p.address) setAddress(p.address);
        if (p.dateOfBirth) setBirthDate(String(p.dateOfBirth).slice(0,10));
        if (p.gender) setGender(p.gender);
        if (p.phone) setPhone(p.phone);
        if (p.plusTwoGpa != null) setGpa(String(p.plusTwoGpa));
        if (p.previousInstitution) setPrevSchool(p.previousInstitution);
        if (p.passingYear != null) setPassingYear(String(p.passingYear));
      })
      .catch(() => undefined);
    client
      .getMyApplications(1, 100)
      .then((res) => {
        if (!active) return;
        const rows = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
        const match = rows.find(
          (a: any) => a.collegeProgramId === offeringId && a.status !== 'WITHDRAWN',
        );
        setExistingApp(match || null);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [client, client.currentUser, offeringId]);

  async function chooseDocuments() {
    try {
      const result = await DocumentPicker.getDocumentAsync({type:[...ALLOWED_DOCUMENT_MIMES],multiple:true,copyToCacheDirectory:true});
      if (result.canceled) return;
      const next = [...documents,...result.assets];
      if (next.length > MAX_UPLOAD_FILES || next.some(doc => (doc.size ?? 0) > MAX_UPLOAD_SIZE_BYTES)) {
        setSubmitErr('Choose up to six PDF, JPG or PNG files, each 5 MB or smaller.'); return;
      }
      setDocuments(next); setSubmitErr(null);
    } catch { setSubmitErr('Could not read the selected documents. Please select them again.'); }
  }

  const handleApply = async () => {
    if (submitting || existingApp) return;
    if (!client.currentUser) {
      setSubmitErr('Please sign in on the Profile tab to apply.');
      return;
    }

    const validation = validateApplicationForm({
      fullName,
      email,
      phone,
      gpa,
      prevSchool,
      passingYear,
      intake,
      birthDate,
      address,
      consent,
    });
    if (!validation.isValid) {
      setFieldErrors(validation.fieldErrors);
      setSubmitErr(validation.summaryMessage);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    setSubmitErr(null);
    setSubmitMsg(null);
    try {
      const created = await client.submitApplication({
        collegeProgramId: offeringId,
        preferredIntake: intake.trim(),
        fullName: fullName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        dateOfBirth: birthDate.trim(),
        gender,
        address: address.trim(),
        gpaOrPercentage: Number(gpa.trim()),
        previousInstitution: prevSchool.trim(),
        passingYear: Number(passingYear.trim()),
        consentGiven: true,
      }, documents.map(doc => ({uri:doc.uri,name:doc.name,type:doc.mimeType || 'application/octet-stream'})));
      setExistingApp(created);
      setSubmitMsg(`Application #${String(created.id).slice(0, 8)} submitted!`);
      onSubmitted();
    } catch (err: any) {
      setSubmitErr(formatApplicationSubmitError(err));
    } finally { setSubmitting(false); }
  };

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={MOBILE_THEME.colors.primary} size="large" />
      </View>
    );
  }

  if (error || !detail) {
    return (
      <View style={styles.content}>
        <TouchableOpacity onPress={onBack}>
          <Text style={styles.backText}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.errorText}>{error || 'Offering not found.'}</Text>
      </View>
    );
  }

  const gallery = Array.isArray(detail.college?.galleryImages)
    ? detail.college.galleryImages
    : [];
  const terms = Array.isArray(detail.program?.syllabus) ? detail.program.syllabus : [];
  const currentTerm = terms[activeTermIdx];

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.topActionRow}>
        <TouchableOpacity style={styles.backBtn} onPress={onBack}>
          <Ionicons name="arrow-back" size={16} color={MOBILE_THEME.colors.primary} />
          <Text style={styles.backText}>Back</Text>
        </TouchableOpacity>
        <View style={styles.topRightActions}>
          <TouchableOpacity
            style={styles.saveChip}
            onPress={() =>
              void Share.share({
                title: detail.program?.name || 'Course Details',
                message: `${detail.program?.name || 'Course'} at ${detail.college?.name || 'CollegeNepal'} — collegenepal://offerings/${offeringId}`,
              })
            }
          >
            <Ionicons name="share-social-outline" size={15} color={MOBILE_THEME.colors.primary} />
            <Text style={styles.saveChipText}>Share</Text>
          </TouchableOpacity>
          {onToggleCompare && (
            <TouchableOpacity
              style={[styles.saveChip, isCompared && styles.saveChipActive]}
              onPress={() => onToggleCompare(offeringId)}
            >
              <Ionicons
                name="git-compare-outline"
                size={15}
                color={MOBILE_THEME.colors.primary}
              />
              <Text style={styles.saveChipText}>{isCompared ? 'Comparing ✓' : 'Compare'}</Text>
            </TouchableOpacity>
          )}
          {onToggleFavorite && (
            <TouchableOpacity
              style={[styles.saveChip, isSaved && styles.saveChipActive]}
              onPress={() => onToggleFavorite(offeringId)}
            >
              <Ionicons
                name={isSaved ? 'bookmark' : 'bookmark-outline'}
                size={15}
                color={MOBILE_THEME.colors.primary}
              />
              <Text style={styles.saveChipText}>{isSaved ? 'Saved' : 'Save'}</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {detail._fromOfflineCache && (
        <View style={styles.offlineBanner}>
          <Text style={styles.offlineText}>Viewing offline cached copy.</Text>
        </View>
      )}

      {/* Cover Photo Hero */}
      <View style={styles.heroCard}>
        <Image
          source={{ uri: detail.college?.bannerUrl || DEFAULT_BANNER }}
          style={styles.heroImage}
          resizeMode="cover"
        />
        <View style={styles.heroOverlay} />
        <View style={styles.heroBody}>
          <Text style={styles.heroMeta}>
            {detail.university?.name} • {detail.program?.levelName}
          </Text>
          <Text style={styles.heroTitle}>{detail.program?.name}</Text>
          <Text style={styles.heroCollege}>{detail.college?.name}</Text>
        </View>
      </View>

      <View style={styles.entityLinksRow}>
        <TouchableOpacity
          style={styles.entityChip}
          onPress={() => void Linking.openURL(client.getOfferingBrochureUrl(offeringId))}
        >
          <Ionicons name="document-text-outline" size={14} color={MOBILE_THEME.colors.primary} />
          <Text style={styles.entityChipText} numberOfLines={1}>
            Fee &amp; Syllabus PDF
          </Text>
        </TouchableOpacity>
        {onOpenCollege && detail.college && (
          <TouchableOpacity
            style={styles.entityChip}
            onPress={() => onOpenCollege(detail.college.slug || detail.college.id)}
          >
            <Ionicons name="business-outline" size={14} color={MOBILE_THEME.colors.primary} />
            <Text style={styles.entityChipText} numberOfLines={1}>
              College
            </Text>
          </TouchableOpacity>
        )}
        {onOpenUniversity && detail.university && (
          <TouchableOpacity
            style={styles.entityChip}
            onPress={() => onOpenUniversity(detail.university.slug || detail.university.id)}
          >
            <Ionicons name="school-outline" size={14} color={MOBILE_THEME.colors.primary} />
            <Text style={styles.entityChipText} numberOfLines={1}>
              University
            </Text>
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.card}>
        <Text style={styles.feeText}>
          {formatFee(detail.feeStructure?.totalEstimatedFee)} • Seats:{' '}
          {detail.seats}
        </Text>
        {Array.isArray(detail.college?.accreditations) && detail.college.accreditations.length > 0 && (
          <View style={styles.badgeRow}>
            {detail.college.accreditations.map((acc: string) => (
              <View key={acc} style={styles.accBadge}>
                <Text style={styles.accBadgeText}>{acc}</Text>
              </View>
            ))}
          </View>
        )}
        <Text style={styles.mutedText}>Eligibility: {detail.eligibility}</Text>

        {detail.scholarships?.map((award: {id:string; title:string; criteria:string; percentage:number; seatsCount?:number|null; minGpa?:number|null; meritTier?:string|null}) =>
          <View key={award.id} style={styles.estBox}><Text style={styles.estTitle}>{award.title}</Text>
            <Text style={styles.mutedText}>{award.criteria}</Text>
            <Text style={styles.estResult}>
              {award.percentage}% waiver
              {award.seatsCount ? ` • ${award.seatsCount} seats` : ''}
              {award.minGpa ? ` • Min +2 GPA ${award.minGpa}` : ''}
              {award.meritTier ? ` • Tier: ${award.meritTier}` : ''}
            </Text>
            {detail.feeStructure?.totalEstimatedFee != null && <Text style={styles.mutedText}>Estimated fee with award: {formatFee(Math.round(detail.feeStructure.totalEstimatedFee * (1 - award.percentage / 100)))}</Text>}
          </View>)}
      </View>

      {/* Interactive Scholarship & Net Fee Estimator */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Scholarship &amp; Net Fee Estimator</Text>
        <Text style={styles.mutedText}>Your +2 / Equivalent GPA</Text>
        <View style={styles.badgeRow}>
          {[4.0, 3.7, 3.4, 3.0, 2.6].map((g) => (
            <TouchableOpacity
              key={g}
              onPress={() => setEstGpa(g)}
              style={[styles.gpaChip, estGpa === g && styles.gpaChipActive]}
            >
              <Text style={[styles.gpaChipText, estGpa === g && styles.gpaChipTextActive]}>
                {g.toFixed(1)} GPA
              </Text>
            </TouchableOpacity>
          ))}
        </View>
        <Text style={styles.mutedText}>Entrance Merit Tier</Text>
        <View style={styles.badgeRow}>
          {(
            [
              ['top10', 'Top 10% Rank'],
              ['top25', 'Top 25% Merit'],
              ['pass', 'Standard Pass'],
            ] as const
          ).map(([tier, label]) => (
            <TouchableOpacity
              key={tier}
              onPress={() => setEstTier(tier)}
              style={[styles.gpaChip, estTier === tier && styles.gpaChipActive]}
            >
              <Text style={[styles.gpaChipText, estTier === tier && styles.gpaChipTextActive]}>
                {label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
        <View style={styles.topActionRow}>
          <Text style={styles.mutedText}>Inclusive / Need Quota (+15%)</Text>
          <Switch value={estNeedQuota} onValueChange={setEstNeedQuota} />
        </View>
        <View style={styles.topActionRow}>
          <Text style={styles.mutedText}>Include Hostel Estimate</Text>
          <Switch value={estIncludeHostel} onValueChange={setEstIncludeHostel} />
        </View>
        {estimate && (
          <View style={styles.estBox}>
            <Text style={styles.estTitle}>
              Applied Scholarship: {estimate.appliedPct}% Waiver (Max Listed: {estimate.maxOfferedPct}%)
            </Text>
            <Text style={styles.mutedText}>
              Estimated Savings: {formatFee(estimate.estimatedSavings)} • Net Tuition/Term:{' '}
              {formatFee(estimate.netTuitionPerTerm)}
            </Text>
            <Text style={styles.feeText}>
              Estimated Payable Total: {formatFee(estimate.allInTotal)}
            </Text>
            {estimate.matchedScholarship && (
              <Text style={styles.mutedText}>
                Matched College Rule: {estimate.matchedScholarship.title}
                {estimate.matchedScholarship.seatsCount
                  ? ` (${estimate.matchedScholarship.seatsCount} seats)`
                  : ''}
              </Text>
            )}
          </View>
        )}
      </View>

      {/* Campus Gallery Strip */}
      {gallery.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Campus Gallery ({gallery.length})</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {gallery.map((img: any) => (
              <View key={img.id} style={styles.galleryItem}>
                <Image source={{ uri: img.url }} style={styles.galleryImg} resizeMode="cover" />
                <Text style={styles.galleryCap} numberOfLines={1}>
                  {img.caption}
                </Text>
              </View>
            ))}
          </ScrollView>
        </View>
      )}

      {/* Syllabus Accordion / Tabs */}
      {terms.length > 0 && (
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>
            Syllabus ({detail.program?.totalCreditHours} Credits)
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginVertical: 8 }}>
            {terms.map((t: any, idx: number) => (
              <TouchableOpacity
                key={t.id}
                onPress={() => setActiveTermIdx(idx)}
                style={[styles.termTab, idx === activeTermIdx && styles.termTabActive]}
              >
                <Text style={[styles.termTabText, idx === activeTermIdx && styles.termTabTextActive]}>
                  {t.title}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
          {currentTerm &&
            (currentTerm.subjects || []).map((s: any) => (
              <Text key={s.id} style={styles.subjectRow}>
                • <Text style={{ fontWeight: '700' }}>{s.code}</Text>: {s.name} ({s.creditHours} Cr)
              </Text>
            ))}
        </View>
      )}

      {/* Apply Here Form */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Apply Here</Text>
        {submitErr && <Text style={styles.errorText}>{submitErr}</Text>}
        {submitMsg && <Text style={styles.successText}>{submitMsg}</Text>}
        {existingApp ? (
          <View style={styles.estBox}>
            <Text style={styles.estTitle}>Already Applied</Text>
            <Text style={styles.subjectRow}>
              Reference #{String(existingApp.id).slice(0, 8)} • {existingApp.preferredIntake} intake • Status: {existingApp.status}
            </Text>
            <Text style={styles.mutedText}>
              You cannot submit multiple applications for the same course. Track your status under Applications.
            </Text>
          </View>
        ) : (
          <>
            <TextInput
              value={fullName}
              onChangeText={(v) => { setFullName(v); clearFieldError('fullName'); }}
              placeholder="Full Name"
              style={[styles.input, fieldErrors.fullName && styles.inputError]}
            />
            {fieldErrors.fullName ? <Text style={styles.fieldErrorText}>{fieldErrors.fullName}</Text> : null}

            <TextInput
              value={email}
              onChangeText={(v) => { setEmail(v); clearFieldError('email'); }}
              placeholder="Email"
              keyboardType="email-address"
              autoCapitalize="none"
              style={[styles.input, fieldErrors.email && styles.inputError]}
            />
            {fieldErrors.email ? <Text style={styles.fieldErrorText}>{fieldErrors.email}</Text> : null}

            <TextInput
              value={phone}
              onChangeText={(v) => { setPhone(v); clearFieldError('phone'); }}
              placeholder="+977-9841234567"
              keyboardType="phone-pad"
              style={[styles.input, fieldErrors.phone && styles.inputError]}
            />
            {fieldErrors.phone ? <Text style={styles.fieldErrorText}>{fieldErrors.phone}</Text> : null}

            <TextInput
              value={gpa}
              onChangeText={(v) => { setGpa(v); clearFieldError('gpa'); }}
              placeholder="GPA"
              keyboardType="decimal-pad"
              style={[styles.input, fieldErrors.gpa && styles.inputError]}
            />
            {fieldErrors.gpa ? <Text style={styles.fieldErrorText}>{fieldErrors.gpa}</Text> : null}

            <TextInput
              value={prevSchool}
              onChangeText={(v) => { setPrevSchool(v); clearFieldError('prevSchool'); }}
              placeholder="Previous School"
              style={[styles.input, fieldErrors.prevSchool && styles.inputError]}
            />
            {fieldErrors.prevSchool ? <Text style={styles.fieldErrorText}>{fieldErrors.prevSchool}</Text> : null}

            <TextInput
              value={passingYear}
              onChangeText={(v) => { setPassingYear(v); clearFieldError('passingYear'); }}
              placeholder="Passing Year"
              keyboardType="number-pad"
              style={[styles.input, fieldErrors.passingYear && styles.inputError]}
            />
            {fieldErrors.passingYear ? <Text style={styles.fieldErrorText}>{fieldErrors.passingYear}</Text> : null}

            <TextInput
              value={intake}
              onChangeText={(v) => { setIntake(v); clearFieldError('intake'); }}
              placeholder="Preferred intake (month and year)"
              style={[styles.input, fieldErrors.intake && styles.inputError]}
            />
            {fieldErrors.intake ? <Text style={styles.fieldErrorText}>{fieldErrors.intake}</Text> : null}

            <TextInput
              value={birthDate}
              onChangeText={(v) => { setBirthDate(v); clearFieldError('birthDate'); }}
              placeholder="Date of birth (YYYY-MM-DD)"
              style={[styles.input, fieldErrors.birthDate && styles.inputError]}
            />
            {fieldErrors.birthDate ? <Text style={styles.fieldErrorText}>{fieldErrors.birthDate}</Text> : null}

            <TextInput
              value={address}
              onChangeText={(v) => { setAddress(v); clearFieldError('address'); }}
              placeholder="Address"
              style={[styles.input, fieldErrors.address && styles.inputError]}
            />
            {fieldErrors.address ? <Text style={styles.fieldErrorText}>{fieldErrors.address}</Text> : null}

            <Text style={styles.fieldLabel}>Gender</Text>
            <View style={styles.radioGrid}>
              {(['Male', 'Female', 'Other', 'Prefer not to say'] as const).map((value) => {
                const selected = gender === value;
                return (
                  <TouchableOpacity
                    key={value}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: selected }}
                    onPress={() => setGender(value)}
                    style={[styles.radioCard, selected && styles.radioCardActive]}
                  >
                    <View style={[styles.radioOuter, selected && styles.radioOuterActive]}>
                      {selected ? <View style={styles.radioInner} /> : null}
                    </View>
                    <Text
                      numberOfLines={1}
                      style={[styles.radioLabel, selected && styles.radioLabelActive]}
                    >
                      {value}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <TouchableOpacity style={styles.uploadBtn} onPress={() => void chooseDocuments()}>
              <Ionicons name="cloud-upload-outline" size={18} color={MOBILE_THEME.colors.primary} />
              <Text style={styles.uploadBtnText}>Attach documents (PDF, JPG, PNG)</Text>
            </TouchableOpacity>

            {documents.length > 0 && (
              <View style={styles.docList}>
                {documents.map((doc, index) => (
                  <TouchableOpacity
                    key={doc.uri + index}
                    accessibilityLabel={'Remove ' + doc.name}
                    onPress={() => setDocuments(documents.filter((_, i) => i !== index))}
                    style={styles.docChip}
                  >
                    <Ionicons name="document-outline" size={14} color={MOBILE_THEME.colors.primary} />
                    <Text numberOfLines={1} style={styles.docChipText}>
                      {doc.name}
                    </Text>
                    <Ionicons name="close-circle" size={16} color={MOBILE_THEME.colors.danger} />
                  </TouchableOpacity>
                ))}
              </View>
            )}

            <TouchableOpacity
              accessibilityRole="checkbox"
              accessibilityState={{ checked: consent }}
              onPress={() => {
                setConsent(!consent);
                clearFieldError('consent');
              }}
              style={[
                styles.checkboxCard,
                consent && styles.checkboxCardActive,
                fieldErrors.consent && styles.inputError,
              ]}
            >
              <View style={[styles.checkboxBox, consent && styles.checkboxBoxChecked]}>
                {consent ? <Ionicons name="checkmark" size={14} color="#FFFFFF" /> : null}
              </View>
              <View style={styles.checkboxTextWrap}>
                <Text style={styles.checkboxTitle}>Agree to continue</Text>
                <Text style={styles.checkboxSub}>
                  I agree to share my application details with {detail.college?.name || 'this college'} for admission review.
                </Text>
              </View>
            </TouchableOpacity>
            {fieldErrors.consent ? <Text style={styles.fieldErrorText}>{fieldErrors.consent}</Text> : null}

            {submitErr ? (
              <View style={styles.submitAlertBox}>
                <Ionicons name="alert-circle-outline" size={16} color="#B91C1C" />
                <Text style={styles.submitAlertText}>{submitErr}</Text>
              </View>
            ) : null}

            <TouchableOpacity
              disabled={submitting}
              style={[styles.submitBtn, (!consent || submitting) && styles.submitBtnDimmed]}
              onPress={() => void handleApply()}
            >
              <Text style={styles.submitBtnText}>{submitting ? 'Submitting...' : 'Submit application'}</Text>
            </TouchableOpacity>
          </>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32 },
  content: { padding: 16, paddingBottom: 32, gap: 12 },
  topActionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  topRightActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  backBtn: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  backText: { fontSize: 13, fontWeight: '700', color: MOBILE_THEME.colors.primary },
  saveChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.accentBorder,
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  saveChipActive: { backgroundColor: MOBILE_THEME.colors.accentBg },
  saveChipText: { fontSize: 12, fontWeight: '700', color: MOBILE_THEME.colors.primary },
  entityLinksRow: { flexDirection: 'row', gap: 8 },
  entityChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: MOBILE_THEME.colors.accentBg,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.accentBorder,
    borderRadius: 12,
    paddingVertical: 9,
    paddingHorizontal: 10,
  },
  entityChipText: { fontSize: 12, fontWeight: '700', color: MOBILE_THEME.colors.primary },
  offlineBanner: { backgroundColor: '#FEF3C7', padding: 8, borderRadius: 8 },
  offlineText: { color: '#92400E', fontSize: 12 },
  heroCard: {
    height: 190,
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: '#0F172A',
    justifyContent: 'flex-end',
  },
  heroImage: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  heroOverlay: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(15, 23, 42, 0.55)' },
  heroBody: { padding: 14, gap: 2 },
  heroMeta: { color: '#DBEAFE', fontSize: 11, fontWeight: '700' },
  heroTitle: { color: '#FFFFFF', fontSize: 18, fontWeight: '800' },
  heroCollege: { color: '#E2E8F0', fontSize: 13, fontWeight: '600' },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.accentBorder,
    gap: 8,
  },
  feeText: { fontSize: 14, fontWeight: '800', color: MOBILE_THEME.colors.text },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  accBadge: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  accBadgeText: { fontSize: 11, fontWeight: '700', color: '#065F46' },
  estBox: {
    marginTop: 6,
    borderRadius: 12,
    backgroundColor: MOBILE_THEME.colors.accentBg,
    padding: 10,
    gap: 6,
  },
  estTitle: { fontSize: 12, fontWeight: '700', color: MOBILE_THEME.colors.primary },
  gpaChip: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.accentBorder,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  gpaChipActive: { backgroundColor: MOBILE_THEME.colors.primary, borderColor: MOBILE_THEME.colors.primary },
  gpaChipText: { fontSize: 11, fontWeight: '700', color: MOBILE_THEME.colors.primary },
  gpaChipTextActive: { color: '#FFFFFF' },
  estResult: { fontSize: 12, fontWeight: '700', color: MOBILE_THEME.colors.text },
  mutedText: { fontSize: 12, color: MOBILE_THEME.colors.textMuted },
  section: { gap: 8 },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: MOBILE_THEME.colors.text },
  galleryItem: {
    width: 190,
    marginRight: 10,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.accentBorder,
  },
  galleryImg: { width: '100%', height: 110 },
  galleryCap: { padding: 6, fontSize: 11, fontWeight: '600', color: MOBILE_THEME.colors.text },
  termTab: {
    backgroundColor: MOBILE_THEME.colors.accentBg,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginRight: 6,
  },
  termTabActive: { backgroundColor: MOBILE_THEME.colors.primary },
  termTabText: { fontSize: 11, fontWeight: '700', color: MOBILE_THEME.colors.primary },
  termTabTextActive: { color: '#FFFFFF' },
  subjectRow: { fontSize: 12, color: MOBILE_THEME.colors.text, paddingVertical: 2 },
  input: {
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.accentBorder,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13,
  },
  submitBtn: {
    backgroundColor: MOBILE_THEME.colors.primary,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  submitBtnDimmed: {
    opacity: 0.72,
  },
  submitBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  fieldLabel: { fontSize: 12, fontWeight: '700', color: MOBILE_THEME.colors.text, marginTop: 4 },
  radioGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  radioCard: {
    width: '48.5%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.accentBorder,
    borderRadius: 11,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 11,
    paddingVertical: 10,
  },
  radioCardActive: {
    borderColor: MOBILE_THEME.colors.primary,
    backgroundColor: MOBILE_THEME.colors.accentBg,
  },
  radioOuter: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#94A3B8',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  radioOuterActive: {
    borderColor: MOBILE_THEME.colors.primary,
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: MOBILE_THEME.colors.primary,
  },
  radioLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: MOBILE_THEME.colors.textMuted,
    flex: 1,
  },
  radioLabelActive: {
    color: MOBILE_THEME.colors.primary,
    fontWeight: '700',
  },
  uploadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: MOBILE_THEME.colors.primary,
    backgroundColor: MOBILE_THEME.colors.accentBg,
    borderRadius: 11,
    paddingVertical: 11,
    paddingHorizontal: 12,
    marginTop: 2,
  },
  uploadBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: MOBILE_THEME.colors.primary,
  },
  docList: {
    gap: 6,
  },
  docChip: {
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
  docChipText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: MOBILE_THEME.colors.text,
  },
  checkboxCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.accentBorder,
    borderRadius: 12,
    backgroundColor: '#F8FAFC',
    padding: 12,
    marginTop: 2,
  },
  checkboxCardActive: {
    borderColor: MOBILE_THEME.colors.primary,
    backgroundColor: MOBILE_THEME.colors.accentBg,
  },
  checkboxBox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#94A3B8',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  checkboxBoxChecked: {
    borderColor: MOBILE_THEME.colors.primary,
    backgroundColor: MOBILE_THEME.colors.primary,
  },
  checkboxTextWrap: {
    flex: 1,
    gap: 2,
  },
  checkboxTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: MOBILE_THEME.colors.text,
  },
  checkboxSub: {
    fontSize: 12,
    lineHeight: 17,
    color: MOBILE_THEME.colors.textMuted,
  },
  errorText: { color: MOBILE_THEME.colors.danger, fontSize: 12 },
  inputError: {
    borderColor: '#EF4444',
    backgroundColor: '#FEF2F2',
  },
  fieldErrorText: {
    color: '#DC2626',
    fontSize: 11,
    fontWeight: '600',
    marginTop: -4,
    marginBottom: 2,
    paddingHorizontal: 2,
  },
  submitAlertBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingVertical: 9,
  },
  submitAlertText: {
    flex: 1,
    color: '#991B1B',
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 17,
  },
  successText: { color: MOBILE_THEME.colors.success, fontSize: 12 },
});
