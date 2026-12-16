import React, { useEffect, useState } from 'react';
import {
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { MobileApiClient } from '../services/mobile-client';
import { MOBILE_THEME, formatFee } from '../theme/theme';

interface HomeScreenProps {
  client: MobileApiClient;
  onOpenOffering: (offeringId: string) => void;
  onOpenCollege?: (collegeIdOrSlug: string) => void;
  onOpenUniversity?: (universityIdOrSlug: string) => void;
  onGoSearch: (initialQuery?: string) => void;
  onScholarships: () => void;
  onOpenHub?: () => void;
  onOpenMap?: () => void;
  onOpenPortal?: () => void;
}

const DEFAULT_HERO =
  'https://images.unsplash.com/photo-1562774053-701939374585?auto=format&fit=crop&w=1200&q=85';

export function HomeScreen({
  client,
  onOpenOffering,
  onOpenCollege,
  onOpenUniversity,
  onGoSearch,
  onScholarships,
  onOpenHub,
  onOpenMap,
  onOpenPortal,
}: HomeScreenProps) {
  const [homeData, setHomeData] = useState<any>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadHome = async () => {
    setRefreshing(true);
    setError(null);
    try {
      setHomeData(await client.getHome());
    } catch (err: any) {
      setError(err?.message || 'Unable to reach CollegeNepal API.');
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    void loadHome();
  }, [client]);

  const colleges = Array.isArray(homeData?.featuredColleges) ? homeData.featuredColleges : [];
  const universities = Array.isArray(homeData?.featuredUniversities)
    ? homeData.featuredUniversities
    : [];
  const offerings = Array.isArray(homeData?.popularOfferings) ? homeData.popularOfferings : [];

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => void loadHome()}
          tintColor={MOBILE_THEME.colors.primary}
        />
      }
    >
      {/* Cover-Photo Hero Banner */}
      <View style={styles.heroCard}>
        <Image source={{ uri: DEFAULT_HERO }} style={styles.heroImage} resizeMode="cover" />
        <View style={styles.heroOverlay} />
        <View style={styles.heroBody}>
          <Text style={styles.heroTitle}>Find your college in Nepal</Text>
          <TouchableOpacity style={styles.heroBtn} onPress={() => onGoSearch()}>
            <Ionicons name="search-outline" size={14} color={MOBILE_THEME.colors.primary} />
            <Text style={styles.heroBtnText}>Search courses and colleges</Text>
          </TouchableOpacity>
        </View>
      </View>

      {error && (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}

      {/* Featured Colleges Horizontal Photo Strip */}
      <Text style={styles.sectionTitle}>Featured Colleges ({colleges.length})</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.horizList}>
        {colleges.map((col: any) => (
          <TouchableOpacity
            key={col.id}
            style={styles.collegeCard}
            onPress={() => onOpenCollege?.(col.slug || col.id)}
          >
            <Image
              source={{ uri: col.bannerUrl || DEFAULT_HERO }}
              style={styles.collegeImage}
              resizeMode="cover"
            />
            <View style={styles.collegeBody}>
              <Text style={styles.cardTitle} numberOfLines={2}>
                {col.name}
              </Text>
              <Text style={styles.cardMeta} numberOfLines={2}>
                {col.universityName} • {col.cityName || 'Nepal'}
              </Text>
            </View>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Featured Universities */}
      <Text style={styles.sectionTitle}>Universities ({universities.length})</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.horizList}>
        {universities.map((u: any) => (
          <TouchableOpacity
            key={u.id}
            style={styles.uniCard}
            onPress={() => onOpenUniversity?.(u.slug || u.id)}
          >
            <Image
              source={{ uri: u.bannerUrl || DEFAULT_HERO }}
              style={styles.uniImage}
              resizeMode="cover"
            />
            <View style={styles.collegeBody}>
              <Text style={styles.cardTitle} numberOfLines={2}>
                {u.name}
              </Text>
              <Text style={styles.cardMeta} numberOfLines={2}>
                {u.programCount ?? 0} Courses • {u.collegeCount ?? 0} Colleges
              </Text>
            </View>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Quick Action Hub Grid */}
      <View style={styles.quickGrid}>
        {onOpenMap && (
          <TouchableOpacity style={styles.quickTile} onPress={onOpenMap}>
            <Ionicons name="map-outline" size={20} color={MOBILE_THEME.colors.primary} />
            <Text style={styles.quickTitle}>Campus Map</Text>
            <Text style={styles.quickSub}>77 districts &amp; GPS pins</Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity style={styles.quickTile} onPress={onScholarships}>
          <Ionicons name="ribbon-outline" size={20} color={MOBILE_THEME.colors.primary} />
          <Text style={styles.quickTitle}>Scholarships</Text>
          <Text style={styles.quickSub}>Merit &amp; +2 waivers</Text>
        </TouchableOpacity>
        {onOpenHub && (
          <TouchableOpacity style={styles.quickTile} onPress={onOpenHub}>
            <Ionicons name="calendar-outline" size={20} color={MOBILE_THEME.colors.primary} />
            <Text style={styles.quickTitle}>Entrance Exams</Text>
            <Text style={styles.quickSub}>Dates &amp; deadlines</Text>
          </TouchableOpacity>
        )}
        {onOpenPortal &&
        client.currentUser &&
        ['ADMIN', 'UNIVERSITY', 'COLLEGE'].includes(client.currentUser.role) ? (
          <TouchableOpacity style={[styles.quickTile, styles.portalTile]} onPress={onOpenPortal}>
            <Ionicons name="briefcase-outline" size={20} color="#FFFFFF" />
            <Text style={[styles.quickTitle, { color: '#FFFFFF' }]}>
              {client.currentUser.role === 'ADMIN'
                ? 'Admin Portal'
                : client.currentUser.role === 'UNIVERSITY'
                  ? 'University Portal'
                  : 'College Portal'}
            </Text>
            <Text style={[styles.quickSub, { color: '#DBEAFE' }]}>Manage &amp; export</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity style={styles.quickTile} onPress={() => onGoSearch('')}>
            <Ionicons name="compass-outline" size={20} color={MOBILE_THEME.colors.primary} />
            <Text style={styles.quickTitle}>Explore Courses</Text>
            <Text style={styles.quickSub}>Filter fees &amp; hostels</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Popular Offerings */}
      <Text style={styles.sectionTitle}>Popular Courses ({offerings.length})</Text>
      {offerings.map((off: any) => (
        <TouchableOpacity
          key={off.id}
          style={styles.offeringCard}
          onPress={() => onOpenOffering(off.id)}
        >
          <Image
            source={{ uri: off.college?.bannerUrl || DEFAULT_HERO }}
            style={styles.offeringImage}
            resizeMode="cover"
          />
          <View style={styles.offeringBody}>
            <Text style={styles.levelText}>
              {off.program?.levelName} • {off.program?.durationYears} Yrs
            </Text>
            <Text style={styles.cardTitle}>{off.program?.name}</Text>
            <Text style={styles.cardMeta}>
              {off.college?.name} • {off.university?.name}
            </Text>
            <View style={styles.offeringFooter}>
              <Text style={styles.feeText}>
                {formatFee(off.feeStructure?.totalEstimatedFee)}
              </Text>
              <Text style={styles.exploreText}>Explore →</Text>
            </View>
          </View>
        </TouchableOpacity>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: MOBILE_THEME.colors.canvas },
  content: { padding: 16, paddingBottom: 32, gap: 14 },
  heroCard: {
    minHeight: 196,
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: '#0F172A',
    justifyContent: 'flex-end',
  },
  heroImage: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, opacity: 0.45 },
  heroOverlay: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(15, 23, 42, 0.45)' },
  heroBody: { padding: 20, gap: 12 },
  heroTitle: { color: '#FFFFFF', fontSize: 28, fontWeight: '800' },
  heroBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    marginTop: 4,
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  bannerLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  bannerIconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroBtnText: { color: MOBILE_THEME.colors.primary, fontWeight: '700', fontSize: 15 },
  errorBox: {
    backgroundColor: '#FEF2F2',
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  errorText: { color: '#991B1B', fontSize: 15 },
  sectionTitle: {
    fontSize: 21,
    fontWeight: '700',
    color: MOBILE_THEME.colors.text,
    marginTop: 6,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  horizList: { flexGrow: 0 },
  collegeCard: {
    width: 230,
    marginRight: 12,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.accentBorder,
  },
  collegeImage: { width: '100%', height: 120 },
  uniCard: {
    width: 210,
    marginRight: 12,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.accentBorder,
  },
  uniImage: { width: '100%', height: 104 },
  collegeBody: { padding: 10, gap: 2 },
  cardTitle: { fontSize: 17, fontWeight: '700', color: MOBILE_THEME.colors.text },
  cardMeta: { fontSize: 15, color: MOBILE_THEME.colors.textMuted },
  offeringCard: {
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.accentBorder,
  },
  offeringImage: { width: '100%', height: 140 },
  offeringBody: { padding: 14, gap: 4 },
  levelText: { fontSize: 14, fontWeight: '700', color: MOBILE_THEME.colors.primary },
  offeringFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  feeText: { fontSize: 16, fontWeight: '800', color: MOBILE_THEME.colors.text },
  exploreText: { fontSize: 15, fontWeight: '700', color: MOBILE_THEME.colors.primary },
  matcherBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 14,
    backgroundColor: MOBILE_THEME.colors.accentBg,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.accentBorder,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  matcherBannerTitle: { fontSize: 16, fontWeight: '800', color: MOBILE_THEME.colors.text },
  matcherBannerSub: { fontSize: 14, color: MOBILE_THEME.colors.textMuted, marginTop: 2 },
  matcherBannerAction: { fontSize: 15, fontWeight: '800', color: MOBILE_THEME.colors.primary },
  quickGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  quickTile: {
    width: '48.2%',
    borderRadius: 14,
    backgroundColor: MOBILE_THEME.colors.accentBg,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.accentBorder,
    padding: 13,
    gap: 4,
  },
  portalTile: {
    backgroundColor: MOBILE_THEME.colors.primary,
    borderColor: MOBILE_THEME.colors.primary,
  },
  quickTitle: { fontSize: 14, fontWeight: '800', color: MOBILE_THEME.colors.text, marginTop: 2 },
  quickSub: { fontSize: 12, color: MOBILE_THEME.colors.textMuted },
});
