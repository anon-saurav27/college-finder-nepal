import { NavigationContainer } from '@react-navigation/native'
import { createNativeStackNavigator } from '@react-navigation/native-stack'
import { StatusBar } from 'expo-status-bar'
import { SafeAreaView, StyleSheet, Text, View } from 'react-native'

type RootStackParamList = { Home: undefined; Colleges: undefined; SignIn: undefined }
const Stack = createNativeStackNavigator<RootStackParamList>()

function Screen({ title, text }: { title: string; text: string }) {
  return <SafeAreaView style={styles.safe}><View style={styles.content}><Text style={styles.eyebrow}>COLLEGE FINDER NEPAL</Text><Text style={styles.title}>{title}</Text><Text style={styles.text}>{text}</Text></View></SafeAreaView>
}

export default function App() {
  return <NavigationContainer><StatusBar style="light" /><Stack.Navigator screenOptions={{ headerStyle: { backgroundColor: '#102a43' }, headerTintColor: '#fff', contentStyle: { backgroundColor: '#f8fafc' } }}><Stack.Screen name="Home" options={{ title: 'College Finder Nepal' }}>{() => <Screen title="Find your next academic step." text="The mobile foundation is ready for college discovery and student portal workflows." />}</Stack.Screen><Stack.Screen name="Colleges" options={{ title: 'Explore colleges' }}>{() => <Screen title="Explore colleges" text="College discovery will connect to the API in the next development phase." />}</Stack.Screen><Stack.Screen name="SignIn" options={{ title: 'Sign in' }}>{() => <Screen title="Student portal" text="Authentication is reserved for the next development phase." />}</Stack.Screen></Stack.Navigator></NavigationContainer>
}

const styles = StyleSheet.create({ safe: { flex: 1 }, content: { padding: 28, paddingTop: 56 }, eyebrow: { color: '#1d4ed8', fontSize: 12, fontWeight: '700', letterSpacing: 1.5 }, title: { color: '#102a43', fontSize: 36, fontWeight: '700', marginTop: 16 }, text: { color: '#475569', fontSize: 17, lineHeight: 27, marginTop: 18 } })
