import React, { useState } from 'react';
import {
  View, Text, StyleSheet, TextInput, TouchableOpacity,
  StatusBar, ScrollView, KeyboardAvoidingView, Platform, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import MorningTide from '../components/MorningTide';
import { BlurView } from 'expo-blur';
import { supabase } from '../lib/supabase';

const GENDERS = [
  { label: 'Male',           icon: 'male-outline' },
  { label: 'Female',         icon: 'female-outline' },
  { label: 'Non-binary',     icon: 'transgender-outline' },
  { label: 'Prefer not to say', icon: 'remove-circle-outline' },
];

export default function OnboardingScreen({ onComplete }) {
  const [step, setStep] = useState(0); // 0=name, 1=age, 2=gender
  const [name, setName] = useState('');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState(null);
  const [saving, setSaving] = useState(false);

  const handleNext = () => {
    if (step === 0) {
      if (!name.trim()) { Alert.alert('Please enter your name'); return; }
      setStep(1);
    } else if (step === 1) {
      const n = parseInt(age, 10);
      if (!age || isNaN(n) || n < 5 || n > 120) {
        Alert.alert('Please enter a valid age'); return;
      }
      setStep(2);
    }
  };

  const handleFinish = async () => {
    if (!gender) { Alert.alert('Please select a gender option'); return; }
    setSaving(true);
    const { data } = await supabase.auth.getSession();
    const session = data?.session;
    const userId = session?.user?.id;
    const userEmail = session?.user?.email ?? '';
    if (!userId) { setSaving(false); return; }

    // Map gender selection to pronouns
    const pronounsMap = {
      'Male': 'he-him',
      'Female': 'she-her',
      'Non-binary': 'they-them',
      'Prefer not to say': 'prefer-not-to-say',
    };
    const pronouns = pronounsMap[gender.label] ?? 'prefer-not-to-say';
    const trimmedName = name.trim();

    // Save onboarding data to user_preferences
    const { error: prefError } = await supabase.from('user_preferences').upsert(
      {
        user_id: userId,
        display_name: trimmedName,
        age: parseInt(age, 10),
        gender: gender.label,
        onboarding_complete: true,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' }
    );
    if (prefError) console.log('[Onboarding] user_preferences save error:', prefError.message);

    // Also ensure profiles row exists (needed for chat persistence + website profile)
    const { data: existingProfile } = await supabase
      .from('profiles')
      .select('id')
      .eq('id', userId)
      .single();

    if (!existingProfile) {
      // Create profile row from scratch
      const { error: insertError } = await supabase.from('profiles').insert({
        id: userId,
        email: userEmail,
        display_name: trimmedName,
        pronouns,
        echo_style: 'empathetic',
        response_length: 'deeper',
        focus_areas: [],
        anonymous_mode: false,
        text_size: 'medium',
        updated_at: new Date().toISOString(),
        created_at: new Date().toISOString(),
      });
      if (insertError) console.log('[Onboarding] profile insert error:', insertError.message);
    } else {
      // Update existing profile with onboarding name/pronouns
      const { error: updateError } = await supabase.from('profiles')
        .update({ display_name: trimmedName, pronouns, updated_at: new Date().toISOString() })
        .eq('id', userId);
      if (updateError) console.log('[Onboarding] profile update error:', updateError.message);
    }

    setSaving(false);
    onComplete();
  };

  const progress = (step + 1) / 3;

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />
      <MorningTide />
      <SafeAreaView style={styles.safe}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.flex}
        >
          <ScrollView
            contentContainerStyle={styles.scroll}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {/* Branding */}
            <View style={styles.branding}>
              <View style={styles.iconWrapper}>
                <Ionicons name="ear-outline" size={36} color="#fff" />
              </View>
              <Text style={styles.appName}>EarMeOut</Text>
              <Text style={styles.tagline}>Let's get to know you</Text>
            </View>

            {/* Progress bar */}
            <View style={styles.progressTrack}>
              <View style={[styles.progressFill, { width: `${progress * 100}%` }]} />
            </View>
            <Text style={styles.stepLabel}>Step {step + 1} of 3</Text>

            {/* Card */}
            <BlurView intensity={40} tint="dark" style={styles.card}>

              {/* Step 0 — Name */}
              {step === 0 && (
                <>
                  <Text style={styles.question}>What should we call you?</Text>
                  <Text style={styles.hint}>This is just for personalizing your experience.</Text>
                  <View style={styles.field}>
                    <Text style={styles.label}>First name</Text>
                    <TextInput
                      style={styles.input}
                      value={name}
                      onChangeText={setName}
                      placeholder="Your name"
                      placeholderTextColor="rgba(255,255,255,0.35)"
                      autoFocus
                      autoCapitalize="words"
                      returnKeyType="next"
                      onSubmitEditing={handleNext}
                    />
                  </View>
                  <TouchableOpacity style={styles.btn} onPress={handleNext} activeOpacity={0.85}>
                    <Text style={styles.btnText}>Continue</Text>
                    <Ionicons name="arrow-forward" size={18} color="#fff" />
                  </TouchableOpacity>
                </>
              )}

              {/* Step 1 — Age */}
              {step === 1 && (
                <>
                  <Text style={styles.question}>How old are you, {name}?</Text>
                  <Text style={styles.hint}>This helps us tailor support for your stage of life.</Text>
                  <View style={styles.field}>
                    <Text style={styles.label}>Age</Text>
                    <TextInput
                      style={styles.input}
                      value={age}
                      onChangeText={setAge}
                      placeholder="e.g. 17"
                      placeholderTextColor="rgba(255,255,255,0.35)"
                      keyboardType="number-pad"
                      autoFocus
                      returnKeyType="next"
                      onSubmitEditing={handleNext}
                    />
                  </View>
                  <View style={styles.btnRow}>
                    <TouchableOpacity style={styles.backBtn} onPress={() => setStep(0)} activeOpacity={0.75}>
                      <Ionicons name="arrow-back" size={18} color="rgba(255,255,255,0.7)" />
                    </TouchableOpacity>
                    <TouchableOpacity style={[styles.btn, styles.btnFlex]} onPress={handleNext} activeOpacity={0.85}>
                      <Text style={styles.btnText}>Continue</Text>
                      <Ionicons name="arrow-forward" size={18} color="#fff" />
                    </TouchableOpacity>
                  </View>
                </>
              )}

              {/* Step 2 — Gender */}
              {step === 2 && (
                <>
                  <Text style={styles.question}>How do you identify?</Text>
                  <Text style={styles.hint}>Helps us personalize your experience. You can change this anytime.</Text>
                  <View style={styles.genderGrid}>
                    {GENDERS.map(g => {
                      const active = gender?.label === g.label;
                      return (
                        <TouchableOpacity
                          key={g.label}
                          onPress={() => setGender(g)}
                          activeOpacity={0.75}
                          style={[
                            styles.genderBtn,
                            active && styles.genderBtnActive,
                          ]}
                        >
                          <Ionicons
                            name={g.icon}
                            size={24}
                            color={active ? '#fff' : 'rgba(255,255,255,0.6)'}
                          />
                          <Text style={[styles.genderLabel, active && styles.genderLabelActive]}>
                            {g.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                  <View style={styles.btnRow}>
                    <TouchableOpacity style={styles.backBtn} onPress={() => setStep(1)} activeOpacity={0.75}>
                      <Ionicons name="arrow-back" size={18} color="rgba(255,255,255,0.7)" />
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.btn, styles.btnFlex, saving && { opacity: 0.6 }]}
                      onPress={handleFinish}
                      disabled={saving}
                      activeOpacity={0.85}
                    >
                      <Text style={styles.btnText}>{saving ? 'Saving...' : "Let's go"}</Text>
                      <Ionicons name="checkmark" size={18} color="#fff" />
                    </TouchableOpacity>
                  </View>
                </>
              )}
            </BlurView>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  safe: { flex: 1 },
  flex: { flex: 1 },
  scroll: { flexGrow: 1, paddingHorizontal: 20, paddingBottom: 40 },

  branding: { alignItems: 'center', paddingTop: 40, paddingBottom: 24 },
  iconWrapper: {
    width: 68, height: 68, borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center', justifyContent: 'center', marginBottom: 14,
  },
  appName: { fontSize: 30, fontWeight: '800', color: '#fff', marginBottom: 4 },
  tagline: { fontSize: 15, color: 'rgba(255,255,255,0.7)' },

  progressTrack: {
    height: 4, backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 2, marginBottom: 6,
  },
  progressFill: {
    height: 4, backgroundColor: '#3a9e8f', borderRadius: 2,
  },
  stepLabel: {
    color: 'rgba(255,255,255,0.5)', fontSize: 12,
    textAlign: 'right', marginBottom: 16,
  },

  card: {
    borderRadius: 24, padding: 24, overflow: 'hidden',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)',
  },
  question: { fontSize: 20, fontWeight: '800', color: '#fff', marginBottom: 6 },
  hint: { fontSize: 13, color: 'rgba(255,255,255,0.6)', lineHeight: 19, marginBottom: 24 },

  field: { marginBottom: 20 },
  label: { fontSize: 12, fontWeight: '600', color: 'rgba(255,255,255,0.7)', marginBottom: 8 },
  input: {
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)',
    borderRadius: 12, paddingHorizontal: 14, paddingVertical: 13,
    fontSize: 16, color: '#fff', backgroundColor: 'rgba(255,255,255,0.1)',
  },

  btn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    backgroundColor: '#3a9e8f', borderRadius: 14,
    paddingVertical: 15, gap: 8,
  },
  btnFlex: { flex: 1 },
  btnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  btnRow: { flexDirection: 'row', gap: 10 },
  backBtn: {
    width: 50, borderRadius: 14,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.08)',
  },

  genderGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 24 },
  genderBtn: {
    width: '47%', alignItems: 'center', paddingVertical: 16,
    borderRadius: 14, borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    backgroundColor: 'rgba(255,255,255,0.08)',
    gap: 8,
  },
  genderBtnActive: {
    backgroundColor: '#3a9e8f',
    borderColor: '#3a9e8f',
  },
  genderLabel: { fontSize: 13, fontWeight: '600', color: 'rgba(255,255,255,0.6)', textAlign: 'center' },
  genderLabelActive: { color: '#fff' },
});
