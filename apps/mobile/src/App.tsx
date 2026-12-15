import React, { useEffect, useMemo, useState } from 'react';
import {
  Linking,
  Alert,
  ActivityIndicator,
  BackHandler,
  Platform,
  StatusBar as RNStatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { MOBILE_THEME } from './theme/theme';
import { MobileApiClient, validateDeepLink } from './services/mobile-client';
import { HomeScreen } from './screens/HomeScreen';
import { SearchScreen } from './screens/SearchScreen';
import { OfferingDetailScreen } from './screens/OfferingDetailScreen';
import { CollegeDetailScreen } from './screens/CollegeDetailScreen';
import { UniversityDetailScreen } from './screens/UniversityDetailScreen';
import { MatcherScreen } from './screens/MatcherScreen';
import { EntranceExamsScreen } from './screens/EntranceExamsScreen';
import { SavedScreen } from './screens/SavedScreen';
import { ApplicationsScreen } from './screens/ApplicationsScreen';
import { ProfileScreen } from './screens/ProfileScreen';

import { CollegeSelection, ScholarshipsScreen } from './screens/CollegeDiscovery';

export type BottomTabName = 'Home' | 'Search' | 'Saved' | 'Applications' | 'Profile';

const TAB_ITEMS: {
  key: BottomTabName;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  activeIcon: keyof typeof Ionicons.glyphMap;
}[] = [
  { key: 'Home', label: 'Home', icon: 'home-outline', activeIcon: 'home' },
  { key: 'Search', label: 'Search', icon: 'search-outline', activeIcon: 'search' },
  { key: 'Saved', label: 'Saved', icon: 'bookmark-outline', activeIcon: 'bookmark' },
  { key: 'Applications', label: 'Apps', icon: 'document-text-outline', activeIcon: 'document-text' },
  { key: 'Profile', label: 'Profile', icon: 'person-outline', activeIcon: 'person' },
];

/**
 * CollegeNepal Expo React Native Application
 * Connects to the live PostgreSQL-backed API with 5 icon Bottom Tabs, Safe-Area Top/Bottom
 * margins, native Filter Sheet, Pull-to-Refresh, Campus Photo Galleries, Syllabus Tabs,
 * Offline Cache, and SecureStore.
 */
export default function App() {
  return (
    <SafeAreaProvider>
      <AppContent />
    </SafeAreaProvider>
  );
}

function AppContent() {
  const insets = useSafeAreaInsets();
  const topInset = Math.max(
    insets.top,
    Platform.OS === 'android' ? (RNStatusBar.currentHeight ?? 28) : 12,
  );
  const bottomInset = Math.max(insets.bottom, Platform.OS === 'android' ? 16 : 10);

  const client = useMemo(() => new MobileApiClient(), []);
  const [activeTab, setActiveTab] = useState<BottomTabName>('Home');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedOfferingId, setSelectedOfferingId] = useState<string | null>(null);
  const [selectedCollegeId, setSelectedCollegeId] = useState<string | null>(null);
  const [selectedUniversityId, setSelectedUniversityId] = useState<string | null>(null);
  const [matcherOpen, setMatcherOpen] = useState(false);
  const [scholarshipsOpen, setScholarshipsOpen] = useState(false);
  const [restoring,setRestoring] = useState(true);
  const [hubOpen, setHubOpen] = useState(false);
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [sessionVersion, setSessionVersion] = useState(0);

  useEffect(() => {
    let active = true;
    client.onSessionCleared = () => { setSavedIds([]); setSessionVersion(v => v + 1); };
    client.restoreSession().catch(() => undefined).finally(() => {
      if(active) { setSessionVersion(v => v + 1); setRestoring(false); }
    });
    return () => { active = false; client.onSessionCleared = undefined; };
  },[client]);

  const clearOverlays = () => {
    setScholarshipsOpen(false);
    setSelectedOfferingId(null);
    setSelectedCollegeId(null);
    setSelectedUniversityId(null);
    setMatcherOpen(false);
    setHubOpen(false);
  };

  const handleDeepLink = (url: string) => {
    const parsed = validateDeepLink(url);
    if (!parsed.valid) return;
    if (parsed.screen === 'OfferingDetail' && parsed.paramId) {
      setSelectedOfferingId(parsed.paramId);
    } else if (parsed.screen === 'CollegeDetail' && parsed.paramId) {
      setSelectedOfferingId(null);
      setSelectedCollegeId(parsed.paramId);
    } else if (parsed.screen === 'UniversityDetail' && parsed.paramId) {
      setSelectedOfferingId(null);
      setSelectedCollegeId(null);
      setSelectedUniversityId(parsed.paramId);
    } else if (parsed.screen === 'Search') {
      clearOverlays();
      setActiveTab('Search');
    }
  };

  useEffect(() => {
    Linking.getInitialURL()
      .then((url) => {
        if (url) handleDeepLink(url);
      })
      .catch(() => undefined);

    const sub = Linking.addEventListener('url', ({ url }) => handleDeepLink(url));
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (!client.currentUser) {
      setSavedIds([]);
      return;
    }
    let active = true;
    client
      .getFavorites()
      .then((res) => {
        if (!active) return;
        const rows = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
        const ids = rows
          .map((row: any) => {
            if (row.offering?.id) client.offlineCache.saveViewedItem('offering',row.offering.id,row.offering);
            return row.collegeProgramId || row.offering?.id;
          })
          .filter(Boolean);
        setSavedIds(ids);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [client, sessionVersion]);

  const handleToggleFavorite = async (id: string) => {
    const isSaved = savedIds.includes(id);
    if (!client.currentUser) {
      clearOverlays(); setActiveTab('Profile');
      Alert.alert('Sign in to save courses'); return;
    }
    try {
      await client.toggleFavorite(id,isSaved);
      setSavedIds(prev => isSaved ? prev.filter(x => x !== id) : [...new Set([...prev,id])]);
    } catch { Alert.alert('Could not update saved courses.'); }
  };

  const hasOverlay = Boolean(
    selectedOfferingId || selectedCollegeId || selectedUniversityId || matcherOpen || hubOpen || scholarshipsOpen,
  );

  const handleHeaderBack = () => {
    if (selectedOfferingId) {
      setSelectedOfferingId(null);
    } else if (selectedCollegeId) {
      setSelectedCollegeId(null);
    } else if (selectedUniversityId) {
      setSelectedUniversityId(null);
    } else if (scholarshipsOpen) {
      setScholarshipsOpen(false);
    } else if (matcherOpen) {
      setMatcherOpen(false);
    } else if (hubOpen) {
      setHubOpen(false);
    }
  };

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!hasOverlay) return false;
      handleHeaderBack();
      return true;
    });
    return () => sub.remove();
  }, [selectedCollegeId,selectedOfferingId,selectedUniversityId,matcherOpen,hubOpen,scholarshipsOpen]);

  const headerSubtitle = selectedOfferingId
    ? 'Course & Campus Detail'
    : selectedCollegeId
      ? 'College Profile'
      : selectedUniversityId
        ? 'University Profile'
        : matcherOpen
          ? 'Smart Matcher'
          : hubOpen
            ? 'Entrance Exams'
            : scholarshipsOpen ? 'Scholarships' : activeTab;

  if (restoring) return <ActivityIndicator accessibilityLabel="Restoring session" />;
  return (
    <CollegeSelection client={client} key={client.currentUser?.id || 'guest'}><View style={styles.root}>
      <StatusBar style="light" />

      {/* Top App Bar with Safe-Area Top Margin & Icons */}
      <View style={[styles.header, { paddingTop: topInset + 10 }]}>
        <View style={styles.headerLeft}>
          {hasOverlay ? (
            <TouchableOpacity
              style={styles.headerIconCircle}
              onPress={handleHeaderBack}
              accessibilityLabel="Go back"
            >
              <Ionicons name="arrow-back" size={20} color="#FFFFFF" />
            </TouchableOpacity>
          ) : (
            <View style={styles.brandBadge}>
              <Ionicons name="school" size={20} color={MOBILE_THEME.colors.primary} />
            </View>
          )}
          <View>
            <Text style={styles.headerTitle}>EduPool</Text>
            <Text style={styles.headerSub}>{headerSubtitle}</Text>
          </View>
        </View>

        <View style={styles.headerActions}>
          <TouchableOpacity
            style={[styles.headerIconCircle, hubOpen && styles.headerIconCircleActive]}
            accessibilityLabel="Entrance Exams"
            onPress={() => {
              const next = !hubOpen;
              clearOverlays();
              setHubOpen(next);
            }}
          >
            <Ionicons
              name={hubOpen ? 'notifications' : 'notifications-outline'}
              size={19}
              color="#FFFFFF"
            />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.filterBtn}
            accessibilityLabel="Open search filters"
            onPress={() => {
              clearOverlays();
              setActiveTab('Search');
              setFilterSheetOpen((v) => !v);
            }}
          >
            <Ionicons name="options-outline" size={16} color={MOBILE_THEME.colors.primary} />
            <Text style={styles.filterBtnText}>Filters</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Active Screen */}
      <View style={styles.main}>
        {selectedOfferingId ? (
          <OfferingDetailScreen
            key={selectedOfferingId}
            client={client}
            offeringId={selectedOfferingId}
            onBack={() => setSelectedOfferingId(null)}
            onSubmitted={() => {
              clearOverlays();
              setActiveTab('Applications');
            }}
            isSaved={savedIds.includes(selectedOfferingId)}
            onToggleFavorite={(id) => void handleToggleFavorite(id)}
            onOpenCollege={(colId) => {
              setSelectedOfferingId(null);
              setSelectedCollegeId(colId);
            }}
            onOpenUniversity={(uniId) => {
              setSelectedOfferingId(null);
              setSelectedCollegeId(null);
              setSelectedUniversityId(uniId);
            }}
          />
        ) : selectedCollegeId ? (
          <CollegeDetailScreen
            client={client}
            collegeIdOrSlug={selectedCollegeId}
            onBack={() => setSelectedCollegeId(null)}
            onOpenOffering={(id) => setSelectedOfferingId(id)}
            onOpenUniversity={(uniId) => {
              setSelectedCollegeId(null);
              setSelectedUniversityId(uniId);
            }}
          />
        ) : selectedUniversityId ? (
          <UniversityDetailScreen
            client={client}
            universityIdOrSlug={selectedUniversityId}
            onBack={() => setSelectedUniversityId(null)}
            onOpenCollege={(colId) => setSelectedCollegeId(colId)}
            onSearchProgram={(q) => {
              setSearchQuery(q);
              clearOverlays();
              setActiveTab('Search');
            }}
          />
        ) : scholarshipsOpen ? (
          <ScholarshipsScreen client={client} onOffer={setSelectedOfferingId} />
        ) : matcherOpen ? (
          <MatcherScreen
            client={client}
            onBack={() => setMatcherOpen(false)}
            onOpenOffering={(id) => setSelectedOfferingId(id)}
          />
        ) : hubOpen ? (
          <EntranceExamsScreen
            client={client}
            onBack={() => setHubOpen(false)}
          />
        ) : activeTab === 'Home' ? (
          <HomeScreen
            client={client}
            onOpenOffering={(id) => setSelectedOfferingId(id)}
            onOpenCollege={(colId) => setSelectedCollegeId(colId)}
            onOpenUniversity={(uniId) => setSelectedUniversityId(uniId)}
            onGoSearch={(initialQ) => {
              setSearchQuery(initialQ || '');
              clearOverlays();
              setActiveTab('Search');
            }}
            onScholarships={() => { clearOverlays(); setScholarshipsOpen(true); }}
            onOpenMatcher={() => {
              clearOverlays();
              setMatcherOpen(true);
            }}
            onOpenHub={() => {
              clearOverlays();
              setHubOpen(true);
            }}
          />
        ) : activeTab === 'Search' ? (
          <SearchScreen
            client={client}
            initialQuery={searchQuery}
            filterSheetOpen={filterSheetOpen}
            onCloseFilterSheet={() => setFilterSheetOpen(false)}
            onOpenOffering={(id) => setSelectedOfferingId(id)}
            onOpenCollege={(colId) => setSelectedCollegeId(colId)}
            onOpenUniversity={(uniId) => setSelectedUniversityId(uniId)}
            savedIds={savedIds}
            onToggleFavorite={(id) => void handleToggleFavorite(id)}
          />
        ) : activeTab === 'Saved' ? (
          <SavedScreen
            client={client}
            savedIds={savedIds}
            onToggleFavorite={(id) => void handleToggleFavorite(id)}
            onOpenOffering={(id) => setSelectedOfferingId(id)}
            onOpenCollege={(colId) => setSelectedCollegeId(colId)}
            onOpenUniversity={(uniId) => setSelectedUniversityId(uniId)}
          />
        ) : activeTab === 'Applications' ? (
          <ApplicationsScreen
            key={sessionVersion}
            client={client}
            onGoProfile={() => setActiveTab('Profile')}
            onOpenOffering={(id) => setSelectedOfferingId(id)}
            onGoSearch={() => {
              clearOverlays();
              setActiveTab('Search');
            }}
          />
        ) : (
          <ProfileScreen
            client={client}
            onSessionChanged={() => { setSavedIds([]); setSessionVersion(v => v + 1); }}
            onOpenCollege={(colId) => setSelectedCollegeId(colId)}
          />
        )}
      </View>

      {/* Bottom Tab Bar with Icons & Safe-Area Bottom Margin */}
      <View style={[styles.tabBar, { paddingBottom: bottomInset + 6 }]}>
        {TAB_ITEMS.map((item) => {
          const isActive = !hasOverlay && activeTab === item.key;
          return (
            <TouchableOpacity
              key={item.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              accessibilityLabel={item.label}
              style={styles.tabItem}
              onPress={() => {
                clearOverlays();
                setActiveTab(item.key);
              }}
            >
              <View style={[styles.tabIconPill, isActive && styles.tabIconPillActive]}>
                <Ionicons
                  name={isActive ? item.activeIcon : item.icon}
                  size={21}
                  color={isActive ? MOBILE_THEME.colors.primary : MOBILE_THEME.colors.textMuted}
                />
                {item.key === 'Saved' && savedIds.length > 0 && (
                  <View style={styles.tabBadge}>
                    <Text style={styles.tabBadgeText}>
                      {savedIds.length > 99 ? '99+' : savedIds.length}
                    </Text>
                  </View>
                )}
              </View>
              <Text
                numberOfLines={1}
                style={[styles.tabText, isActive && styles.tabTextActive]}
              >
                {item.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View></CollegeSelection>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: MOBILE_THEME.colors.canvas,
  },
  header: {
    backgroundColor: MOBILE_THEME.colors.primary,
    paddingHorizontal: 16,
    paddingBottom: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#1E40AF',
    shadowColor: '#0F172A',
    shadowOpacity: 0.12,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  brandBadge: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerIconCircleActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.32)',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerTitle: { color: '#FFFFFF', fontSize: 18, fontWeight: '800', letterSpacing: -0.2 },
  headerSub: { color: '#DBEAFE', fontSize: 12, marginTop: 1 },
  filterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: MOBILE_THEME.colors.accentBg,
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingVertical: 8,
  },
  filterBtnText: { color: MOBILE_THEME.colors.primary, fontWeight: '700', fontSize: 12 },
  main: {
    flex: 1,
    backgroundColor: MOBILE_THEME.colors.canvas,
  },
  tabBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    borderTopWidth: 1,
    borderTopColor: MOBILE_THEME.colors.accentBorder,
    backgroundColor: MOBILE_THEME.colors.surface,
    paddingTop: 8,
    paddingHorizontal: 8,
    shadowColor: '#0F172A',
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: -2 },
    elevation: 10,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  tabIconPill: {
    paddingHorizontal: 14,
    paddingVertical: 4,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabIconPillActive: {
    backgroundColor: MOBILE_THEME.colors.accentBg,
  },
  tabBadge: {
    position: 'absolute',
    top: -3,
    right: 4,
    minWidth: 16,
    height: 16,
    paddingHorizontal: 4,
    borderRadius: 999,
    backgroundColor: MOBILE_THEME.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabBadgeText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '800',
  },
  tabText: { fontSize: 13, fontWeight: '600', color: MOBILE_THEME.colors.textMuted },
  tabTextActive: { color: MOBILE_THEME.colors.primary, fontWeight: '800' },
});
