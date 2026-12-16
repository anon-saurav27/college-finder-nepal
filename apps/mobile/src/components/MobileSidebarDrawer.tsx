import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Dimensions,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { MOBILE_THEME } from '../theme/theme';

export type SidebarNavTarget =
  | 'Home'
  | 'SearchCourses'
  | 'SearchColleges'
  | 'SearchUniversities'
  | 'Map'
  | 'Scholarships'
  | 'Exams'
  | 'Saved'
  | 'Applications'
  | 'Portal'
  | 'CompareCourses'
  | 'CompareColleges'
  | 'Profile';

interface MobileSidebarDrawerProps {
  visible: boolean;
  onClose: () => void;
  activeKey: SidebarNavTarget;
  user: any | null;
  savedCount: number;
  compareCount?: number;
  compareCollegeCount?: number;
  onNavigate: (target: SidebarNavTarget) => void;
  onLogout: () => Promise<void> | void;
}

const DRAWER_WIDTH = Math.min(295, Math.round(Dimensions.get('window').width * 0.82));

export function MobileSidebarDrawer({
  visible,
  onClose,
  activeKey,
  user,
  savedCount,
  compareCount = 0,
  compareCollegeCount = 0,
  onNavigate,
  onLogout,
}: MobileSidebarDrawerProps) {
  const insets = useSafeAreaInsets();
  const translateX = useRef(new Animated.Value(-DRAWER_WIDTH)).current;

  useEffect(() => {
    Animated.timing(translateX, {
      toValue: visible ? 0 : -DRAWER_WIDTH,
      duration: 210,
      useNativeDriver: true,
    }).start();
  }, [visible, translateX]);

  const isInstitutional = Boolean(
    user && ['ADMIN', 'UNIVERSITY', 'COLLEGE'].includes(user.role),
  );

  const discoverItems: {
    key: SidebarNavTarget;
    label: string;
    icon: keyof typeof Ionicons.glyphMap;
  }[] = [
    { key: 'Home', label: 'Home Feed', icon: 'home-outline' },
    { key: 'SearchCourses', label: 'Search Courses', icon: 'book-outline' },
    { key: 'SearchColleges', label: 'Browse Colleges', icon: 'business-outline' },
    { key: 'SearchUniversities', label: 'Universities', icon: 'school-outline' },
    { key: 'Map', label: 'Campus Map (GPS)', icon: 'map-outline' },
    { key: 'Scholarships', label: 'Scholarships', icon: 'ribbon-outline' },
    { key: 'Exams', label: 'Entrance Exams', icon: 'calendar-outline' },
  ];

  const compareItems: {
    key: SidebarNavTarget;
    label: string;
    icon: keyof typeof Ionicons.glyphMap;
    badge?: number;
  }[] = [
    {
      key: 'CompareColleges',
      label: 'Compare Colleges',
      icon: 'business-outline',
      badge: compareCollegeCount > 0 ? compareCollegeCount : undefined,
    },
    {
      key: 'CompareCourses',
      label: 'Compare Courses',
      icon: 'git-compare-outline',
      badge: compareCount > 0 ? compareCount : undefined,
    },
  ];

  const workspaceItems: {
    key: SidebarNavTarget;
    label: string;
    icon: keyof typeof Ionicons.glyphMap;
    badge?: number;
  }[] = [
    {
      key: 'Saved',
      label: 'Saved Shortlist',
      icon: 'bookmark-outline',
      badge: savedCount > 0 ? savedCount : undefined,
    },
    isInstitutional
      ? {
          key: 'Portal',
          label: `${user.role === 'ADMIN' ? 'Admin' : user.role === 'UNIVERSITY' ? 'University' : 'College'} Portal`,
          icon: 'briefcase-outline',
        }
      : {
          key: 'Applications',
          label: 'My Applications',
          icon: 'document-text-outline',
        },
    { key: 'Profile', label: user ? 'Profile & Account' : 'Sign In / Register', icon: 'person-outline' },
  ];

  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      animationType="none"
      onRequestClose={onClose}
    >
      <View style={styles.modalRoot}>
        <Pressable
          style={styles.backdrop}
          onPress={onClose}
          accessibilityLabel="Close navigation menu backdrop"
        />
        <Animated.View
          style={[
            styles.drawerPanel,
            {
              width: DRAWER_WIDTH,
              transform: [{ translateX }],
            },
          ]}
        >
          {/* Drawer Header */}
          <View style={[styles.header, { paddingTop: Math.max(insets.top, 20) + 12 }]}>
            <View style={styles.brandRow}>
              <View style={styles.brandLeft}>
                <View style={styles.logoCircle}>
                  <Ionicons name="school" size={18} color={MOBILE_THEME.colors.primary} />
                </View>
                <View>
                  <Text style={styles.brandTitle}>EduPool</Text>
                  <Text style={styles.brandSub}>CollegeNepal Mobile</Text>
                </View>
              </View>
              <TouchableOpacity
                accessibilityLabel="Close navigation menu"
                onPress={onClose}
                style={styles.closeIconBtn}
              >
                <Ionicons name="close" size={20} color="#FFFFFF" />
              </TouchableOpacity>
            </View>

            {user ? (
              <View style={styles.userCard}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.userName} numberOfLines={1}>
                    {user.fullName || 'Account User'}
                  </Text>
                  <Text style={styles.userEmail} numberOfLines={1}>
                    {user.email}
                  </Text>
                </View>
                <View style={styles.rolePill}>
                  <Text style={styles.rolePillText}>{user.role}</Text>
                </View>
              </View>
            ) : (
              <TouchableOpacity
                style={styles.guestCard}
                onPress={() => {
                  onClose();
                  onNavigate('Profile');
                }}
              >
                <Ionicons name="person-circle-outline" size={20} color="#DBEAFE" />
                <Text style={styles.guestText}>Sign in to apply, save &amp; track</Text>
                <Ionicons name="chevron-forward" size={16} color="#DBEAFE" />
              </TouchableOpacity>
            )}
          </View>

          {/* Navigation Links */}
          <ScrollView style={styles.navScroll} contentContainerStyle={styles.navContent}>
            <Text style={styles.sectionLabel}>DISCOVER</Text>
            {discoverItems.map((item) => {
              const active = activeKey === item.key;
              return (
                <TouchableOpacity
                  key={item.key}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  style={[styles.navItem, active && styles.navItemActive]}
                  onPress={() => {
                    onClose();
                    onNavigate(item.key);
                  }}
                >
                  <View style={[styles.activeBar, active && styles.activeBarVisible]} />
                  <Ionicons
                    name={item.icon}
                    size={19}
                    color={active ? MOBILE_THEME.colors.primary : MOBILE_THEME.colors.textMuted}
                  />
                  <Text style={[styles.navText, active && styles.navTextActive]}>{item.label}</Text>
                </TouchableOpacity>
              );
            })}

            <Text style={[styles.sectionLabel, { marginTop: 14 }]}>COMPARE</Text>
            {compareItems.map((item) => {
              const active = activeKey === item.key;
              return (
                <TouchableOpacity
                  key={item.key}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  style={[styles.navItem, active && styles.navItemActive]}
                  onPress={() => {
                    onClose();
                    onNavigate(item.key);
                  }}
                >
                  <View style={[styles.activeBar, active && styles.activeBarVisible]} />
                  <Ionicons
                    name={item.icon}
                    size={19}
                    color={active ? MOBILE_THEME.colors.primary : MOBILE_THEME.colors.textMuted}
                  />
                  <Text style={[styles.navText, active && styles.navTextActive]}>{item.label}</Text>
                  {item.badge ? (
                    <View style={styles.badge}>
                      <Text style={styles.badgeText}>{item.badge > 99 ? '99+' : item.badge}</Text>
                    </View>
                  ) : null}
                </TouchableOpacity>
              );
            })}

            <Text style={[styles.sectionLabel, { marginTop: 14 }]}>WORKSPACE</Text>
            {workspaceItems.map((item) => {
              const active = activeKey === item.key;
              return (
                <TouchableOpacity
                  key={item.key}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  style={[styles.navItem, active && styles.navItemActive]}
                  onPress={() => {
                    onClose();
                    onNavigate(item.key);
                  }}
                >
                  <View style={[styles.activeBar, active && styles.activeBarVisible]} />
                  <Ionicons
                    name={item.icon}
                    size={19}
                    color={active ? MOBILE_THEME.colors.primary : MOBILE_THEME.colors.textMuted}
                  />
                  <Text style={[styles.navText, active && styles.navTextActive]}>{item.label}</Text>
                  {item.badge ? (
                    <View style={styles.badge}>
                      <Text style={styles.badgeText}>{item.badge > 99 ? '99+' : item.badge}</Text>
                    </View>
                  ) : null}
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* Footer Action */}
          <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 14) + 8 }]}>
            {user ? (
              <TouchableOpacity
                style={styles.logoutBtn}
                onPress={async () => {
                  onClose();
                  await onLogout();
                }}
              >
                <Ionicons name="log-out-outline" size={17} color="#DC2626" />
                <Text style={styles.logoutText}>Sign Out</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={styles.signInBtn}
                onPress={() => {
                  onClose();
                  onNavigate('Profile');
                }}
              >
                <Ionicons name="log-in-outline" size={17} color="#FFFFFF" />
                <Text style={styles.signInText}>Sign In / Create Account</Text>
              </TouchableOpacity>
            )}
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalRoot: {
    flex: 1,
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
  },
  drawerPanel: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    zIndex: 20,
    backgroundColor: '#FFFFFF',
    shadowColor: '#0F172A',
    shadowOpacity: 0.25,
    shadowRadius: 16,
    shadowOffset: { width: 4, height: 0 },
    elevation: 24,
  },
  header: {
    backgroundColor: MOBILE_THEME.colors.primary,
    paddingHorizontal: 16,
    paddingBottom: 16,
    gap: 12,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brandLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  logoCircle: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandTitle: { color: '#FFFFFF', fontSize: 17, fontWeight: '800' },
  brandSub: { color: '#DBEAFE', fontSize: 11, fontWeight: '600' },
  closeIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  userCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    borderRadius: 12,
    padding: 10,
  },
  userName: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  userEmail: { color: '#DBEAFE', fontSize: 11, marginTop: 1 },
  rolePill: {
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  rolePillText: { color: MOBILE_THEME.colors.primary, fontSize: 10, fontWeight: '800' },
  guestCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    borderRadius: 12,
    padding: 10,
  },
  guestText: { color: '#FFFFFF', fontSize: 12, fontWeight: '600', flex: 1 },
  navScroll: { flex: 1 },
  navContent: { paddingVertical: 12, paddingHorizontal: 10, gap: 3 },
  sectionLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.9,
    color: '#64748B',
    paddingHorizontal: 10,
    marginBottom: 4,
  },
  navItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingVertical: 10,
    paddingRight: 12,
    borderRadius: 11,
  },
  navItemActive: {
    backgroundColor: MOBILE_THEME.colors.accentBg,
  },
  activeBar: {
    width: 4,
    height: 20,
    borderRadius: 2,
    backgroundColor: 'transparent',
  },
  activeBarVisible: {
    backgroundColor: MOBILE_THEME.colors.primary,
  },
  navText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: MOBILE_THEME.colors.text,
  },
  navTextActive: {
    color: MOBILE_THEME.colors.primary,
    fontWeight: '800',
  },
  badge: {
    minWidth: 22,
    height: 20,
    borderRadius: 999,
    backgroundColor: MOBILE_THEME.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  badgeText: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
  footer: {
    borderTopWidth: 1,
    borderTopColor: MOBILE_THEME.colors.hairline,
    paddingHorizontal: 14,
    paddingTop: 12,
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 11,
    paddingVertical: 11,
  },
  logoutText: { color: '#DC2626', fontSize: 13, fontWeight: '700' },
  signInBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: MOBILE_THEME.colors.primary,
    borderRadius: 11,
    paddingVertical: 11,
  },
  signInText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
});
