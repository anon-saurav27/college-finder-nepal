import React, { createContext, useContext, useEffect, useState } from 'react';
import { Alert, Linking, Modal, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CollegeActivity, ComparedCollege, MobileApiClient, Scholarship } from '../services/mobile-client';
import { MOBILE_THEME } from '../theme/theme';

type Choice = { slug: string; name: string };
const Selection = createContext<{ colleges: Choice[]; toggle: (choice: Choice) => void; open: () => void } | null>(null);

export function CollegeSelection({
  client,
  children,
  colleges: controlledColleges,
  onToggle,
  onOpenCompare,
}: {
  client: MobileApiClient;
  children: React.ReactNode;
  colleges?: Choice[];
  onToggle?: (choice: Choice) => void;
  onOpenCompare?: () => void;
}) {
  const [internalColleges, setInternalColleges] = useState<Choice[]>([]);
  const [open, setOpen] = useState(false);
  const [comparison, setComparison] = useState<ComparedCollege[]>([]);
  const [error, setError] = useState('');
  const colleges = controlledColleges ?? internalColleges;

  useEffect(() => {
    if (!open || onOpenCompare) return;
    let active = true;
    setComparison([]);
    setError('');
    client.compareColleges(colleges.map(c => c.slug)).then(rows => {
      if (active) setComparison(rows);
    }).catch(err => { if (active) setError(err.message); });
    return () => { active = false; };
  }, [open, onOpenCompare, colleges, client]);

  function toggle(choice: Choice) {
    if (onToggle) {
      onToggle(choice);
      return;
    }
    if (internalColleges.some(c => c.slug === choice.slug)) {
      setInternalColleges(internalColleges.filter(c => c.slug !== choice.slug));
    } else if (internalColleges.length < 4) {
      setInternalColleges([...internalColleges, choice]);
    } else {
      Alert.alert('Choose up to four colleges', 'Remove a selected college to add another.');
    }
  }

  const handleOpen = () => {
    if (onOpenCompare) {
      onOpenCompare();
    } else {
      setOpen(true);
    }
  };

  return <Selection.Provider value={{ colleges, toggle, open: handleOpen }}>
    {children}
    <Modal visible={open} onRequestClose={() => setOpen(false)} animationType="slide">
      <SafeAreaView style={{flex:1, backgroundColor: MOBILE_THEME.colors.canvas}}>
        <TouchableOpacity style={s.closeBarBtn} onPress={() => setOpen(false)}>
          <Text style={s.closeBarBtnText}>Close Comparison</Text>
        </TouchableOpacity>
        <Text style={s.heading}>College comparison</Text>
        {error ? <Text style={s.card}>{error}</Text> : !comparison.length ? <Text style={s.card}>Loading colleges…</Text> :
          <ScrollView><ScrollView horizontal contentContainerStyle={s.columns}>{comparison.map(c =>
            <View key={c.id} style={[s.card,{width:265}]}><Text style={s.title}>{c.name}</Text>
              <Text style={s.muted}>{c.location || 'Location unavailable'}</Text><Text style={s.muted}>{c.university || 'Affiliation unavailable'}</Text>
              <Text style={s.muted}>{c.institutionType || 'Institution type unavailable'}</Text>
              <Text style={s.muted}>Programs: {c.offeringCount ?? c.offerings.length} • Seats: {c.totalSeats ?? 0}</Text>
              <Text style={s.feeText}>{c.minEstimatedFee != null ? `From NPR ${c.minEstimatedFee.toLocaleString('en-IN')}` : 'Fee unavailable'}</Text>
              <Text style={s.muted}>Max Scholarship: {(c.maxScholarshipPct ?? 0) > 0 ? `${c.maxScholarshipPct}% Waiver` : 'None listed'}</Text>
              <Text style={s.muted}>Hostel: {c.hostel?.isAvailable ? 'Available' : 'Not available'}</Text>
              <Text style={s.muted}>Facilities: {c.facilities.join(', ') || 'Unavailable'}</Text>
            </View>)}</ScrollView></ScrollView>}
      </SafeAreaView>
    </Modal>
  </Selection.Provider>;
}

export function CompareChoice({ slug, name }: Choice) {
  const selection = useContext(Selection);
  if (!selection || !slug) return null;
  const selected = selection.colleges.some(c => c.slug === slug);
  return <View style={s.actions}>
    <TouchableOpacity style={[s.secondaryBtn, selected && s.primaryBtn]} onPress={() => selection.toggle({slug,name})}>
      <Text style={selected ? s.primaryBtnText : s.secondaryBtnText}>
        {selected ? 'Remove from comparison' : 'Add to comparison'}
      </Text>
    </TouchableOpacity>
    {selection.colleges.length >= 2 && (
      <TouchableOpacity style={s.primaryBtn} onPress={selection.open}>
        <Text style={s.primaryBtnText}>{`Compare (${selection.colleges.length})`}</Text>
      </TouchableOpacity>
    )}
  </View>;
}

export function CollegeActions({client,id,slug,name}: Choice & {client: MobileApiClient; id:string}) {
  const [activity,setActivity] = useState<Pick<CollegeActivity,'saved'|'interested'> | null>(null);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  useEffect(() => {
    if (!client.currentUser) return;
    let active = true;
    client.updateCollegeActivity(id,{viewed:true}).then(row => { if(active) setActivity(row); })
      .catch(err => { if(active) setError(err.message); });
    return () => { active = false; };
  }, [client,id,client.currentUser]);
  async function update(field: 'saved'|'interested') {
    if (!activity || busy) return;
    setBusy(true); setError('');
    try { setActivity(await client.updateCollegeActivity(id,{[field]: !activity[field]})); }
    catch(err) { setError(err instanceof Error ? err.message : 'Could not save college.'); }
    finally { setBusy(false); }
  }
  return <View style={s.card}><CompareChoice slug={slug} name={name} />
    {activity && <View style={s.actions}>
      <TouchableOpacity style={[s.secondaryBtn, activity.saved && s.primaryBtn]} disabled={busy} onPress={() => void update('saved')}>
        <Text style={activity.saved ? s.primaryBtnText : s.secondaryBtnText}>
          {activity.saved ? 'Saved in Shortlist' : 'Shortlist College'}
        </Text>
      </TouchableOpacity>
    </View>}
    {error ? <Text style={s.errText}>{error}</Text> : null}</View>;
}

export function CollegeLibrary({client,onOpen,refreshTick = 0}: {client: MobileApiClient;onOpen:(slug:string)=>void;refreshTick?:number}) {
  const [rows,setRows] = useState<CollegeActivity[]>([]);
  const [error,setError] = useState('');
  const [filter,setFilter] = useState<'saved'|'lastViewedAt'>('saved');
  useEffect(() => {
    if (!client.currentUser) { setRows([]); return; }
    let active = true;
    client.getCollegeActivity().then(items => {if(active) setRows(items);}).catch(err => {if(active) setError(err.message);});
    return () => {active = false;};
  },[client,client.currentUser,refreshTick]);
  if (!client.currentUser) return <Text style={[s.card, s.muted]}>Sign in on Profile to save colleges.</Text>;
  const items = rows.filter(r => r[filter]);
  return <View style={s.card}><Text style={s.title}>My colleges</Text>
    <View style={s.actions}>{(['saved','lastViewedAt'] as const).map((key,i) => (
      <TouchableOpacity key={key} style={[s.secondaryBtn, key === filter && s.primaryBtn]} onPress={() => setFilter(key)}>
        <Text style={key === filter ? s.primaryBtnText : s.secondaryBtnText}>{['Shortlist','Recent'][i]}</Text>
      </TouchableOpacity>
    ))}</View>
    {error ? <Text style={s.errText}>{error}</Text> : !items.length && <Text style={s.muted}>No colleges in this list yet.</Text>}
    {items.map(c => (
      <View key={c.collegeId} style={s.program}>
        <TouchableOpacity style={s.collegeRowBtn} onPress={() => onOpen(c.slug)}>
          <Text style={s.collegeRowTitle}>{c.name}</Text>
        </TouchableOpacity>
        <CompareChoice {...c} />
      </View>
    ))}
  </View>;
}

export function ScholarshipsScreen({client,onOffer}: {client:MobileApiClient;onOffer:(id:string)=>void}) {
  const [q,setQ]=useState('');
  const [page,setPage]=useState(1);
  const [pages,setPages]=useState(1);
  const [rows,setRows]=useState<Scholarship[] | null>(null);
  const [error,setError]=useState('');
  useEffect(() => {
    let active=true;
    setRows(null); setError('');
    const timer=setTimeout(() => {client.getScholarships(page,q).then(result => {
      if(active){setRows(result.data);setPages(result.totalPages);}
    }).catch(err => {if(active) setError(err.message);});},200);
    return () => {active=false;clearTimeout(timer);};
  },[client,q,page]);
  return <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:16,gap:12}}>
    <Text style={s.heading}>Scholarships</Text><TextInput accessibilityLabel="Search scholarships" style={s.card} placeholder="Search by scholarship, college or program" value={q} onChangeText={v => {setQ(v);setPage(1);}} />
    {error ? <Text style={s.errText}>{error}</Text> : !rows ? <Text style={s.muted}>Loading scholarships…</Text> : !rows.length && <Text style={s.muted}>No matching scholarships.</Text>}
    {rows?.map(r => <View key={r.id} style={s.card}><Text style={s.title}>{r.title}</Text><Text style={s.muted}>{r.program} • {r.college}</Text>
      <Text style={s.muted}>{r.criteria}</Text><Text style={s.feeText}>{r.benefit}% award • {r.deadline ? 'Deadline '+r.deadline.slice(0,10) : 'Confirm deadline with college'}</Text>
      <TouchableOpacity style={s.primaryBtn} onPress={() => onOffer(r.offeringId)}>
        <Text style={s.primaryBtnText}>View Program</Text>
      </TouchableOpacity>
    </View>)}
    {rows && pages > 1 && <View style={s.actions}>
      <TouchableOpacity style={[s.secondaryBtn, page === 1 && s.disabled]} disabled={page===1} onPress={()=>setPage(page-1)}>
        <Text style={s.secondaryBtnText}>Previous</Text>
      </TouchableOpacity>
      <Text style={s.muted}>{page} / {pages}</Text>
      <TouchableOpacity style={[s.secondaryBtn, page >= pages && s.disabled]} disabled={page>=pages} onPress={()=>setPage(page+1)}>
        <Text style={s.secondaryBtnText}>Next</Text>
      </TouchableOpacity>
    </View>}
  </ScrollView>;
}
const s=StyleSheet.create({
  card:{backgroundColor:'white',borderColor:MOBILE_THEME.colors.accentBorder,borderWidth:1,borderRadius:14,padding:14,gap:8},
  title:{fontSize:16,fontWeight:'700',color:MOBILE_THEME.colors.text},heading:{fontSize:21,fontWeight:'800',color:MOBILE_THEME.colors.text,paddingHorizontal:4},
  muted:{fontSize:12,color:MOBILE_THEME.colors.textMuted},
  feeText:{fontSize:13,fontWeight:'700',color:MOBILE_THEME.colors.primary},
  errText:{fontSize:12,color:MOBILE_THEME.colors.danger},
  actions:{flexDirection:'row',alignItems:'center',flexWrap:'wrap',gap:8},columns:{flexDirection:'row',alignItems:'flex-start',gap:10,padding:6},
  program:{borderTopWidth:1,borderColor:'#DBE5F0',paddingTop:8,gap:6},
  primaryBtn:{backgroundColor:MOBILE_THEME.colors.primary,borderRadius:10,paddingHorizontal:12,paddingVertical:8,alignItems:'center'},
  primaryBtnText:{color:'#FFFFFF',fontSize:12,fontWeight:'700'},
  secondaryBtn:{backgroundColor:MOBILE_THEME.colors.accentBg,borderWidth:1,borderColor:MOBILE_THEME.colors.accentBorder,borderRadius:10,paddingHorizontal:12,paddingVertical:8,alignItems:'center'},
  secondaryBtnText:{color:MOBILE_THEME.colors.primary,fontSize:12,fontWeight:'700'},
  closeBarBtn:{margin:14,backgroundColor:MOBILE_THEME.colors.primary,borderRadius:10,paddingVertical:10,alignItems:'center'},
  closeBarBtnText:{color:'#FFFFFF',fontSize:13,fontWeight:'700'},
  collegeRowBtn:{paddingVertical:4},
  collegeRowTitle:{fontSize:14,fontWeight:'700',color:MOBILE_THEME.colors.primary},
  disabled:{opacity:0.4},
});
