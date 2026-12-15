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
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { MobileApiClient } from '../services/mobile-client';
import { MOBILE_THEME, formatFee } from '../theme/theme';

interface OfferingDetailScreenProps {
  client: MobileApiClient;
  offeringId: string;
  onBack: () => void;
  onSubmitted: () => void;
  isSaved?: boolean;
  onToggleFavorite?: (id: string) => void;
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
  const [existingApp, setExistingApp] = useState<any | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    client
      .getOfferingDetail(offeringId)
      .then((d) => {
        if (active) setDetail(d);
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
    if (!client.currentUser) { setSubmitErr('Sign in on the Profile tab to apply.'); return; }
    if (!consent) { setSubmitErr('Consent is required to submit your application.'); return; }
    setSubmitting(true);
    setSubmitErr(null);
    setSubmitMsg(null);
    try {
      const created = await client.submitApplication({
        collegeProgramId: offeringId,
        preferredIntake: intake,
        fullName,
        email,
        phone,
        dateOfBirth: birthDate,
        gender,
        address,
        gpaOrPercentage: Number(gpa),
        previousInstitution: prevSchool,
        passingYear: Number(passingYear),
        consentGiven: true,
      }, documents.map(doc => ({uri:doc.uri,name:doc.name,type:doc.mimeType || 'application/octet-stream'})));
      setExistingApp(created);
      setSubmitMsg(`Application #${String(created.id).slice(0, 8)} submitted!`);
      onSubmitted();
    } catch (err: any) {
      setSubmitErr(err?.message || 'Sign in as a Student on Profile before applying.');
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
            Brochure PDF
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

        {detail.scholarships?.map((award: {id:string; title:string; criteria:string; percentage:number}) =>
          <View key={award.id} style={styles.estBox}><Text style={styles.estTitle}>{award.title}</Text>
            <Text>{award.criteria}</Text><Text>{award.percentage}% scholarship</Text>
            {detail.feeStructure?.totalEstimatedFee != null && <Text>Estimated fee with award: {formatFee(Math.round(detail.feeStructure.totalEstimatedFee * (1 - award.percentage / 100)))}</Text>}
          </View>)}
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
            <TextInput value={fullName} onChangeText={setFullName} placeholder="Full Name" style={styles.input} />
            <TextInput value={email} onChangeText={setEmail} placeholder="Email" style={styles.input} />
            <TextInput value={phone} onChangeText={setPhone} placeholder="+977-9841234567" style={styles.input} />
            <TextInput value={gpa} onChangeText={setGpa} placeholder="GPA" style={styles.input} />
            <TextInput value={prevSchool} onChangeText={setPrevSchool} placeholder="Previous School" style={styles.input} />
            <TextInput value={passingYear} onChangeText={setPassingYear} placeholder="Passing Year" style={styles.input} />
            <TextInput value={intake} onChangeText={setIntake} placeholder="Preferred intake (month and year)" style={styles.input} />
            <TextInput value={birthDate} onChangeText={setBirthDate} placeholder="Date of birth (YYYY-MM-DD)" style={styles.input} />
            <TextInput value={address} onChangeText={setAddress} placeholder="Address" style={styles.input} />
            <Text>Gender</Text>
            {(['Male','Female','Other','Prefer not to say'] as const).map(value =>
              <TouchableOpacity key={value} accessibilityRole="radio" accessibilityState={{checked:gender === value}} onPress={() => setGender(value)}>
                <Text style={styles.subjectRow}>{gender === value ? '[x]' : '[ ]'} {value}</Text></TouchableOpacity>)}
            <TouchableOpacity style={styles.input} onPress={() => void chooseDocuments()}><Text>Attach documents (PDF, JPG or PNG)</Text></TouchableOpacity>
            {documents.map((doc,index) => <TouchableOpacity key={doc.uri + index} accessibilityLabel={'Remove ' + doc.name}
              onPress={() => setDocuments(documents.filter((_,i) => i !== index))}><Text>{doc.name} ? Remove</Text></TouchableOpacity>)}
            <TouchableOpacity accessibilityRole="checkbox" accessibilityState={{checked:consent}} onPress={() => setConsent(!consent)}>
              <Text style={styles.subjectRow}>{consent ? '[x]' : '[ ]'} I agree to share my application with {detail.college?.name || 'this college'} for admission review.</Text>
            </TouchableOpacity>
            <TouchableOpacity disabled={submitting} style={styles.submitBtn} onPress={() => void handleApply()}>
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
    paddingVertical: 11,
    alignItems: 'center',
  },
  submitBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  errorText: { color: MOBILE_THEME.colors.danger, fontSize: 12 },
  successText: { color: MOBILE_THEME.colors.success, fontSize: 12 },
});
