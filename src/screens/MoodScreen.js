import React from 'react';
import { View, Text, StyleSheet, StatusBar } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import MorningTide from '../components/MorningTide';

const MoodScreen = () => (
  <View style={styles.container}>
    <StatusBar barStyle="light-content" />
    <MorningTide />
    <SafeAreaView style={styles.safe}>
      <View style={styles.content}>
        <Ionicons name="happy-outline" size={52} color="rgba(255,255,255,0.7)" style={styles.icon} />
        <Text style={styles.title}>Mood</Text>
        <Text style={styles.subtitle}>Coming soon</Text>
      </View>
    </SafeAreaView>
  </View>
);

const styles = StyleSheet.create({
  container: { flex: 1 },
  safe: { flex: 1 },
  content: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  icon: { marginBottom: 16 },
  title: { fontSize: 24, fontWeight: '800', color: '#fff', marginBottom: 8 },
  subtitle: { fontSize: 15, color: 'rgba(255,255,255,0.6)' },
});

export default MoodScreen;
