import { CompareChoice } from './CollegeDiscovery';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  NEPAL_PROVINCE_DISTRICTS,
  StructureType,
  getDistrictsForProvince,
} from '@collegenepal/shared';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { MobileApiClient } from '../services/mobile-client';
import { MOBILE_THEME, formatFee } from '../theme/theme';

interface SearchScreenProps {
  client: MobileApiClient;
  initialQuery?: string;
  initialMode?: SearchEntityMode;
  filterSheetOpen: boolean;
  onCloseFilterSheet: () => void;
  onOpenOffering: (offeringId: string) => void;
  onOpenCollege?: (collegeIdOrSlug: string) => void;
  onOpenUniversity?: (universityIdOrSlug: string) => void;
  savedIds: string[];
  onToggleFavorite: (id: string) => void;
  compareIds?: string[];
  onToggleCompare?: (id: string) => void;
}

type SearchEntityMode = 'courses' | 'colleges' | 'universities';

const DEFAULT_BANNER =
  'https://images.unsplash.com/photo-1562774053-701939374585?auto=format&fit=crop&w=1000&q=80';

export function SearchScreen({
  client,
  initialQuery,
  initialMode,
  filterSheetOpen,
  onCloseFilterSheet,
  onOpenOffering,
  onOpenCollege,
  onOpenUniversity,
  savedIds,
  onToggleFavorite,
  compareIds = [],
  onToggleCompare,
}: SearchScreenProps) {
  const insets = useSafeAreaInsets();
  const [searchMode, setSearchMode] = useState<SearchEntityMode>(initialMode || 'courses');
  const [q, setQ] = useState(initialQuery || '');
  const [level, setLevel] = useState('');
  const [structureType, setStructureType] = useState<StructureType | ''>('');
  const [hostelOnly, setHostelOnly] = useState(false);
  const [scholarshipOnly, setScholarshipOnly] = useState(false);
  const [maxFee, setMaxFee] = useState('');
  const [accreditation, setAccreditation] = useState('');
  const [provinceName, setProvinceName] = useState('');
  const [districtName, setDistrictName] = useState('');
  const [districtSearch, setDistrictSearch] = useState('');
  const [sortOption, setSortOption] = useState<'relevance' | 'feeAsc' | 'feeDesc' | 'name'>('relevance');
  const [universityId, setUniversityId] = useState('');
  const [universityQuery, setUniversityQuery] = useState('');
  const [universities, setUniversities] = useState<{ id: string; name: string }[]>([]);
  const [minFee, setMinFee] = useState('');
  const [filterError, setFilterError] = useState('');

  useEffect(() => {
    if (!filterSheetOpen || searchMode === 'universities') return;
    let active = true;
    const timer = setTimeout(() => {
      client
        .getUniversities(1, 12, universityQuery)
        .then((data) => {
          if (active) setUniversities(data.data || []);
        })
        .catch(() => {
          if (active) setFilterError('University choices could not be loaded.');
        });
    }, 200);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [client, filterSheetOpen, searchMode, universityQuery]);

  const provinceNames = useMemo(() => Object.keys(NEPAL_PROVINCE_DISTRICTS), []);
  const availableDistricts = useMemo(() => {
    const base = getDistrictsForProvince(provinceName || undefined);
    const needle = districtSearch.trim().toLowerCase();
    if (!needle) return base;
    return base.filter(
      (d) =>
        d.district.toLowerCase().includes(needle) ||
        d.province.toLowerCase().includes(needle),
    );
  }, [provinceName, districtSearch]);

  const [course,setCourse] = useState('');
  const [ownership,setOwnership] = useState<'Public'|'Private'|'Community'|undefined>();
  const latest = useRef(0);
  const [page, setPage] = useState(1);

  const [results, setResults] = useState<any[]>([]);
  const [suggestions, setSuggestions] = useState<any | null>(null);
  const [meta, setMeta] = useState<{ page: number; totalPages: number; total: number }>({
    page: 1,
    totalPages: 1,
    total: 0,
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runSearch = async (
    targetPage = page,
    overrideQ?: string,
    overrideMode?: SearchEntityMode,
    overrideMaxFee?: string,
  ) => {
    const generation = ++latest.current;
    setLoading(true);
    setError(null);
    const activeQ = overrideQ !== undefined ? overrideQ : q;
    const activeMode = overrideMode || searchMode;
    const activeMaxFee = overrideMaxFee !== undefined ? overrideMaxFee : maxFee;
    try {
      const sortBy =
        sortOption === 'feeAsc' || sortOption === 'feeDesc'
          ? 'fee'
          : sortOption === 'name'
            ? 'name'
            : undefined;
      const sortOrder = sortOption === 'feeDesc' ? 'desc' : 'asc';
      const res =
        activeMode === 'colleges'
          ? await client.getColleges(targetPage, 10, activeQ.trim() || undefined, {
              province: provinceName || undefined,
              district: districtName || undefined,
              universityId: universityId || undefined,
              minFee: minFee ? Number(minFee) : undefined,
              course: course || undefined,
              institutionType: ownership,
              level: level || undefined,
              maxBudget: activeMaxFee ? Number(activeMaxFee) : undefined,
              accreditation: accreditation || undefined,
              hostelAvailable: hostelOnly || undefined,
              scholarshipAvailable: scholarshipOnly || undefined,
              ...(sortBy ? { sortBy, sortOrder } : {}),
            })
          : activeMode === 'universities'
            ? await client.getUniversities(targetPage, 10, activeQ.trim() || undefined)
            : await client.searchOfferings({
                q: activeQ.trim() || undefined,
                level: level || undefined,
                universityId: universityId || undefined,
                province: provinceName || undefined,
                district: districtName || undefined,
                structureType: structureType || undefined,
                hostelAvailable: hostelOnly ? true : undefined,
                scholarshipAvailable: scholarshipOnly ? true : undefined,
                minFee: minFee ? Number(minFee) : undefined,
                maxFee: activeMaxFee ? Number(activeMaxFee) : undefined,
                accreditation: accreditation || undefined,
                ...(sortBy ? { sortBy, sortOrder } : {}),
                page: targetPage,
                limit: 6,
              });
      if (generation !== latest.current) return;
      setResults(Array.isArray(res?.data) ? res.data : []);
      if (res?.meta) setMeta(res.meta);
    } catch (err: any) {
      if (generation === latest.current) setError(err?.message || 'Failed to search catalog.');
    } finally {
      if (generation === latest.current) setLoading(false);
    }
  };

  useEffect(() => {
    if (initialMode && initialMode !== searchMode) {
      setResults([]);
      setPage(1);
      setSearchMode(initialMode);
    }
  }, [initialMode]);

  useEffect(() => {
    if (initialQuery !== undefined) {
      setQ(initialQuery);
      setSearchMode(initialMode || 'courses');
      setPage(1);
      void runSearch(1, initialQuery, initialMode || 'courses');
    }
  }, [initialQuery]);

  useEffect(() => {
    void runSearch(page, undefined, searchMode);
  }, [page, searchMode]);

  useEffect(() => {
    const trimmed = q.trim();
    if (trimmed.length < 2) {
      setSuggestions(null);
      return;
    }
    const timer = setTimeout(() => {
      client
        .getSuggestions(trimmed)
        .then((res) => setSuggestions(res))
        .catch(() => undefined);
    }, 220);
    return () => clearTimeout(timer);
  }, [q, client]);

  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.searchRow}>
          <View style={styles.searchInputWrap}>
            <Ionicons name="search-outline" size={16} color={MOBILE_THEME.colors.textMuted} />
            <TextInput
              value={q}
              onChangeText={setQ}
              placeholder={
                searchMode === 'colleges'
                  ? 'Search 1,560+ colleges by name or city...'
                  : searchMode === 'universities'
                    ? 'Search Nepal universities...'
                    : 'Search BIT, BBA, CSIT, St. Xavier...'
              }
              placeholderTextColor={MOBILE_THEME.colors.textMuted}
              style={styles.searchInput}
              returnKeyType="search"
              onSubmitEditing={() => {
                setPage(1);
                void runSearch(1);
              }}
            />
          </View>
          <TouchableOpacity
            style={styles.searchBtn}
            onPress={() => {
              setPage(1);
              void runSearch(1);
            }}
          >
            <Text style={styles.searchBtnText}>Search</Text>
          </TouchableOpacity>
        </View>

        {/* Entity Switcher: Courses / Colleges / Universities */}
        <View style={styles.modeRow}>
          {(
            [
              ['courses', 'Courses', 'book-outline'],
              ['colleges', 'Colleges', 'business-outline'],
              ['universities', 'Universities', 'school-outline'],
            ] as [SearchEntityMode, string, keyof typeof Ionicons.glyphMap][]
          ).map(([modeKey, label, iconName]) => {
            const active = searchMode === modeKey;
            return (
              <TouchableOpacity
                key={modeKey}
                style={[styles.modeBtn, active && styles.modeBtnActive]}
                onPress={() => {
                  if (modeKey === searchMode) return;
                  setResults([]);
                  setPage(1);
                  setSearchMode(modeKey);
                }}
              >
                <Ionicons
                  name={iconName}
                  size={14}
                  color={active ? '#FFFFFF' : MOBILE_THEME.colors.textMuted}
                />
                <Text style={[styles.modeText, active && styles.modeTextActive]}>{label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {searchMode !== 'universities' && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.budgetStrip}>
            {(
              [
                ['', 'Any Budget'],
                ['350000', '≤ 3.5L'],
                ['600000', '≤ 6L'],
                ['900000', '≤ 9L'],
                ['1200000', '≤ 12L'],
              ] as [string, string][]
            ).map(([val, label]) => {
              const active = maxFee === val;
              return (
                <TouchableOpacity
                  key={label}
                  style={[styles.budgetChip, active && styles.budgetChipActive]}
                  onPress={() => {
                    setMaxFee(val);
                    setPage(1);
                    void runSearch(1, undefined, undefined, val);
                  }}
                >
                  <Text style={[styles.budgetChipText, active && styles.budgetChipTextActive]}>
                    {label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )}

        {suggestions &&
          (suggestions.programs?.length > 0 ||
            suggestions.colleges?.length > 0 ||
            suggestions.universities?.length > 0) && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.suggestStrip}>
              {(suggestions.programs || []).slice(0, 3).map((p: any) => (
                <TouchableOpacity
                  key={`sp-${p.id}`}
                  style={styles.suggestChip}
                  onPress={() => {
                    setQ(p.code || p.name);
                    setSearchMode('courses');
                    setPage(1);
                    setSuggestions(null);
                    void runSearch(1, p.code || p.name, 'courses');
                  }}
                >
                  <Ionicons name="book-outline" size={12} color={MOBILE_THEME.colors.primary} />
                  <Text style={styles.suggestChipText} numberOfLines={1}>
                    {p.code || p.name}
                  </Text>
                </TouchableOpacity>
              ))}
              {(suggestions.colleges || []).slice(0, 2).map((c: any) => (
                <TouchableOpacity
                  key={`sc-${c.id}`}
                  style={styles.suggestChip}
                  onPress={() => onOpenCollege?.(c.slug || c.id)}
                >
                  <Ionicons name="business-outline" size={12} color={MOBILE_THEME.colors.primary} />
                  <Text style={styles.suggestChipText} numberOfLines={1}>
                    {c.name}
                  </Text>
                </TouchableOpacity>
              ))}
              {(suggestions.universities || []).slice(0, 2).map((u: any) => (
                <TouchableOpacity
                  key={`su-${u.id}`}
                  style={styles.suggestChip}
                  onPress={() => onOpenUniversity?.(u.slug || u.id)}
                >
                  <Ionicons name="school-outline" size={12} color={MOBILE_THEME.colors.primary} />
                  <Text style={styles.suggestChipText} numberOfLines={1}>
                    {u.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          )}

        {error && <Text style={styles.errorText}>{error}</Text>}

        {loading ? (
          <ActivityIndicator color={MOBILE_THEME.colors.primary} style={{ marginVertical: 16 }} />
        ) : (
          <Text style={styles.metaText}>
            Showing {results.length} of {meta.total} {searchMode} (Page {meta.page} / {meta.totalPages})
          </Text>
        )}

        {searchMode === 'courses' &&
          results.map((item) => {
            const isSaved = savedIds.includes(item.id);
            return (
              <View key={item.id} style={styles.card}>
                <Image
                  source={{ uri: item.college?.bannerUrl || DEFAULT_BANNER }}
                  style={styles.cardBanner}
                  resizeMode="cover"
                />
                <View style={styles.cardBody}>
                  <Text style={styles.levelText}>
                    {item.program?.levelName} • {item.program?.structureType}
                  </Text>
                  <Text style={styles.cardTitle}>{item.program?.name}</Text>
                  <Text style={styles.cardMeta}>
                    {item.college?.name} • {item.university?.name}
                    {item.college?.districtName || item.college?.cityName || item.college?.address
                      ? ` • ${item.college?.districtName || item.college?.cityName || item.college?.address}`
                      : ''}
                  </Text>
                  <Text style={styles.feeText}>
                    {formatFee(item.feeStructure?.totalEstimatedFee)}
                  </Text>
                  <View style={styles.actionsRow}>
                    <TouchableOpacity
                      style={styles.primaryBtn}
                      onPress={() => onOpenOffering(item.id)}
                    >
                      <Text style={styles.primaryBtnText}>Syllabus &amp; Apply</Text>
                    </TouchableOpacity>
                    {onToggleCompare && (
                      <TouchableOpacity
                        style={[
                          styles.saveBtn,
                          compareIds.includes(item.id) && styles.saveBtnActive,
                        ]}
                        onPress={() => onToggleCompare(item.id)}
                      >
                        <Text style={styles.saveBtnText}>
                          {compareIds.includes(item.id) ? 'Comparing ✓' : 'Compare'}
                        </Text>
                      </TouchableOpacity>
                    )}
                    <TouchableOpacity
                      style={[styles.saveBtn, isSaved && styles.saveBtnActive]}
                      onPress={() => onToggleFavorite(item.id)}
                    >
                      <Text style={styles.saveBtnText}>{isSaved ? 'Saved' : 'Save'}</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            );
          })}

        {searchMode === 'colleges' &&
          results.map((col) => (
            <View key={col.id}><TouchableOpacity
              style={styles.card}
              onPress={() => onOpenCollege?.(col.slug || col.id)}
            >
              <Image
                source={{ uri: col.bannerUrl || DEFAULT_BANNER }}
                style={styles.cardBanner}
                resizeMode="cover"
              />
              <View style={styles.cardBody}>
                <Text style={styles.levelText}>
                  {col.universityName || 'Affiliated College'}
                </Text>
                <Text style={styles.cardTitle}>{col.name}</Text>
                <Text style={styles.cardMeta}>
                  {col.address || col.cityName || 'Nepal'} • {col.offeringCount ?? 0} Programs
                </Text>
                <View style={styles.entityFooter}>
                  <Text style={styles.entityExplore}>View College Profile</Text>
                  <Ionicons name="chevron-forward" size={16} color={MOBILE_THEME.colors.primary} />
                </View>
              </View>
            </TouchableOpacity><CompareChoice slug={col.slug} name={col.name} /></View>
          ))}

        {searchMode === 'universities' &&
          results.map((u) => (
            <TouchableOpacity
              key={u.id}
              style={styles.card}
              onPress={() => onOpenUniversity?.(u.slug || u.id)}
            >
              <Image
                source={{ uri: u.bannerUrl || DEFAULT_BANNER }}
                style={styles.cardBanner}
                resizeMode="cover"
              />
              <View style={styles.cardBody}>
                <Text style={styles.levelText}>
                  {u.programCount ?? 0} Courses • {u.collegeCount ?? 0} Colleges
                </Text>
                <Text style={styles.cardTitle}>{u.name}</Text>
                <Text style={styles.cardMeta}>
                  {u.address || u.cityName || 'Nepal'}
                </Text>
                <View style={styles.entityFooter}>
                  <Text style={styles.entityExplore}>Explore University Catalog</Text>
                  <Ionicons name="chevron-forward" size={16} color={MOBILE_THEME.colors.primary} />
                </View>
              </View>
            </TouchableOpacity>
          ))}

        <View style={styles.pagerRow}>
          <TouchableOpacity
            disabled={page <= 1}
            onPress={() => setPage((p) => Math.max(1, p - 1))}
            style={[styles.pageBtn, page <= 1 && styles.disabledBtn]}
          >
            <Text style={styles.pageBtnText}>Previous</Text>
          </TouchableOpacity>
          <Text style={styles.metaText}>
            Page {meta.page} of {meta.totalPages}
          </Text>
          <TouchableOpacity
            disabled={page >= meta.totalPages}
            onPress={() => setPage((p) => p + 1)}
            style={[styles.pageBtn, page >= meta.totalPages && styles.disabledBtn]}
          >
            <Text style={styles.pageBtnText}>Next</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Native Filter Bottom Sheet Modal */}
      <Modal
        visible={filterSheetOpen}
        animationType="slide"
        transparent
        onRequestClose={onCloseFilterSheet}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalSheet, { paddingBottom: Math.max(insets.bottom, 16) + 16 }]}>
            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.modalScrollContent}
            >
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>{searchMode === 'colleges' ? 'Filter colleges' : searchMode === 'universities' ? 'University search' : 'Filter courses'}</Text>
                <View style={{ flexDirection: 'row', gap: 14 }}>
                  <TouchableOpacity
                    onPress={() => {
                      setLevel('');
                      setStructureType('');
                      setHostelOnly(false);
                      setScholarshipOnly(false);
                      setMaxFee('');
                      setMinFee('');
                      setAccreditation('');
                      setProvinceName('');
                      setDistrictName('');
                      setDistrictSearch('');
                      setUniversityId('');
                      setUniversityQuery('');
                      setCourse('');
                      setOwnership(undefined);
                      setSortOption('relevance');
                    }}
                  >
                    <Text style={styles.closeText}>Reset All</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={onCloseFilterSheet}>
                    <Text style={styles.closeText}>Close</Text>
                  </TouchableOpacity>
                </View>
              </View>

              {searchMode === 'universities' ? <TextInput style={styles.modalInput} placeholder="University name" value={q} onChangeText={setQ} /> : <>
              {filterError ? <Text style={styles.errorText}>{filterError}</Text> : null}

              <Text style={styles.fieldLabel}>Sort By</Text>
              <View style={styles.chipRow}>
                {(
                  [
                    ['relevance', 'Relevance'],
                    ['feeAsc', 'Fee: Low -> High'],
                    ['feeDesc', 'Fee: High -> Low'],
                    ['name', 'Name A-Z'],
                  ] as const
                ).map(([opt, label]) => (
                  <TouchableOpacity
                    key={opt}
                    onPress={() => setSortOption(opt)}
                    style={[styles.chip, sortOption === opt && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, sortOption === opt && styles.chipTextActive]}>
                      {label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <FilterChoices
                label="Province"
                items={provinceNames.map((name) => ({ id: name, name: name.replace(' Province', '') }))}
                selected={provinceName}
                onSelect={(val) => {
                  setProvinceName(val);
                  if (val && districtName) {
                    const validInProv = getDistrictsForProvince(val).some(
                      (d) => d.district.toLowerCase() === districtName.toLowerCase(),
                    );
                    if (!validInProv) setDistrictName('');
                  }
                }}
              />

              <Text style={styles.fieldLabel}>
                District ({provinceName ? provinceName.replace(' Province', '') : 'All 77 Districts'})
              </Text>
              <TextInput
                style={styles.modalInput}
                placeholder="Search district..."
                value={districtSearch}
                onChangeText={setDistrictSearch}
              />
              <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                <TouchableOpacity
                  onPress={() => setDistrictName('')}
                  style={[styles.chip, { marginRight: 6 }, !districtName && styles.chipActive]}
                >
                  <Text style={[styles.chipText, !districtName && styles.chipTextActive]}>
                    All Districts
                  </Text>
                </TouchableOpacity>
                {availableDistricts.slice(0, 35).map((d) => (
                  <TouchableOpacity
                    key={d.district}
                    onPress={() => setDistrictName(d.district)}
                    style={[
                      styles.chip,
                      { marginRight: 6 },
                      districtName === d.district && styles.chipActive,
                    ]}
                  >
                    <Text style={[styles.chipText, districtName === d.district && styles.chipTextActive]}>
                      {d.district}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              <TextInput
                style={styles.modalInput}
                placeholder="Filter by university..."
                value={universityQuery}
                onChangeText={setUniversityQuery}
              />
              <FilterChoices
                label="University Affiliation"
                items={universities}
                selected={universityId}
                onSelect={setUniversityId}
              />

              {searchMode === 'colleges' && <View style={{gap:8}}>
                <TextInput style={styles.modalInput} placeholder="Course or program" value={course} onChangeText={setCourse} />
                <Text style={styles.fieldLabel}>Institution type</Text><View style={styles.chipRow}>
                  {([undefined,'Public','Private','Community'] as const).map(type =>
                    <TouchableOpacity key={type || 'all'} style={[styles.chip,type === ownership && styles.chipActive]} onPress={() => setOwnership(type)}>
                      <Text style={[styles.chipText,type === ownership && styles.chipTextActive]}>{type || 'All'}</Text></TouchableOpacity>)}
                </View></View>}
              <Text style={styles.fieldLabel}>Program Level</Text>
              <View style={styles.chipRow}>
                {['', 'Diploma', 'Bachelor', 'Master'].map((lvl) => (
                  <TouchableOpacity
                    key={lvl || 'All'}
                    onPress={() => setLevel(lvl)}
                    style={[styles.chip, level === lvl && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, level === lvl && styles.chipTextActive]}>
                      {lvl || 'All'}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {searchMode === 'courses' && <><Text style={styles.fieldLabel}>Syllabus Structure</Text>
              <View style={styles.chipRow}>
                {(
                  [
                    ['', 'Both'],
                    [StructureType.SEMESTER, 'Semester'],
                    [StructureType.YEARLY, 'Yearly'],
                  ] as [StructureType | '', string][]
                ).map(([val, label]) => (
                  <TouchableOpacity
                    key={label}
                    onPress={() => setStructureType(val)}
                    style={[styles.chip, structureType === val && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, structureType === val && styles.chipTextActive]}>
                      {label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              </>}
              <Text style={styles.fieldLabel}>Council Accreditation</Text>
              <View style={styles.chipRow}>
                {[
                  ['', 'All'],
                  ['UGC Nepal', 'UGC Nepal'],
                  ['NEC', 'NEC'],
                  ['NMC', 'NMC'],
                  ['CTEVT', 'CTEVT'],
                ].map(([val, label]) => (
                  <TouchableOpacity
                    key={label}
                    onPress={() => setAccreditation(val)}
                    style={[styles.chip, accreditation === val && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, accreditation === val && styles.chipTextActive]}>
                      {label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.fieldLabel}>Max Budget (NPR)</Text>
              <TextInput
                value={maxFee}
                onChangeText={setMaxFee}
                keyboardType="numeric"
                placeholder="e.g. 700000"
                style={styles.modalInput}
              />

              <View style={styles.switchRow}>
                <Text style={styles.switchLabel}>Hostel Available</Text>
                <Switch value={hostelOnly} onValueChange={setHostelOnly} />
              </View>
              <View style={styles.switchRow}>
                <Text style={styles.switchLabel}>Scholarship Available</Text>
                <Switch value={scholarshipOnly} onValueChange={setScholarshipOnly} />
              </View>

              </>}
              <TouchableOpacity
                style={styles.applySheetBtn}
                onPress={() => {
                  setPage(1);
                  void runSearch(1);
                  onCloseFilterSheet();
                }}
              >
                <Text style={styles.applySheetBtnText}>Apply Filters</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function FilterChoices({label,items,selected,onSelect}: {
  label:string;items:{id:string;name:string}[];selected:string;onSelect:(id:string)=>void;
}) {
  return <View><Text style={styles.fieldLabel}>{label}</Text><ScrollView horizontal keyboardShouldPersistTaps="handled">
    {[{id:'',name:'All'},...items].map(item => <TouchableOpacity key={item.id} accessibilityRole="button"
      accessibilityState={{selected:selected === item.id}} style={[styles.chip, selected === item.id && styles.chipActive]}
      onPress={() => onSelect(item.id)}><Text style={[styles.chipText,selected === item.id && styles.chipTextActive]}>{item.name}</Text></TouchableOpacity>)}
  </ScrollView></View>;
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: 16, paddingBottom: 32, gap: 12 },
  searchRow: { flexDirection: 'row', gap: 8 },
  searchInputWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.accentBorder,
    borderRadius: 12,
    paddingHorizontal: 12,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 10,
    fontSize: 13,
    color: MOBILE_THEME.colors.text,
  },
  searchBtn: {
    backgroundColor: MOBILE_THEME.colors.primary,
    borderRadius: 12,
    paddingHorizontal: 16,
    justifyContent: 'center',
  },
  searchBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  modeRow: { flexDirection: 'row', gap: 8 },
  modeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 9,
    borderRadius: 11,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.accentBorder,
  },
  modeBtnActive: {
    backgroundColor: MOBILE_THEME.colors.primary,
    borderColor: MOBILE_THEME.colors.primary,
  },
  modeText: { fontSize: 12, fontWeight: '700', color: MOBILE_THEME.colors.textMuted },
  modeTextActive: { color: '#FFFFFF' },
  budgetStrip: { flexGrow: 0 },
  budgetChip: {
    marginRight: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.accentBorder,
  },
  budgetChipActive: {
    backgroundColor: MOBILE_THEME.colors.primary,
    borderColor: MOBILE_THEME.colors.primary,
  },
  budgetChipText: { fontSize: 12, fontWeight: '700', color: MOBILE_THEME.colors.primary },
  budgetChipTextActive: { color: '#FFFFFF' },
  entityFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  entityExplore: { fontSize: 12, fontWeight: '700', color: MOBILE_THEME.colors.primary },
  suggestStrip: { flexGrow: 0 },
  suggestChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginRight: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    maxWidth: 190,
  },
  suggestChipText: { fontSize: 11, fontWeight: '700', color: MOBILE_THEME.colors.primary },
  metaText: { fontSize: 12, color: MOBILE_THEME.colors.textMuted },
  errorText: { color: MOBILE_THEME.colors.danger, fontSize: 12 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.accentBorder,
  },
  cardBanner: { width: '100%', height: 126 },
  cardBody: { padding: 12, gap: 4 },
  levelText: { fontSize: 11, fontWeight: '700', color: MOBILE_THEME.colors.primary },
  cardTitle: { fontSize: 15, fontWeight: '700', color: MOBILE_THEME.colors.text },
  cardMeta: { fontSize: 12, color: MOBILE_THEME.colors.textMuted },
  feeText: { fontSize: 13, fontWeight: '700', color: MOBILE_THEME.colors.text, marginTop: 2 },
  actionsRow: { flexDirection: 'row', gap: 8, marginTop: 8 },
  primaryBtn: {
    backgroundColor: MOBILE_THEME.colors.primary,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  primaryBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 12 },
  saveBtn: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.accentBorder,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  saveBtnActive: { backgroundColor: MOBILE_THEME.colors.accentBg },
  saveBtnText: { color: MOBILE_THEME.colors.primary, fontWeight: '700', fontSize: 12 },
  pagerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6,
  },
  pageBtn: {
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.accentBorder,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: '#FFFFFF',
  },
  disabledBtn: { opacity: 0.4 },
  pageBtnText: { fontSize: 12, fontWeight: '700', color: MOBILE_THEME.colors.text },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    maxHeight: '85%',
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  modalScrollContent: {
    gap: 10,
  },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  modalTitle: { fontSize: 16, fontWeight: '800', color: MOBILE_THEME.colors.text },
  closeText: { fontSize: 13, fontWeight: '700', color: MOBILE_THEME.colors.primary },
  fieldLabel: { fontSize: 12, fontWeight: '700', color: MOBILE_THEME.colors.text, marginTop: 4 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.accentBorder,
  },
  chipActive: {
    backgroundColor: MOBILE_THEME.colors.primary,
    borderColor: MOBILE_THEME.colors.primary,
  },
  chipText: { fontSize: 12, fontWeight: '600', color: MOBILE_THEME.colors.text },
  chipTextActive: { color: '#FFFFFF' },
  modalInput: {
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.accentBorder,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13,
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  switchLabel: { fontSize: 13, fontWeight: '600', color: MOBILE_THEME.colors.text },
  applySheetBtn: {
    marginTop: 6,
    backgroundColor: MOBILE_THEME.colors.primary,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  applySheetBtnText: { color: '#FFFFFF', fontWeight: '800', fontSize: 14 },
});
