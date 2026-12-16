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
import {
  formatAuthOrProfileError,
  validateChangePasswordForm,
  validateLoginForm,
  validateRegisterForm,
  validateStudentProfileForm,
} from '../utils/application-validation';

interface ProfileScreenProps {
  client: MobileApiClient;
  onSessionChanged: () => void;
  onOpenCollege?: (collegeIdOrSlug: string) => void;
  onOpenPortal?: () => void;
}

const STREAMS = ['Science', 'Management', 'Humanities', 'Education', 'Diploma'] as const;
type StreamOption = (typeof STREAMS)[number];
type LoginRoleTab = 'user' | 'college' | 'university' | 'admin';

export function ProfileScreen({
  client,
  onSessionChanged,
  onOpenPortal,
}: ProfileScreenProps) {
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [loginRole, setLoginRole] = useState<LoginRoleTab>('user');
  const [regRole, setRegRole] = useState<UserRole.USER | UserRole.UNIVERSITY | UserRole.COLLEGE>(UserRole.USER);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [uniName, setUniName] = useState('');
  const [colName, setColName] = useState('');
  const [affiliatedUniId, setAffiliatedUniId] = useState('');
  const [uniQuery, setUniQuery] = useState('');
  const [uniOptions, setUniOptions] = useState<{ id: string; name: string }[]>([]);

  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  // Common Application Academic Profile fields
  const [profLoading, setProfLoading] = useState(false);
  const [profSaving, setProfSaving] = useState(false);
  const [profPhone, setProfPhone] = useState('');
  const [profDob, setProfDob] = useState('');
  const [profGender, setProfGender] = useState<'Male' | 'Female' | 'Other' | 'Prefer not to say'>('Prefer not to say');
  const [profAddress, setProfAddress] = useState('');
  const [profGpa, setProfGpa] = useState('');
  const [profStream, setProfStream] = useState<StreamOption>('Science');
  const [profSchool, setProfSchool] = useState('');
  const [profYear, setProfYear] = useState('');

  // Change Password card state
  const [pwOpen, setPwOpen] = useState(false);
  const [curPw, setCurPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [pwSaving, setPwSaving] = useState(false);

  useEffect(() => {
    if (authMode !== 'register' || regRole !== UserRole.COLLEGE) return;
    let active = true;
    const timer = setTimeout(() => {
      client
        .getUniversities(1, 15, uniQuery)
        .then((res) => {
          if (!active) return;
          const rows = Array.isArray(res?.data) ? res.data : [];
          setUniOptions(rows);
          if (rows.length > 0 && !affiliatedUniId) {
            setAffiliatedUniId(rows[0].id);
          }
        })
        .catch(() => undefined);
    }, 200);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [client, authMode, regRole, uniQuery]);

  useEffect(() => {
    if (!client.currentUser || client.currentUser.role !== 'USER') {
      return;
    }
    let active = true;
    setProfLoading(true);
    client
      .getStudentProfile()
      .catch(() => null)
      .then((p) => {
        if (!active) return;
        if (p) {
          setProfPhone(p.phone || '');
          setProfDob(p.dateOfBirth ? String(p.dateOfBirth).slice(0, 10) : '');
          if (p.gender === 'Male' || p.gender === 'Female' || p.gender === 'Other' || p.gender === 'Prefer not to say') {
            setProfGender(p.gender);
          }
          setProfAddress(p.address || '');
          setProfGpa(p.plusTwoGpa != null ? String(p.plusTwoGpa) : '');
          if (STREAMS.includes(p.plusTwoStream)) {
            setProfStream(p.plusTwoStream);
          }
          setProfSchool(p.previousInstitution || '');
          setProfYear(p.passingYear != null ? String(p.passingYear) : '');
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
    const errMsg = validateLoginForm(email, password);
    if (errMsg) {
      setErr(errMsg);
      return;
    }
    try {
      const res = await client.login(loginRole, email.trim(), password);
      setMsg(`Signed in as ${res.user?.fullName} (${res.user?.role}).`);
      onSessionChanged();
    } catch (error: any) {
      setErr(formatAuthOrProfileError(error, 'Sign in failed. Please check your email and password.'));
    }
  };

  const handleRegister = async () => {
    setMsg(null);
    setErr(null);
    const errMsg = validateRegisterForm({
      fullName,
      email,
      password,
      role: regRole,
      universityName: uniName,
      collegeName: colName,
      affiliatedUniversityId: affiliatedUniId,
    });
    if (errMsg) {
      setErr(errMsg);
      return;
    }
    try {
      const payload: any = {
        fullName: fullName.trim(),
        email: email.trim(),
        password,
        role: regRole,
      };
      if (regRole === UserRole.UNIVERSITY) payload.universityName = uniName.trim();
      if (regRole === UserRole.COLLEGE) {
        payload.collegeName = colName.trim();
        payload.affiliatedUniversityId = affiliatedUniId;
      }
      const registration = await client.register(payload);
      try {
        const targetRole: LoginRoleTab =
          regRole === UserRole.UNIVERSITY
            ? 'university'
            : regRole === UserRole.COLLEGE
              ? 'college'
              : 'user';
        const loginRes = await client.login(targetRole, email.trim(), password);
        setMsg(`Welcome ${loginRes.user?.fullName}! Account created and signed in.`);
        onSessionChanged();
      } catch {
        setAuthMode('login');
        setMsg(registration.message || 'Account created. Sign in with your email and password.');
      }
    } catch (error: any) {
      setErr(formatAuthOrProfileError(error, 'Account creation failed. Please check your details.'));
    }
  };

  const handleSaveProfile = async () => {
    setMsg(null);
    setErr(null);
    const errMsg = validateStudentProfileForm({
      phone: profPhone,
      dateOfBirth: profDob,
      gpa: profGpa,
      passingYear: profYear,
    });
    if (errMsg) {
      setErr(errMsg);
      return;
    }
    setProfSaving(true);
    try {
      await client.updateStudentProfile({
        phone: profPhone.trim() || undefined,
        dateOfBirth: profDob.trim() || undefined,
        gender: profGender,
        address: profAddress.trim() || undefined,
        plusTwoGpa: profGpa.trim() ? Number(profGpa) : null,
        plusTwoStream: profStream,
        previousInstitution: profSchool.trim() || undefined,
        passingYear: profYear.trim() ? Number(profYear) : null,
      });
      setMsg('Common Academic Profile saved! Applications will auto-fill these details.');
    } catch (error: any) {
      setErr(formatAuthOrProfileError(error, 'Could not save your profile. Please check your details.'));
    } finally {
      setProfSaving(false);
    }
  };

  const handleChangePassword = async () => {
    setMsg(null);
    setErr(null);
    const errMsg = validateChangePasswordForm({
      currentPassword: curPw,
      newPassword: newPw,
      confirmPassword: confirmPw,
    });
    if (errMsg) {
      setErr(errMsg);
      return;
    }
    setPwSaving(true);
    try {
      await client.changePassword(curPw, newPw);
      setCurPw('');
      setNewPw('');
      setConfirmPw('');
      setPwOpen(false);
      setMsg('Password updated successfully.');
    } catch (error: any) {
      setErr(formatAuthOrProfileError(error, 'Could not update your password. Please try again.'));
    } finally {
      setPwSaving(false);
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

          {client.currentUser.role !== 'USER' ? (
            <View style={styles.card}>
              <View style={styles.sectionHeader}>
                <Ionicons name="briefcase-outline" size={18} color={MOBILE_THEME.colors.primary} />
                <Text style={styles.title}>
                  {client.currentUser.role === 'ADMIN'
                    ? 'System Administrator Control Center'
                    : client.currentUser.role === 'UNIVERSITY'
                      ? 'University Registrar Portal'
                      : 'College Administration Portal'}
                </Text>
              </View>
              {client.currentUser.institutionDeleted ? (
                <Text style={styles.errorText}>
                  Your institution account is soft-deleted. Open the portal below to contact Admin and submit a restore request.
                </Text>
              ) : (
                <Text style={styles.muted}>
                  Manage records, review workflows, and export CSV, Excel (.xlsx), and PDF directly from your mobile portal.
                </Text>
              )}
              {onOpenPortal && (
                <TouchableOpacity style={styles.loginBtn} onPress={onOpenPortal}>
                  <Ionicons name="open-outline" size={15} color="#FFFFFF" />
                  <Text style={styles.btnText}>Open {client.currentUser.role} Portal</Text>
                </TouchableOpacity>
              )}
            </View>
          ) : (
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
                  keyboardType="phone-pad"
                  placeholder="Phone (e.g. +977-9841234567)"
                  placeholderTextColor={MOBILE_THEME.colors.textMuted}
                  style={styles.input}
                />
                <TextInput
                  value={profDob}
                  onChangeText={setProfDob}
                  placeholder="Date of Birth (YYYY-MM-DD)"
                  placeholderTextColor={MOBILE_THEME.colors.textMuted}
                  style={styles.input}
                />
                <Text style={styles.fieldLabel}>Gender</Text>
                <View style={styles.chipRow}>
                  {(['Male', 'Female', 'Other', 'Prefer not to say'] as const).map((g) => (
                    <TouchableOpacity
                      key={g}
                      style={[styles.chip, profGender === g && styles.chipActive]}
                      onPress={() => setProfGender(g)}
                    >
                      <Text style={[styles.chipText, profGender === g && styles.chipTextActive]}>
                        {g}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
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
          )}

          {/* Change Password Card (All Signed-In Roles) */}
          <View style={styles.card}>
            <TouchableOpacity
              style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
              onPress={() => setPwOpen((v) => !v)}
            >
              <View style={styles.sectionHeader}>
                <Ionicons name="key-outline" size={18} color={MOBILE_THEME.colors.primary} />
                <Text style={styles.title}>Change Password</Text>
              </View>
              <Ionicons
                name={pwOpen ? 'chevron-up' : 'chevron-down'}
                size={18}
                color={MOBILE_THEME.colors.textMuted}
              />
            </TouchableOpacity>
            {pwOpen && (
              <>
                <Text style={styles.muted}>
                  Use at least 10 characters with uppercase, lowercase, number, and symbol.
                </Text>
                <TextInput
                  value={curPw}
                  onChangeText={setCurPw}
                  secureTextEntry
                  placeholder="Current Password"
                  placeholderTextColor={MOBILE_THEME.colors.textMuted}
                  style={styles.input}
                />
                <TextInput
                  value={newPw}
                  onChangeText={setNewPw}
                  secureTextEntry
                  placeholder="New Password"
                  placeholderTextColor={MOBILE_THEME.colors.textMuted}
                  style={styles.input}
                />
                <TextInput
                  value={confirmPw}
                  onChangeText={setConfirmPw}
                  secureTextEntry
                  placeholder="Confirm New Password"
                  placeholderTextColor={MOBILE_THEME.colors.textMuted}
                  style={styles.input}
                />
                <TouchableOpacity
                  style={styles.loginBtn}
                  disabled={pwSaving}
                  onPress={() => void handleChangePassword()}
                >
                  <Ionicons name="shield-checkmark-outline" size={15} color="#FFFFFF" />
                  <Text style={styles.btnText}>
                    {pwSaving ? 'Updating...' : 'Update Password'}
                  </Text>
                </TouchableOpacity>
              </>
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

          {authMode === 'login' ? (
            <>
              <Text style={styles.fieldLabel}>Portal Role</Text>
              <View style={styles.chipRow}>
                {(
                  [
                    ['user', 'Student'],
                    ['college', 'College'],
                    ['university', 'University'],
                    ['admin', 'Admin'],
                  ] as const
                ).map(([rk, rl]) => (
                  <TouchableOpacity
                    key={rk}
                    style={[styles.chip, loginRole === rk && styles.chipActive]}
                    onPress={() => setLoginRole(rk)}
                  >
                    <Text style={[styles.chipText, loginRole === rk && styles.chipTextActive]}>
                      {rl}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </>
          ) : (
            <>
              <Text style={styles.fieldLabel}>Account Type</Text>
              <View style={styles.chipRow}>
                {(
                  [
                    [UserRole.USER, 'Student'],
                    [UserRole.UNIVERSITY, 'University'],
                    [UserRole.COLLEGE, 'College'],
                  ] as const
                ).map(([rk, rl]) => (
                  <TouchableOpacity
                    key={rk}
                    style={[styles.chip, regRole === rk && styles.chipActive]}
                    onPress={() => setRegRole(rk)}
                  >
                    <Text style={[styles.chipText, regRole === rk && styles.chipTextActive]}>
                      {rl}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              <TextInput
                value={fullName}
                onChangeText={setFullName}
                placeholder="Full Name"
                placeholderTextColor={MOBILE_THEME.colors.textMuted}
                style={styles.input}
              />
              {regRole === UserRole.UNIVERSITY && (
                <TextInput
                  value={uniName}
                  onChangeText={setUniName}
                  placeholder="Official University Name"
                  placeholderTextColor={MOBILE_THEME.colors.textMuted}
                  style={styles.input}
                />
              )}
              {regRole === UserRole.COLLEGE && (
                <>
                  <TextInput
                    value={colName}
                    onChangeText={setColName}
                    placeholder="Official College Name"
                    placeholderTextColor={MOBILE_THEME.colors.textMuted}
                    style={styles.input}
                  />
                  <TextInput
                    value={uniQuery}
                    onChangeText={setUniQuery}
                    placeholder="Search Affiliated University..."
                    placeholderTextColor={MOBILE_THEME.colors.textMuted}
                    style={styles.input}
                  />
                  <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                    {uniOptions.map((u) => (
                      <TouchableOpacity
                        key={u.id}
                        style={[styles.chip, { marginRight: 6 }, affiliatedUniId === u.id && styles.chipActive]}
                        onPress={() => setAffiliatedUniId(u.id)}
                      >
                        <Text
                          style={[
                            styles.chipText,
                            affiliatedUniId === u.id && styles.chipTextActive,
                          ]}
                        >
                          {u.name}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </>
              )}
            </>
          )}
          <TextInput
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            placeholder="Email Address"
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
          {authMode === 'login' && <Text style={styles.muted}>Forgot your password? Contact the project administrator to reset it.</Text>}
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
              {authMode === 'login'
                ? `Sign In as ${loginRole.toUpperCase()}`
                : 'Create Account'}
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
