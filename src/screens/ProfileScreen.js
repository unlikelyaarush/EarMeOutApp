import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View, Text, StyleSheet, StatusBar, ScrollView,
  TouchableOpacity, Switch, Alert, Linking, TextInput,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../lib/theme';
import { supabase } from '../lib/supabase';
import { getUserPreferences, saveUserPreferences } from '../lib/storage';

// ── Helpers ────────────────────────────────────────────────────────────────────
function SectionLabel({ title, colors }) {
  return (
    <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
      {title.toUpperCase()}
    </Text>
  );
}

function SettingsCard({ children, colors }) {
  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      {children}
    </View>
  );
}

function RowItem({ icon, label, value, onPress, colors, danger = false, last = false }) {
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={!onPress}
      activeOpacity={onPress ? 0.65 : 1}
      style={[styles.row, !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border }]}
    >
      <View style={[styles.rowIcon, { backgroundColor: danger ? 'rgba(255,59,48,0.12)' : colors.tealMuted }]}>
        <Ionicons name={icon} size={17} color={danger ? '#ff3b30' : colors.teal} />
      </View>
      <Text style={[styles.rowLabel, { color: danger ? '#ff3b30' : colors.text }]}>{label}</Text>
      <View style={styles.rowRight}>
        {typeof value === 'string' && (
          <Text style={[styles.rowValue, { color: colors.textSecondary }]}>{value}</Text>
        )}
        {onPress && typeof value !== 'boolean' && (
          <Ionicons name="chevron-forward" size={16} color={colors.textSecondary} />
        )}
      </View>
    </TouchableOpacity>
  );
}

function ToggleRow({ icon, label, desc, value, onToggle, colors, last = false }) {
  return (
    <View style={[styles.row, !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border }]}>
      <View style={[styles.rowIcon, { backgroundColor: colors.tealMuted }]}>
        <Ionicons name={icon} size={17} color={colors.teal} />
      </View>
      <View style={styles.toggleInfo}>
        <Text style={[styles.rowLabel, { color: colors.text }]}>{label}</Text>
        {desc ? <Text style={[styles.rowDesc, { color: colors.textSecondary }]}>{desc}</Text> : null}
      </View>
      <Switch
        value={value}
        onValueChange={onToggle}
        trackColor={{ false: colors.border, true: colors.teal }}
        thumbColor="#fff"
        style={styles.toggle}
      />
    </View>
  );
}

function Avatar({ displayName, email, colors }) {
  const initials = displayName
    ? displayName.slice(0, 2).toUpperCase()
    : email
    ? email.split('@')[0].slice(0, 2).toUpperCase()
    : '?';
  return (
    <View style={[styles.avatarCircle, { backgroundColor: colors.teal }]}>
      <Text style={styles.avatarText}>{initials}</Text>
    </View>
  );
}

const PRONOUNS_OPTIONS = [
  { value: 'she-her', label: 'She/Her' },
  { value: 'he-him', label: 'He/Him' },
  { value: 'they-them', label: 'They/Them' },
  { value: 'prefer-not-to-say', label: 'Prefer not to say' },
];

const ECHO_STYLES = [
  { value: 'empathetic', label: 'Empathetic Listener', desc: 'Warm and understanding', icon: 'heart-outline' },
  { value: 'encourager', label: 'Gentle Encourager', desc: 'Supportive and uplifting', icon: 'sunny-outline' },
  { value: 'questioner', label: 'Thoughtful Questioner', desc: 'Curious and reflective', icon: 'help-circle-outline' },
];

const FOCUS_AREAS = [
  'Stress', 'Anxiety', 'Relationships', 'Self-esteem',
  'Sleep', 'Work-life balance', 'Grief', 'Motivation',
  'Loneliness', 'Depression', 'Anger', 'Mindfulness',
];

// Stored as lowercase slugs so the value matches what the website reads/writes.
const TEXT_SIZES = [
  { value: 'small', label: 'Small', short: 'S' },
  { value: 'medium', label: 'Medium', short: 'M' },
  { value: 'large', label: 'Large', short: 'L' },
  { value: 'extra-large', label: 'Extra Large', short: 'XL' },
];

// Older app builds saved capitalized labels ("Extra Large") — normalize those.
function normalizeTextSize(value) {
  if (!value) return 'medium';
  const slug = String(value).trim().toLowerCase().replace(/\s+/g, '-');
  return TEXT_SIZES.some(s => s.value === slug) ? slug : 'medium';
}

// ── Main Screen ────────────────────────────────────────────────────────────────
export default function ProfileScreen() {
  const { dark, colors } = useTheme();

  // Auth
  const [session, setSession] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  // App prefs (local storage)
  const [prefs, setPrefs] = useState({ soundEnabled: true, hapticsEnabled: true, notificationsEnabled: false });

  // Profile (Supabase)
  const [displayName, setDisplayName] = useState('');
  const [pronouns, setPronouns] = useState('prefer-not-to-say');
  const [echoStyle, setEchoStyle] = useState('empathetic');
  const [responseLength, setResponseLength] = useState('deeper');
  const [focusAreas, setFocusAreas] = useState([]);
  const [weeklyGoal, setWeeklyGoal] = useState('');
  const [anonymousMode, setAnonymousMode] = useState(false);
  const [textSize, setTextSize] = useState('medium');

  // Save debounce
  const saveTimer = useRef(null);
  const userId = session?.user?.id;

  // ── Load ────────────────────────────────────────────────────────────────────
  useEffect(() => {
    const init = async () => {
      const { data } = await supabase.auth.getSession();
      setSession(data.session);
      getUserPreferences().then(setPrefs);

      if (data.session?.user?.id) {
        const uid = data.session.user.id;
        const userEmail = data.session.user.email ?? '';

        const { data: profile, error: profileError } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', uid)
          .single();

        if (profile) {
          setDisplayName(profile.display_name || '');
          setPronouns(profile.pronouns || 'prefer-not-to-say');
          setEchoStyle(profile.echo_style || 'empathetic');
          setResponseLength(profile.response_length || 'deeper');
          setFocusAreas(profile.focus_areas || []);
          setWeeklyGoal(profile.weekly_goal || '');
          setAnonymousMode(profile.anonymous_mode || false);
          setTextSize(normalizeTextSize(profile.text_size));
        } else if (profileError?.code === 'PGRST116' || !profile) {
          // Profile row doesn't exist yet — create it so saves work
          await supabase.from('profiles').insert({
            id: uid,
            email: userEmail,
            display_name: '',
            pronouns: 'prefer-not-to-say',
            echo_style: 'empathetic',
            response_length: 'deeper',
            focus_areas: [],
            anonymous_mode: false,
            text_size: 'medium',
            updated_at: new Date().toISOString(),
            created_at: new Date().toISOString(),
          });
        }
      }
      setIsLoading(false);
    };

    init();
  }, []);

  // ── Debounced Supabase save ─────────────────────────────────────────────────
  const saveProfile = useCallback((updates) => {
    if (!userId) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(async () => {
      await supabase.from('profiles').upsert({
        id: userId,
        ...updates,
        updated_at: new Date().toISOString(),
      });
    }, 800);
  }, [userId]);

  // ── Local pref helper ───────────────────────────────────────────────────────
  const updatePref = (key, value) => {
    const next = { ...prefs, [key]: value };
    setPrefs(next);
    saveUserPreferences(next);
  };

  // ── Focus area toggle ───────────────────────────────────────────────────────
  const toggleFocusArea = (area) => {
    const next = focusAreas.includes(area)
      ? focusAreas.filter(a => a !== area)
      : [...focusAreas, area];
    setFocusAreas(next);
    saveProfile({ focus_areas: next });
  };

  // ── Auth actions ────────────────────────────────────────────────────────────
  const handleSignOut = () => {
    Alert.alert('Sign out?', 'You can sign back in anytime.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: () => supabase.auth.signOut() },
    ]);
  };

  const handleDeleteAccount = () => {
    Alert.alert(
      'Delete Account?',
      'This action cannot be undone. All your conversations and settings will be permanently removed.',
      [
        { text: 'Keep My Account', style: 'cancel' },
        { text: 'Yes, Delete', style: 'destructive', onPress: () => {
          Alert.alert('Please contact support', 'Email us at support@earmeout.org to delete your account.');
        }},
      ]
    );
  };

  const email = session?.user?.email ?? '';
  const memberSince = session?.user?.created_at
    ? new Date(session.user.created_at).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
    : '—';

  if (isLoading) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <SafeAreaView style={[styles.safe, styles.center]}>
          <ActivityIndicator color={colors.teal} />
          <Text style={[styles.loadingText, { color: colors.textSecondary }]}>Loading your settings…</Text>
        </SafeAreaView>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <StatusBar barStyle={dark ? 'light-content' : 'dark-content'} />
      <SafeAreaView style={styles.safe}>
        <ScrollView
          contentContainerStyle={[styles.scroll, { paddingBottom: 120 }]}
          showsVerticalScrollIndicator={false}
        >
          {/* ── Header ─────────────────────────────────────────────────────── */}
          <View style={styles.header}>
            <Avatar displayName={displayName} email={email} colors={colors} />
            <Text style={[styles.headerName, { color: colors.text }]}>
              {displayName || email.split('@')[0] || 'My Account'}
            </Text>
            <Text style={[styles.headerSub, { color: colors.textSecondary }]}>
              Member since {memberSince}
            </Text>
          </View>

          {/* ── Personal Identity ───────────────────────────────────────────── */}
          <SectionLabel title="Personal Identity" colors={colors} />
          <SettingsCard colors={colors}>
            <View style={[styles.inputRow, { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border }]}>
              <View style={[styles.rowIcon, { backgroundColor: colors.tealMuted }]}>
                <Ionicons name="person-outline" size={17} color={colors.teal} />
              </View>
              <TextInput
                style={[styles.fieldInput, { color: colors.text }]}
                placeholder="Your name or nickname"
                placeholderTextColor={colors.textSecondary}
                value={displayName}
                onChangeText={(v) => { setDisplayName(v); saveProfile({ display_name: v }); }}
                returnKeyType="done"
              />
            </View>
            <View style={styles.row}>
              <View style={[styles.rowIcon, { backgroundColor: colors.tealMuted }]}>
                <Ionicons name="chatbubble-ellipses-outline" size={17} color={colors.teal} />
              </View>
              <Text style={[styles.rowLabel, { color: colors.text }]}>Pronouns</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.pronounsScroll}>
                {PRONOUNS_OPTIONS.map(opt => (
                  <TouchableOpacity
                    key={opt.value}
                    onPress={() => { setPronouns(opt.value); saveProfile({ pronouns: opt.value }); }}
                    style={[styles.chip, pronouns === opt.value && { backgroundColor: colors.teal, borderColor: colors.teal }]}
                    activeOpacity={0.7}
                  >
                    <Text style={[styles.chipText, { color: pronouns === opt.value ? '#fff' : colors.textSecondary }]}>
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          </SettingsCard>

          {/* ── Echo's Conversation Style ────────────────────────────────────── */}
          <SectionLabel title="Echo's Style" colors={colors} />
          <SettingsCard colors={colors}>
            {ECHO_STYLES.map((style, i) => (
              <TouchableOpacity
                key={style.value}
                onPress={() => { setEchoStyle(style.value); saveProfile({ echo_style: style.value }); }}
                activeOpacity={0.7}
                style={[
                  styles.styleRow,
                  i < ECHO_STYLES.length - 1 && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
                  echoStyle === style.value && { backgroundColor: colors.tealMuted },
                ]}
              >
                <View style={[styles.rowIcon, { backgroundColor: echoStyle === style.value ? colors.teal : colors.surface }]}>
                  <Ionicons name={style.icon} size={17} color={echoStyle === style.value ? '#fff' : colors.textSecondary} />
                </View>
                <View style={styles.styleInfo}>
                  <Text style={[styles.rowLabel, { color: colors.text }]}>{style.label}</Text>
                  <Text style={[styles.rowDesc, { color: colors.textSecondary }]}>{style.desc}</Text>
                </View>
                {echoStyle === style.value && (
                  <Ionicons name="checkmark-circle" size={20} color={colors.teal} />
                )}
              </TouchableOpacity>
            ))}
            <View style={[styles.row, { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border }]}>
              <View style={[styles.rowIcon, { backgroundColor: colors.tealMuted }]}>
                <Ionicons name="resize-outline" size={17} color={colors.teal} />
              </View>
              <Text style={[styles.rowLabel, { color: colors.text }]}>Response depth</Text>
              <View style={styles.segmented}>
                {['brief', 'deeper'].map(opt => (
                  <TouchableOpacity
                    key={opt}
                    onPress={() => { setResponseLength(opt); saveProfile({ response_length: opt }); }}
                    style={[styles.segBtn, responseLength === opt && { backgroundColor: colors.teal }]}
                    activeOpacity={0.7}
                  >
                    <Text style={[styles.segText, { color: responseLength === opt ? '#fff' : colors.textSecondary }]}>
                      {opt === 'brief' ? 'Brief' : 'Deeper'}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          </SettingsCard>

          {/* ── Mental Health Journey ────────────────────────────────────────── */}
          <SectionLabel title="Mental Health Journey" colors={colors} />
          <SettingsCard colors={colors}>
            <View style={[styles.focusSection, { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border }]}>
              <Text style={[styles.focusLabel, { color: colors.textSecondary }]}>Focus areas</Text>
              <View style={styles.chipsWrap}>
                {FOCUS_AREAS.map(area => (
                  <TouchableOpacity
                    key={area}
                    onPress={() => toggleFocusArea(area)}
                    style={[styles.chip, focusAreas.includes(area) && { backgroundColor: colors.teal, borderColor: colors.teal }]}
                    activeOpacity={0.7}
                  >
                    <Text style={[styles.chipText, { color: focusAreas.includes(area) ? '#fff' : colors.textSecondary }]}>
                      {area}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
            <View style={styles.intentionSection}>
              <Text style={[styles.focusLabel, { color: colors.textSecondary }]}>This week's intention</Text>
              <TextInput
                style={[styles.textArea, { color: colors.text, borderColor: colors.border, backgroundColor: colors.background }]}
                placeholder="What would you like to focus on this week?"
                placeholderTextColor={colors.textSecondary}
                value={weeklyGoal}
                onChangeText={(v) => { setWeeklyGoal(v); saveProfile({ weekly_goal: v }); }}
                multiline
                numberOfLines={3}
              />
            </View>
          </SettingsCard>

          {/* ── Privacy & Safety ─────────────────────────────────────────────── */}
          <SectionLabel title="Privacy & Safety" colors={colors} />
          <SettingsCard colors={colors}>
            <ToggleRow
              icon="glasses-outline"
              label="Anonymous mode"
              desc="Hide personal info from conversations"
              value={anonymousMode}
              onToggle={(v) => { setAnonymousMode(v); saveProfile({ anonymous_mode: v }); }}
              colors={colors}
            />
            <RowItem
              icon="shield-checkmark-outline"
              label="Crisis Resources"
              onPress={() => Linking.openURL('https://988lifeline.org/')}
              colors={colors}
              last
            />
          </SettingsCard>

          {/* ── Preferences ──────────────────────────────────────────────────── */}
          <SectionLabel title="App Preferences" colors={colors} />
          <SettingsCard colors={colors}>
            <ToggleRow
              icon="musical-notes-outline"
              label="Sound"
              value={prefs.soundEnabled}
              onToggle={(v) => updatePref('soundEnabled', v)}
              colors={colors}
            />
            <ToggleRow
              icon="phone-portrait-outline"
              label="Haptics"
              value={prefs.hapticsEnabled}
              onToggle={(v) => updatePref('hapticsEnabled', v)}
              colors={colors}
            />
            <ToggleRow
              icon="notifications-outline"
              label="Notifications"
              value={prefs.notificationsEnabled}
              onToggle={(v) => updatePref('notificationsEnabled', v)}
              colors={colors}
              last
            />
          </SettingsCard>

          {/* ── Accessibility ─────────────────────────────────────────────────── */}
          <SectionLabel title="Accessibility" colors={colors} />
          <SettingsCard colors={colors}>
            <View style={[styles.row, { last: true }]}>
              <View style={[styles.rowIcon, { backgroundColor: colors.tealMuted }]}>
                <Ionicons name="text-outline" size={17} color={colors.teal} />
              </View>
              <Text style={[styles.rowLabel, { color: colors.text }]}>Text Size</Text>
              <View style={styles.segmented}>
                {TEXT_SIZES.map(size => (
                  <TouchableOpacity
                    key={size.value}
                    onPress={() => { setTextSize(size.value); saveProfile({ text_size: size.value }); }}
                    style={[styles.segBtn, textSize === size.value && { backgroundColor: colors.teal }]}
                    activeOpacity={0.7}
                  >
                    <Text style={[styles.segText, { color: textSize === size.value ? '#fff' : colors.textSecondary }]}>
                      {size.short}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          </SettingsCard>

          {/* ── Account ──────────────────────────────────────────────────────── */}
          <SectionLabel title="Account" colors={colors} />
          <SettingsCard colors={colors}>
            <RowItem icon="mail-outline" label="Email" value={email || '—'} colors={colors} />
            <RowItem
              icon="shield-checkmark-outline"
              label="Password"
              value="Change"
              onPress={() =>
                Alert.alert('Reset Password', "We'll send a reset link to your email.", [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Send link', onPress: () => {
                    if (email) supabase.auth.resetPasswordForEmail(email);
                    Alert.alert('Sent!', 'Check your inbox for a reset link.');
                  }},
                ])
              }
              colors={colors}
              last
            />
          </SettingsCard>

          {/* ── About ────────────────────────────────────────────────────────── */}
          <SectionLabel title="About" colors={colors} />
          <SettingsCard colors={colors}>
            <RowItem icon="globe-outline" label="Website" onPress={() => Linking.openURL('https://earmeout.org')} colors={colors} />
            <RowItem icon="document-text-outline" label="Privacy Policy" onPress={() => Linking.openURL('https://earmeout.org/privacy')} colors={colors} />
            <RowItem icon="reader-outline" label="Terms of Service" onPress={() => Linking.openURL('https://earmeout.org/terms')} colors={colors} />
            <RowItem icon="information-circle-outline" label="Version" value="1.0.0" colors={colors} last />
          </SettingsCard>

          {/* ── Danger Zone ──────────────────────────────────────────────────── */}
          <SectionLabel title="Account Actions" colors={colors} />
          <SettingsCard colors={colors}>
            <RowItem icon="log-out-outline" label="Sign out" onPress={handleSignOut} colors={colors} danger />
            <RowItem icon="trash-outline" label="Delete Account" onPress={handleDeleteAccount} colors={colors} danger last />
          </SettingsCard>

          <Text style={[styles.footer, { color: colors.textSecondary }]}>
            EarMeOut • You deserve to be heard.
          </Text>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  safe: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center', gap: 12 },
  loadingText: { fontSize: 14 },
  scroll: { paddingHorizontal: 20, paddingTop: 8 },

  header: { alignItems: 'center', paddingVertical: 28 },
  avatarCircle: { width: 80, height: 80, borderRadius: 40, alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  avatarText: { fontSize: 28, fontWeight: '800', color: '#fff' },
  headerName: { fontSize: 17, fontWeight: '700', marginBottom: 4 },
  headerSub: { fontSize: 13 },

  sectionLabel: { fontSize: 11, fontWeight: '700', letterSpacing: 0.8, marginBottom: 6, marginTop: 22, marginLeft: 4 },

  card: { borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },

  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 13, gap: 12 },
  rowIcon: { width: 32, height: 32, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  rowLabel: { flex: 1, fontSize: 15, fontWeight: '500' },
  rowDesc: { fontSize: 12, marginTop: 1 },
  rowRight: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  rowValue: { fontSize: 14 },
  toggle: { transform: [{ scaleX: 0.85 }, { scaleY: 0.85 }] },
  toggleInfo: { flex: 1 },

  // Input row
  inputRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 10, gap: 12 },
  fieldInput: { flex: 1, fontSize: 15, fontWeight: '500', paddingVertical: 4 },

  // Pronouns
  pronounsScroll: { flexShrink: 1 },

  // Chips
  chip: {
    paddingHorizontal: 12, paddingVertical: 6,
    borderRadius: 20, borderWidth: 1,
    borderColor: 'rgba(58,158,143,0.3)',
    marginRight: 6, marginBottom: 6,
  },
  chipText: { fontSize: 12, fontWeight: '600' },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', paddingTop: 4 },

  // Echo style rows
  styleRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 13, gap: 12 },
  styleInfo: { flex: 1 },

  // Segmented control
  segmented: { flexDirection: 'row', borderRadius: 8, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(58,158,143,0.4)' },
  segBtn: { paddingHorizontal: 10, paddingVertical: 6 },
  segText: { fontSize: 12, fontWeight: '600' },

  // Focus & intention
  focusSection: { paddingHorizontal: 14, paddingVertical: 12 },
  intentionSection: { paddingHorizontal: 14, paddingVertical: 12 },
  focusLabel: { fontSize: 12, fontWeight: '600', letterSpacing: 0.4, marginBottom: 8 },
  textArea: {
    borderWidth: StyleSheet.hairlineWidth, borderRadius: 10,
    padding: 10, fontSize: 14, lineHeight: 20, minHeight: 72,
  },

  footer: { textAlign: 'center', fontSize: 12, marginTop: 28, marginBottom: 8 },
});
