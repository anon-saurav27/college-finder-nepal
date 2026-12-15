import React, { useEffect, useState } from 'react';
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
import { UserRole } from '@collegenepal/shared';
import { MobileApiClient } from '../services/mobile-client';
import { MOBILE_THEME } from '../theme/theme';

interface ProfileScreenProps {
  client: MobileApiClient;
  onSessionChanged: () => void;
  onOpenCollege?: (collegeIdOrSlug: string) => void;
}

const STREAMS = ['Science', 'Management', 'Humanities', 'Education', 'Diploma'] as const;
type StreamOption = (typeof STREAMS)[number];

export function ProfileScreen({
  client,
  onSessionChanged,
  onOpenCollege,
}: ProfileScreenProps) {
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  // Common Application Academic Profile fields
  const [profLoading, setProfLoading] = useState(false);
  const [profSaving, setProfSaving] = useState(false);
  const [profPhone, setProfPhone] = useState('');
  const [profAddress, setProfAddress] = useState('');
  const [profGpa, setProfGpa] = useState('');
  const [profStream, setProfStream] = useState<StreamOption>('Science');
  const [profSchool, setProfSchool] = useState('');
  const [profYear, setProfYear] = useState('');
  const [myInquiries, setMyInquiries] = useState<any[]>([]);

  useEffect(() => {
    if (!client.currentUser) {
      setMyInquiries([]);
      return;
    }
    let active = true;
    setProfLoading(true);
    Promise.all([
      client.getStudentProfile().catch(() => null),
      client.getMyInquiries().catch(() => []),
    ])
      .then(([p, inqList]) => {
        if (!active) return;
        if (p) {
          setProfPhone(p.phone || '');
          setProfAddress(p.address || '');
          setProfGpa(p.plusTwoGpa != null ? String(p.plusTwoGpa) : '');
          if (STREAMS.includes(p.plusTwoStream)) {
            setProfStream(p.plusTwoStream);
          }
          setProfSchool(p.previousInstitution || '');
          setProfYear(p.passingYear != null ? String(p.passingYear) : '');
        }
        if (Array.isArray(inqList)) {
          setMyInquiries(inqList);
        }
      })
      .finally(() => {
        if (active) setProfLoading(false);
      });
    return () => {
      active = false;
    };
  }, [client, client.currentUser]);

  const handleLogin = async () => {
    setMsg(null);
    setErr(null);
    try {
      const res = await client.login('user', email.trim(), password);
      setMsg(`Signed in as ${res.user?.fullName} (stored in SecureStore).`);
      onSessionChanged();
    } catch (error: any) {
      setErr(error?.message || 'Sign in failed.');
    }
  };

  const handleRegister = async () => {
    setMsg(null);
    setErr(null);
    if (!fullName.trim()) {
      setErr('Enter your full name to create an account.');
      return;
    }
    try {
      const registration = await client.register({
        fullName: fullName.trim(),
        email: email.trim(),
        password,
        role: UserRole.USER,
      });
      try {
        const loginRes = await client.login('user', email.trim(), password);
        setMsg(`Welcome ${loginRes.user?.fullName}! Account created and signed in.`);
        onSessionChanged();
      } catch {
        setAuthMode('login');
        setMsg(registration.message || 'Account created. Sign in with your email and password.');
      }
    } catch (error: any) {
      setErr(error?.message || 'Account registration failed.');
    }
  };

  const handleSaveProfile = async () => {
    setMsg(null);
    setErr(null);
    setProfSaving(true);
    try {
      await client.updateStudentProfile({
        phone: profPhone.trim() || undefined,
        address: profAddress.trim() || undefined,
        plusTwoGpa: profGpa.trim() ? Number(profGpa) : null,
        plusTwoStream: profStream,
        previousInstitution: profSchool.trim() || undefined,
        passingYear: profYear.trim() ? Number(profYear) : null,
      });
      setMsg('Common Academic Profile saved! Future applications will auto-fill.');
    } catch (error: any) {
      setErr(error?.message || 'Failed to save Common Academic Profile.');
    } finally {
      setProfSaving(false);
    }
  };

  const handleLogout = async () => {
    await client.logout();
    setMsg('Signed out and cleared SecureStore tokens.');
    onSessionChanged();
  };

  return (
    <ScrollView contentContainerStyle={styles.content}>
      {msg && (
        <View style={styles.msgBoxOk}>
          <Ionicons name="checkmark-circle" size={16} color={MOBILE_THEME.colors.success} />
          <Text style={styles.successText}>{msg}</Text>
        </View>
      )}
      {err && (
        <View style={styles.msgBoxErr}>
          <Ionicons name="alert-circle" size={16} color={MOBILE_THEME.colors.danger} />
          <Text style={styles.errorText}>{err}</Text>
        </View>
      )}

      {client.currentUser ? (
        <>
          <View style={styles.card}>
            <View style={styles.profileHeader}>
              <Ionicons name="person-circle" size={44} color={MOBILE_THEME.colors.primary} />
              <View style={{ flex: 1 }}>
                <Text style={styles.title}>{client.currentUser.fullName}</Text>
                <Text style={styles.muted}>
                  {client.currentUser.email} • {client.currentUser.role}
                </Text>
              </View>
            </View>
            <TouchableOpacity style={styles.logoutBtn} onPress={() => void handleLogout()}>
              <Ionicons name="log-out-outline" size={16} color="#FFFFFF" />
              <Text style={styles.btnText}>Sign Out</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.card}>
            <View style={styles.sectionHeader}>
              <Ionicons name="document-attach-outline" size={18} color={MOBILE_THEME.colors.primary} />
              <Text style={styles.title}>Common Academic Profile</Text>
            </View>
            <Text style={styles.muted}>
              Save once to auto-fill +2 GPA, stream, and contact details across college applications.
            </Text>

            {profLoading ? (
              <ActivityIndicator color={MOBILE_THEME.colors.primary} />
            ) : (
              <>
                <TextInput
                  value={profPhone}
                  onChangeText={setProfPhone}
                  placeholder="Phone (e.g. +977-9841234567)"
                  placeholderTextColor={MOBILE_THEME.colors.textMuted}
                  style={styles.input}
                />
                <TextInput
                  value={profAddress}
                  onChangeText={setProfAddress}
                  placeholder="City / Address (e.g. Kathmandu, Nepal)"
                  placeholderTextColor={MOBILE_THEME.colors.textMuted}
                  style={styles.input}
                />
                <Text style={styles.fieldLabel}>+2 Stream</Text>
                <View style={styles.chipRow}>
                  {STREAMS.map((st) => (
                    <TouchableOpacity
                      key={st}
                      style={[styles.chip, profStream === st && styles.chipActive]}
                      onPress={() => setProfStream(st)}
                    >
                      <Text style={[styles.chipText, profStream === st && styles.chipTextActive]}>
                        {st}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
                <View style={styles.row2}>
                  <TextInput
                    value={profGpa}
                    onChangeText={setProfGpa}
                    keyboardType="decimal-pad"
                    placeholder="+2 GPA (0–4.0)"
                    placeholderTextColor={MOBILE_THEME.colors.textMuted}
                    style={[styles.input, { flex: 1 }]}
                  />
                  <TextInput
                    value={profYear}
                    onChangeText={setProfYear}
                    keyboardType="number-pad"
                    placeholder="Pass Year"
                    placeholderTextColor={MOBILE_THEME.colors.textMuted}
                    style={[styles.input, { flex: 1 }]}
                  />
                </View>
                <TextInput
                  value={profSchool}
                  onChangeText={setProfSchool}
                  placeholder="Previous +2 / High School"
                  placeholderTextColor={MOBILE_THEME.colors.textMuted}
                  style={styles.input}
                />
                <TouchableOpacity
                  style={styles.loginBtn}
                  disabled={profSaving}
                  onPress={() => void handleSaveProfile()}
                >
                  <Ionicons name="save-outline" size={15} color="#FFFFFF" />
                  <Text style={styles.btnText}>
                    {profSaving ? 'Saving...' : 'Save Academic Profile'}
                  </Text>
                </TouchableOpacity>
              </>
            )}
          </View>

          <View style={styles.card}>
            <View style={styles.sectionHeader}>
              <Ionicons name="chatbubbles-outline" size={18} color={MOBILE_THEME.colors.primary} />
              <Text style={styles.title}>My Counseling Threads ({myInquiries.length})</Text>
            </View>
            {myInquiries.length === 0 ? (
              <Text style={styles.muted}>
                Message any college admissions counselor directly from the Chat tab on a college profile.
              </Text>
            ) : (
              myInquiries.map((thread) => {
                const lastMsg = thread.messages?.[thread.messages.length - 1];
                return (
                  <TouchableOpacity
                    key={thread.collegeId}
                    style={styles.visitItem}
                    onPress={() => onOpenCollege?.(thread.collegeSlug || thread.collegeId)}
                  >
                    <View style={styles.visitTopRow}>
                      <Text style={styles.visitCollege} numberOfLines={1}>
                        {thread.collegeName}
                      </Text>
                      <Ionicons
                        name="chevron-forward"
                        size={15}
                        color={MOBILE_THEME.colors.primary}
                      />
                    </View>
                    {lastMsg && (
                      <Text style={styles.muted} numberOfLines={2}>
                        {lastMsg.senderName}: {lastMsg.body}
                      </Text>
                    )}
                  </TouchableOpacity>
                );
              })
            )}
          </View>
        </>
      ) : (
        <View style={styles.card}>
          <View style={styles.authSwitchRow}>
            <TouchableOpacity
              style={[styles.authTab, authMode === 'login' && styles.authTabActive]}
              onPress={() => setAuthMode('login')}
            >
              <Text style={[styles.authTabText, authMode === 'login' && styles.authTabTextActive]}>
                Sign In
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.authTab, authMode === 'register' && styles.authTabActive]}
              onPress={() => setAuthMode('register')}
            >
              <Text
                style={[styles.authTabText, authMode === 'register' && styles.authTabTextActive]}
              >
                Create Account
              </Text>
            </TouchableOpacity>
          </View>

          {authMode === 'register' && (
            <TextInput
              value={fullName}
              onChangeText={setFullName}
              placeholder="Full Name"
              placeholderTextColor={MOBILE_THEME.colors.textMuted}
              style={styles.input}
            />
          )}
          <TextInput
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            placeholder="Student Email"
            placeholderTextColor={MOBILE_THEME.colors.textMuted}
            style={styles.input}
          />
          <TextInput
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            placeholder={authMode === 'register' ? "Password (10+ characters, upper, lower, digit, symbol)" : "Password"}
            placeholderTextColor={MOBILE_THEME.colors.textMuted}
            style={styles.input}
          />
          {authMode === 'login' && <Text>Forgot your password? Contact the project administrator to reset it.</Text>}
          <TouchableOpacity
            style={styles.loginBtn}
            onPress={() => void (authMode === 'login' ? handleLogin() : handleRegister())}
          >
            <Ionicons
              name={authMode === 'login' ? 'log-in-outline' : 'person-add-outline'}
              size={16}
              color="#FFFFFF"
            />
            <Text style={styles.btnText}>
              {authMode === 'login' ? 'Sign In' : 'Create Student Account'}
            </Text>
          </TouchableOpacity>
        </View>
      )}

    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 32, gap: 14 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.accentBorder,
    gap: 10,
  },
  profileHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  title: { fontSize: 15, fontWeight: '700', color: MOBILE_THEME.colors.text },
  muted: { fontSize: 12, color: MOBILE_THEME.colors.textMuted },
  fieldLabel: { fontSize: 12, fontWeight: '700', color: MOBILE_THEME.colors.text },
  authSwitchRow: { flexDirection: 'row', gap: 8 },
  authTab: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 10,
    alignItems: 'center',
    backgroundColor: MOBILE_THEME.colors.canvas,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.hairline,
  },
  authTabActive: {
    backgroundColor: MOBILE_THEME.colors.accentBg,
    borderColor: MOBILE_THEME.colors.primary,
  },
  authTabText: { fontSize: 12, fontWeight: '700', color: MOBILE_THEME.colors.textMuted },
  authTabTextActive: { color: MOBILE_THEME.colors.primary },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: MOBILE_THEME.colors.canvas,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.accentBorder,
  },
  chipActive: {
    backgroundColor: MOBILE_THEME.colors.primary,
    borderColor: MOBILE_THEME.colors.primary,
  },
  chipText: { fontSize: 11, fontWeight: '600', color: MOBILE_THEME.colors.text },
  chipTextActive: { color: '#FFFFFF' },
  row2: { flexDirection: 'row', gap: 8 },
  input: {
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.accentBorder,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    color: MOBILE_THEME.colors.text,
  },
  loginBtn: {
    flexDirection: 'row',
    gap: 6,
    backgroundColor: MOBILE_THEME.colors.primary,
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoutBtn: {
    flexDirection: 'row',
    gap: 6,
    backgroundColor: MOBILE_THEME.colors.danger,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  secondaryBtn: {
    backgroundColor: MOBILE_THEME.colors.accentBg,
    borderRadius: 10,
    paddingVertical: 9,
    alignItems: 'center',
  },
  secondaryBtnText: { color: MOBILE_THEME.colors.primary, fontWeight: '700', fontSize: 12 },
  msgBoxOk: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#DCFCE7',
    borderRadius: 10,
    padding: 10,
  },
  msgBoxErr: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FEE2E2',
    borderRadius: 10,
    padding: 10,
  },
  successText: { color: '#166534', fontSize: 12, fontWeight: '600', flex: 1 },
  errorText: { color: '#991B1B', fontSize: 12, fontWeight: '600', flex: 1 },
  visitItem: {
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.hairline,
    borderRadius: 12,
    padding: 10,
    gap: 4,
  },
  visitTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  visitCollege: { fontSize: 13, fontWeight: '700', color: MOBILE_THEME.colors.text, flex: 1 },
  visitStatusPill: {
    backgroundColor: MOBILE_THEME.colors.accentBg,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  visitStatusText: { fontSize: 10, fontWeight: '800', color: MOBILE_THEME.colors.primary },
});
