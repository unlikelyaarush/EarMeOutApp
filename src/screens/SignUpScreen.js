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

const SignUpScreen = ({ navigation }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const handleSignUp = async () => {
    setError('');
    setMessage('');

    if (!email || !password || !confirmPassword) {
      setError('Please fill in all fields.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setLoading(true);
    const { error: signUpError } = await supabase.auth.signUp({ email, password });
    setLoading(false);

    if (signUpError) {
      setError(signUpError.message);
    } else {
      setMessage('Account created. Check your email to confirm, then log in.');
      setEmail('');
      setPassword('');
      setConfirmPassword('');
    }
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
            {/* Top branding */}
            <View style={styles.branding}>
              <EarIcon />
              <Text style={styles.appName}>EarMeOut</Text>
              <Text style={styles.tagline}>You deserve to be heard.</Text>
            </View>

            {/* Card */}
            <BlurView intensity={40} tint="dark" style={styles.card}>
              <TouchableOpacity
                style={styles.backBtn}
                onPress={() => navigation.goBack()}
              >
                <Text style={styles.backText}>‹ Back</Text>
              </TouchableOpacity>

              <Text style={styles.cardTitle}>Create your account</Text>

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

              <View style={styles.field}>
                <Text style={styles.label}>Confirm password</Text>
                <TextInput
                  style={styles.input}
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  placeholder="••••••••"
                  placeholderTextColor="rgba(255,255,255,0.35)"
                  secureTextEntry
                />
              </View>

              {message ? <Text style={styles.successText}>{message}</Text> : null}
              {error ? <Text style={styles.errorText}>{error}</Text> : null}

              <TouchableOpacity
                style={[styles.ctaBtn, loading && styles.ctaBtnDisabled]}
                onPress={handleSignUp}
                disabled={loading}
                activeOpacity={0.85}
              >
                <Text style={styles.ctaBtnText}>
                  {loading ? 'Creating account...' : 'Create account'}
                </Text>
              </TouchableOpacity>

              <Text style={styles.legal}>
                By continuing you agree to our{' '}
                <Text style={styles.legalLink}>Terms</Text>
                {' '}and{' '}
                <Text style={styles.legalLink}>Privacy Policy</Text>.
              </Text>

              <TouchableOpacity onPress={() => navigation.navigate('Login')}>
                <Text style={styles.loginPrompt}>
                  Already have an account?{' '}
                  <Text style={styles.loginLink}>Log in</Text>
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
  backBtn: { marginBottom: 16 },
  backText: { fontSize: 15, color: 'rgba(255,255,255,0.7)', fontWeight: '500' },
  cardTitle: { fontSize: 22, fontWeight: '800', color: '#fff', marginBottom: 24 },

  field: { marginBottom: 16 },
  label: { fontSize: 13, fontWeight: '600', color: 'rgba(255,255,255,0.8)', marginBottom: 6 },
  input: {
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)',
    borderRadius: 12, paddingHorizontal: 14,
    paddingVertical: 12, fontSize: 15,
    color: '#fff', backgroundColor: 'rgba(255,255,255,0.1)',
  },

  successText: { fontSize: 13, color: '#7ee8c4', marginBottom: 12, lineHeight: 18 },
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
  loginPrompt: { fontSize: 14, color: 'rgba(255,255,255,0.6)', textAlign: 'center' },
  loginLink: { fontWeight: '800', color: '#fff' },
});

export default SignUpScreen;
