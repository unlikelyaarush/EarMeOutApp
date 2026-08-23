import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, StatusBar, ScrollView,
  TextInput, TouchableOpacity, Alert, KeyboardAvoidingView,
  Platform, Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../lib/theme';
import {
  getJournalEntries, saveJournalEntry, deleteJournalEntry,
  getDailyMoods, today,
} from '../lib/storage';

// ── Mood config ────────────────────────────────────────────────────────────────
export const MOODS = [
  { value: 1, label: 'Rough', emoji: '😞', color: '#e57373' },
  { value: 2, label: 'Low',   emoji: '😕', color: '#ffb74d' },
  { value: 3, label: 'Okay',  emoji: '😐', color: '#90a4ae' },
  { value: 4, label: 'Good',  emoji: '🙂', color: '#81c784' },
  { value: 5, label: 'Great', emoji: '😄', color: '#3a9e8f' },
];

// ── 14-day bar chart ───────────────────────────────────────────────────────────
const BAR_COUNT = 14;
const { width: SCREEN_W } = Dimensions.get('window');
const CHART_H = 80;

function MoodChart({ colors }) {
  const [moodMap, setMoodMap] = useState({});

  useEffect(() => { getDailyMoods().then(setMoodMap); }, []);

  const days = Array.from({ length: BAR_COUNT }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (BAR_COUNT - 1 - i));
    return d;
  });

  return (
    <View style={[styles.chartCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <Text style={[styles.chartTitle, { color: colors.text }]}>Last 14 days</Text>
      <View style={styles.chartBars}>
        {days.map((d, i) => {
          const key = d.toISOString().slice(0, 10);
          const mood = moodMap[key];
          const barH = mood ? (mood.value / 5) * CHART_H : 0;
          const barColor = mood ? (MOODS.find(m => m.value === mood.value)?.color ?? colors.teal) : colors.border;
          return (
            <View key={i} style={styles.barCol}>
              <View style={styles.barBg}>
                <View style={[styles.bar, { height: barH, backgroundColor: barColor }]} />
              </View>
              <Text style={[styles.barLabel, { color: colors.textSecondary }]}>
                {d.getDate()}
              </Text>
            </View>
          );
        })}
      </View>
      <Text style={[styles.chartNote, { color: colors.textSecondary }]}>
        Taller is a better day. Blank days are ones you didn't check in — that's okay.
      </Text>
    </View>
  );
}

// ── Mood picker row ────────────────────────────────────────────────────────────
function MoodPicker({ selected, onSelect, colors }) {
  return (
    <View style={styles.moodRow}>
      {MOODS.map(m => {
        const active = selected?.value === m.value;
        return (
          <TouchableOpacity
            key={m.value}
            onPress={() => onSelect(active ? null : m)}
            style={[
              styles.moodBtn,
              { borderColor: active ? m.color : colors.border,
                backgroundColor: active ? m.color + '22' : colors.surface },
            ]}
            activeOpacity={0.75}
          >
            <Text style={styles.moodEmoji}>{m.emoji}</Text>
            <Text style={[styles.moodLabel, { color: active ? m.color : colors.textSecondary }]}>
              {m.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

// ── Entry card ─────────────────────────────────────────────────────────────────
function EntryCard({ entry, onDelete, colors }) {
  const date = new Date(entry.timestamp);
  const dateStr = date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  const timeStr = date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  const mood = entry.mood ? MOODS.find(m => m.value === entry.mood.value) : null;

  return (
    <View style={[styles.entryCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={styles.entryMeta}>
        <View style={styles.entryMetaLeft}>
          {mood && (
            <View style={[styles.moodChip, { backgroundColor: mood.color + '22' }]}>
              <Text style={styles.moodChipEmoji}>{mood.emoji}</Text>
              <Text style={[styles.moodChipText, { color: mood.color }]}>{mood.label}</Text>
            </View>
          )}
        </View>
        <View style={styles.entryMetaRight}>
          <Text style={[styles.entryDate, { color: colors.textSecondary }]}>{dateStr}</Text>
          <Text style={[styles.entryTime, { color: colors.textSecondary }]}>{timeStr}</Text>
        </View>
      </View>
      <Text style={[styles.entryText, { color: colors.text }]}>{entry.text}</Text>
      <TouchableOpacity
        onPress={() =>
          Alert.alert('Delete entry?', 'This cannot be undone.', [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Delete', style: 'destructive', onPress: () => onDelete(entry.id) },
          ])
        }
        style={styles.deleteBtn}
        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
      >
        <Ionicons name="trash-outline" size={16} color={colors.textSecondary} />
      </TouchableOpacity>
    </View>
  );
}

// ── Main Screen ────────────────────────────────────────────────────────────────
export default function JournalScreen() {
  const { dark, colors } = useTheme();
  const [text, setText] = useState('');
  const [mood, setMood] = useState(null);
  const [entries, setEntries] = useState([]);
  const [saving, setSaving] = useState(false);

  const loadEntries = useCallback(async () => {
    setEntries(await getJournalEntries());
  }, []);

  useEffect(() => { loadEntries(); }, [loadEntries]);

  const handleSave = async () => {
    if (!text.trim()) {
      Alert.alert('Nothing to save', 'Write something first.');
      return;
    }
    setSaving(true);
    const next = await saveJournalEntry(text, mood);
    setEntries(next);
    setText('');
    setMood(null);
    setSaving(false);
  };

  const handleDelete = async (id) => {
    const next = await deleteJournalEntry(id);
    setEntries(next);
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <StatusBar barStyle={dark ? 'light-content' : 'dark-content'} />
      <SafeAreaView style={styles.safe}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.flex}
          keyboardVerticalOffset={10}
        >
          <ScrollView
            contentContainerStyle={[styles.scroll, { paddingBottom: 110 }]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {/* Header */}
            <View style={[styles.header, { borderBottomColor: colors.border }]}>
              <View>
                <Text style={[styles.headerTitle, { color: colors.text }]}>Journal</Text>
                <Text style={[styles.headerSub, { color: colors.textSecondary }]}>Private to this device</Text>
              </View>
            </View>

            {/* Write card */}
            <View style={[styles.writeCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <TextInput
                style={[styles.input, { color: colors.text }]}
                placeholder="What's on your mind?"
                placeholderTextColor={colors.textSecondary}
                value={text}
                onChangeText={setText}
                multiline
                textAlignVertical="top"
              />
              <Text style={[styles.moodPrompt, { color: colors.textSecondary }]}>
                How are you feeling?
              </Text>
              <MoodPicker selected={mood} onSelect={setMood} colors={colors} />
              <TouchableOpacity
                style={[styles.saveBtn, { backgroundColor: colors.teal }, saving && { opacity: 0.6 }]}
                onPress={handleSave}
                disabled={saving}
                activeOpacity={0.85}
              >
                <Text style={styles.saveBtnText}>{saving ? 'Saving...' : 'Save entry'}</Text>
              </TouchableOpacity>
            </View>

            {/* 14-day mood chart */}
            <MoodChart colors={colors} />

            {/* Past entries */}
            {entries.length === 0 ? (
              <Text style={[styles.emptyNote, { color: colors.textSecondary }]}>
                No entries yet. Writing a few lines can help you notice how you feel.
              </Text>
            ) : (
              entries.map(entry => (
                <EntryCard
                  key={entry.id}
                  entry={entry}
                  onDelete={handleDelete}
                  colors={colors}
                />
              ))
            )}
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

// ── Styles ─────────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: { flex: 1 },
  safe: { flex: 1 },
  flex: { flex: 1 },
  scroll: { paddingHorizontal: 16, paddingTop: 0 },

  header: {
    paddingHorizontal: 6, paddingVertical: 16,
    borderBottomWidth: StyleSheet.hairlineWidth, marginBottom: 16,
  },
  headerTitle: { fontSize: 26, fontWeight: '800', letterSpacing: 0.3 },
  headerSub: { fontSize: 13, marginTop: 2 },

  // Write card
  writeCard: {
    borderRadius: 16, borderWidth: StyleSheet.hairlineWidth,
    padding: 14, marginBottom: 16,
  },
  input: {
    fontSize: 15, minHeight: 90, lineHeight: 22,
    textAlignVertical: 'top', marginBottom: 12,
  },
  moodPrompt: { fontSize: 12, fontWeight: '600', marginBottom: 8, letterSpacing: 0.3 },
  moodRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 14 },
  moodBtn: {
    flex: 1, alignItems: 'center', paddingVertical: 8,
    marginHorizontal: 3, borderRadius: 12, borderWidth: 1.5,
    gap: 4,
  },
  moodEmoji: { fontSize: 26, lineHeight: 30 },
  moodLabel: { fontSize: 10, fontWeight: '600' },
  moodChipEmoji: { fontSize: 13, lineHeight: 16 },

  saveBtn: {
    borderRadius: 12, paddingVertical: 14,
    alignItems: 'center',
  },
  saveBtnText: { color: '#fff', fontSize: 15, fontWeight: '700' },

  // Chart
  chartCard: {
    borderRadius: 16, borderWidth: StyleSheet.hairlineWidth,
    padding: 14, marginBottom: 16,
  },
  chartTitle: { fontSize: 17, fontWeight: '700', marginBottom: 12 },
  chartBars: { flexDirection: 'row', alignItems: 'flex-end', height: CHART_H + 20, gap: 3 },
  barCol: { flex: 1, alignItems: 'center' },
  barBg: { width: '100%', height: CHART_H, justifyContent: 'flex-end', borderRadius: 4, overflow: 'hidden' },
  bar: { width: '100%', borderRadius: 4, minHeight: 4 },
  barLabel: { fontSize: 9, marginTop: 4 },
  chartNote: { fontSize: 12, lineHeight: 17, marginTop: 8 },

  // Entries
  emptyNote: { textAlign: 'center', fontSize: 14, lineHeight: 20, marginTop: 8 },
  entryCard: {
    borderRadius: 16, borderWidth: StyleSheet.hairlineWidth,
    padding: 14, marginBottom: 12,
  },
  entryMeta: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 },
  entryMetaLeft: { flex: 1 },
  entryMetaRight: { alignItems: 'flex-end' },
  moodChip: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20,
    alignSelf: 'flex-start',
  },
  moodChipText: { fontSize: 11, fontWeight: '700' },
  entryDate: { fontSize: 12 },
  entryTime: { fontSize: 11, marginTop: 1 },
  entryText: { fontSize: 15, lineHeight: 22 },
  deleteBtn: { position: 'absolute', top: 12, right: 12 },
});
