import React, { createContext, useContext, useEffect, useState } from 'react';
import { Alert, Button, Linking, Modal, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CollegeActivity, ComparedCollege, MobileApiClient, Scholarship } from '../services/mobile-client';

type Choice = { slug: string; name: string };
const Selection = createContext<{ colleges: Choice[]; toggle: (choice: Choice) => void; open: () => void } | null>(null);

export function CollegeSelection({ client, children }: { client: MobileApiClient; children: React.ReactNode }) {
  const [colleges, setColleges] = useState<Choice[]>([]);
  const [open, setOpen] = useState(false);
  const [comparison, setComparison] = useState<ComparedCollege[]>([]);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!open) return;
    let active = true;
    setComparison([]);
    setError('');
    client.compareColleges(colleges.map(c => c.slug)).then(rows => {
      if (active) setComparison(rows);
    }).catch(err => { if (active) setError(err.message); });
    return () => { active = false; };
  }, [open, colleges, client]);
  function toggle(choice: Choice) {
    if (colleges.some(c => c.slug === choice.slug)) setColleges(colleges.filter(c => c.slug !== choice.slug));
    else if (colleges.length < 4) setColleges([...colleges, choice]);
    else Alert.alert('Choose up to four colleges', 'Remove a selected college to add another.');
  }
  return <Selection.Provider value={{ colleges, toggle, open: () => setOpen(true) }}>
    {children}
    <Modal visible={open} onRequestClose={() => setOpen(false)} animationType="slide">
      <SafeAreaView style={{flex:1}}>
        <Button title="Close comparison" onPress={() => setOpen(false)} />
        <Text style={s.heading}>College comparison</Text>
        {error ? <Text style={s.card}>{error}</Text> : !comparison.length ? <Text style={s.card}>Loading colleges…</Text> :
          <ScrollView><ScrollView horizontal contentContainerStyle={s.columns}>{comparison.map(c =>
            <View key={c.id} style={[s.card,{width:265}]}><Text style={s.title}>{c.name}</Text>
              <Text>{c.location || 'Location unavailable'}</Text><Text>{c.university || 'Affiliation unavailable'}</Text>
              <Text>{c.institutionType || 'Institution type unavailable'}</Text>
              <Text>Facilities: {c.facilities.join(', ') || 'Unavailable'}</Text>
              {!c.offerings.length && <Text>No listed programs.</Text>}
              {c.offerings.map((o,i) => <View key={i} style={s.program}><Text style={s.title}>{o.name}</Text>
                <Text>Duration: {o.duration ? o.duration + ' years' : 'Unavailable'}</Text>
                <Text>{o.admission || 'Admission requirements unavailable'}</Text>
                <Text>{o.fee == null ? 'Verified fee unavailable' : 'NPR ' + o.fee.toLocaleString('en-IN')}</Text>
                {o.source && <Button title="Fee source" onPress={() => void Linking.openURL(o.source!).catch(() => Alert.alert('Could not open source'))} />}
                <Text>Scholarships: {o.scholarships.join(', ') || 'None listed'}</Text>
              </View>)}
            </View>)}</ScrollView></ScrollView>}
      </SafeAreaView>
    </Modal>
  </Selection.Provider>;
}

export function CompareChoice({ slug, name }: Choice) {
  const selection = useContext(Selection);
  if (!selection || !slug) return null;
  const selected = selection.colleges.some(c => c.slug === slug);
  return <View style={s.actions}><Button title={selected ? 'Remove from comparison' : 'Add to comparison'} onPress={() => selection.toggle({slug,name})} />
    {selection.colleges.length >= 2 && <Button title={`Compare (${selection.colleges.length})`} onPress={selection.open} />}</View>;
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
    {activity && <View style={s.actions}><Button title={activity.saved ? 'Remove shortlist' : 'Shortlist college'} disabled={busy} onPress={() => void update('saved')} />
      <Button title={activity.interested ? 'Remove interest' : 'Track admission interest'} disabled={busy} onPress={() => void update('interested')} /></View>}
    {error && <Text>{error}</Text>}</View>;
}

export function CollegeLibrary({client,onOpen}: {client: MobileApiClient;onOpen:(slug:string)=>void}) {
  const [rows,setRows] = useState<CollegeActivity[]>([]);
  const [error,setError] = useState('');
  const [filter,setFilter] = useState<'saved'|'interested'|'lastViewedAt'>('saved');
  useEffect(() => {
    if (!client.currentUser) return;
    let active = true;
    client.getCollegeActivity().then(items => {if(active) setRows(items);}).catch(err => {if(active) setError(err.message);});
    return () => {active = false;};
  },[client,client.currentUser]);
  if (!client.currentUser) return <Text style={s.card}>Sign in on Profile to save colleges.</Text>;
  const items = rows.filter(r => r[filter]);
  return <View style={s.card}><Text style={s.title}>My colleges</Text>
    <View style={s.actions}>{(['saved','interested','lastViewedAt'] as const).map((key,i) =>
      <Button key={key} title={['Shortlist','Interest','Recent'][i]} disabled={key === filter} onPress={() => setFilter(key)} />)}</View>
    {error ? <Text>{error}</Text> : !items.length && <Text>No colleges in this list yet.</Text>}
    {items.map(c => <View key={c.collegeId} style={s.program}><Button title={c.name} onPress={() => onOpen(c.slug)} /><CompareChoice {...c} /></View>)}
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
    {error ? <Text>{error}</Text> : !rows ? <Text>Loading scholarships…</Text> : !rows.length && <Text>No matching scholarships.</Text>}
    {rows?.map(r => <View key={r.id} style={s.card}><Text style={s.title}>{r.title}</Text><Text>{r.program} · {r.college}</Text>
      <Text>{r.criteria}</Text><Text>{r.benefit}% award · {r.deadline ? 'Deadline '+r.deadline.slice(0,10) : 'Confirm deadline with college'}</Text>
      <Button title="View program" onPress={() => onOffer(r.offeringId)} /></View>)}
    {rows && pages > 1 && <View style={s.actions}><Button title="Previous" disabled={page===1} onPress={()=>setPage(page-1)} />
      <Text>{page} / {pages}</Text><Button title="Next" disabled={page>=pages} onPress={()=>setPage(page+1)} /></View>}
  </ScrollView>;
}
const s=StyleSheet.create({
  card:{backgroundColor:'white',borderColor:'#CBD5E1',borderWidth:1,borderRadius:12,padding:14,gap:8},
  title:{fontSize:17,fontWeight:'700',color:'#142C51'},heading:{fontSize:23,fontWeight:'700',color:'#142C51',padding:8},
  actions:{flexDirection:'row',alignItems:'center',flexWrap:'wrap',gap:6},columns:{flexDirection:'row',alignItems:'flex-start',gap:10,padding:6},
  program:{borderTopWidth:1,borderColor:'#DBE5F0',paddingTop:8,gap:5},
});
