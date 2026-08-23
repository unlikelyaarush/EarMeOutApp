import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, KeyboardAvoidingView, Platform,
  ScrollView, StatusBar,
} from 'react-native';
import { BlurView } from 'expo-blur';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from '../lib/supabase';
import MorningTide from '../components/MorningTide';

const EarIcon = () => (
  <View style={styles.iconWrapper}>
    <Ionicons name="ear-outline" size={36} color="#fff" />
  </View>
);

const LoginScreen = ({ navigation }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async () => {
    setError('');
    if (!email || !password) {
      setError('Please fill in all fields.');
      return;
    }
    setLoading(true);
    const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (signInError) {
      setError(signInError.message);
    }
    // On success, App.js will detect the session and redirect automatically
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />
      <MorningTide />

      <SafeAreaView style={styles.safe}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.keyboardView}
        >
          <ScrollView
            contentContainerStyle={styles.scroll}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.branding}>
              <EarIcon />
              <Text style={styles.appName}>EarMeOut</Text>
              <Text style={styles.tagline}>You deserve to be heard.</Text>
            </View>

            <BlurView intensity={40} tint="dark" style={styles.card}>
              <Text style={styles.cardTitle}>Welcome back</Text>

              <View style={styles.field}>
                <Text style={styles.label}>Email</Text>
                <TextInput
                  style={styles.input}
                  value={email}
                  onChangeText={setEmail}
                  placeholder="you@example.com"
                  placeholderTextColor="rgba(255,255,255,0.35)"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                />
              </View>

              <View style={styles.field}>
                <Text style={styles.label}>Password</Text>
                <TextInput
                  style={styles.input}
                  value={password}
                  onChangeText={setPassword}
                  placeholder="••••••••"
                  placeholderTextColor="rgba(255,255,255,0.35)"
                  secureTextEntry
                />
              </View>

              {error ? <Text style={styles.errorText}>{error}</Text> : null}

              <TouchableOpacity
                style={[styles.ctaBtn, loading && styles.ctaBtnDisabled]}
                onPress={handleLogin}
                disabled={loading}
                activeOpacity={0.85}
              >
                <Text style={styles.ctaBtnText}>
                  {loading ? 'Logging in...' : 'Log in'}
                </Text>
              </TouchableOpacity>

              <Text style={styles.legal}>
                By continuing you agree to our{' '}
                <Text style={styles.legalLink}>Terms</Text>
                {' '}and{' '}
                <Text style={styles.legalLink}>Privacy Policy</Text>.
              </Text>

              <TouchableOpacity onPress={() => navigation.navigate('SignUp')}>
                <Text style={styles.signUpPrompt}>
                  Don't have an account?{' '}
                  <Text style={styles.signUpLink}>Sign up</Text>
                </Text>
              </TouchableOpacity>
            </BlurView>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  safe: { flex: 1 },
  keyboardView: { flex: 1 },
  scroll: { flexGrow: 1, paddingHorizontal: 20, paddingBottom: 40 },

  branding: { alignItems: 'center', paddingTop: 48, paddingBottom: 32 },
  iconWrapper: {
    width: 72, height: 72, borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center', justifyContent: 'center',
    marginBottom: 16,
  },
  appName: {
    fontSize: 34, fontWeight: '800', color: '#fff',
    letterSpacing: 0.5, marginBottom: 6,
  },
  tagline: { fontSize: 16, color: 'rgba(255,255,255,0.75)' },

  card: {
    borderRadius: 24,
    padding: 24,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  cardTitle: { fontSize: 22, fontWeight: '800', color: '#fff', marginBottom: 24 },

  field: { marginBottom: 16 },
  label: { fontSize: 13, fontWeight: '600', color: 'rgba(255,255,255,0.8)', marginBottom: 6 },
  input: {
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)',
    borderRadius: 12, paddingHorizontal: 14,
    paddingVertical: 12, fontSize: 15,
    color: '#fff', backgroundColor: 'rgba(255,255,255,0.1)',
  },

  errorText: { fontSize: 13, color: '#ffadad', marginBottom: 12 },

  ctaBtn: {
    backgroundColor: '#3a9e8f',
    borderRadius: 14, paddingVertical: 16,
    alignItems: 'center', marginTop: 8, marginBottom: 16,
  },
  ctaBtnDisabled: { opacity: 0.6 },
  ctaBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },

  legal: { fontSize: 12, color: 'rgba(255,255,255,0.5)', textAlign: 'center', marginBottom: 16, lineHeight: 18 },
  legalLink: { color: '#4ECDC4', fontWeight: '600' },
  signUpPrompt: { fontSize: 14, color: 'rgba(255,255,255,0.6)', textAlign: 'center' },
  signUpLink: { fontWeight: '800', color: '#fff' },
});

export default LoginScreen;
