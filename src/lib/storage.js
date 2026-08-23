import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from './supabase';

// ── Helpers ────────────────────────────────────────────────────────────────────
export const today = () => new Date().toISOString().slice(0, 10);

async function getUserId() {
  const { data } = await supabase.auth.getSession();
  return data?.session?.user?.id ?? null;
}

// ── Journal entries ────────────────────────────────────────────────────────────
export async function getJournalEntries() {
  const userId = await getUserId();
  if (!userId) return [];

  const { data, error } = await supabase
    .from('journal_entries')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) { console.error('getJournalEntries:', error); return []; }

  // Normalise to the shape the UI expects
  return (data ?? []).map(row => ({
    id: row.id,
    text: row.text,
    mood: row.mood_value ? { value: row.mood_value, label: row.mood_label } : null,
    timestamp: row.created_at,
  }));
}

export async function saveJournalEntry(text, mood) {
  const userId = await getUserId();
  if (!userId) return [];

  const { error } = await supabase.from('journal_entries').insert({
    user_id: userId,
    text: text.trim(),
    mood_value: mood?.value ?? null,
    mood_label: mood?.label ?? null,
  });

  if (error) console.error('saveJournalEntry:', error);
  return getJournalEntries();
}

export async function deleteJournalEntry(id) {
  const userId = await getUserId();
  if (!userId) return [];

  const { error } = await supabase
    .from('journal_entries')
    .delete()
    .eq('id', id)
    .eq('user_id', userId);

  if (error) console.error('deleteJournalEntry:', error);
  return getJournalEntries();
}

// ── Daily moods ────────────────────────────────────────────────────────────────
export async function getDailyMoods() {
  const userId = await getUserId();
  if (!userId) return {};

  const since = new Date();
  since.setDate(since.getDate() - 14);

  const { data, error } = await supabase
    .from('daily_moods')
    .select('date, mood_value, mood_label')
    .eq('user_id', userId)
    .gte('date', since.toISOString().slice(0, 10));

  if (error) { console.error('getDailyMoods:', error); return {}; }

  const map = {};
  (data ?? []).forEach(row => {
    map[row.date] = { value: row.mood_value, label: row.mood_label };
  });
  return map;
}

export async function logDailyMood(mood) {
  const userId = await getUserId();
  if (!userId) return;

  const { error } = await supabase.from('daily_moods').upsert(
    {
      user_id: userId,
      date: today(),
      mood_value: mood.value,
      mood_label: mood.label,
    },
    { onConflict: 'user_id,date' }
  );

  if (error) console.error('logDailyMood:', error);
}

export async function getTodayMood() {
  const userId = await getUserId();
  if (!userId) return null;

  const { data, error } = await supabase
    .from('daily_moods')
    .select('mood_value, mood_label')
    .eq('user_id', userId)
    .eq('date', today())
    .maybeSingle();

  if (error) { console.error('getTodayMood:', error); return null; }
  return data ? { value: data.mood_value, label: data.mood_label } : null;
}

// ── User preferences ───────────────────────────────────────────────────────────
const DEFAULT_PREFS = {
  soundEnabled: true,
  hapticsEnabled: true,
  notificationsEnabled: false,
  reminderHour: 20,
  reminderMinute: 0,
};

export async function getUserPreferences() {
  const userId = await getUserId();
  if (!userId) return DEFAULT_PREFS;

  const { data, error } = await supabase
    .from('user_preferences')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) { console.error('getUserPreferences:', error); return DEFAULT_PREFS; }
  if (!data) return DEFAULT_PREFS;

  return {
    soundEnabled: data.sound_enabled,
    hapticsEnabled: data.haptics_enabled,
    notificationsEnabled: data.notifications_enabled,
    reminderHour: data.reminder_hour,
    reminderMinute: data.reminder_minute,
  };
}

export async function saveUserPreferences(prefs) {
  const userId = await getUserId();
  if (!userId) return;

  const { error } = await supabase.from('user_preferences').upsert(
    {
      user_id: userId,
      sound_enabled: prefs.soundEnabled,
      haptics_enabled: prefs.hapticsEnabled,
      notifications_enabled: prefs.notificationsEnabled,
      reminder_hour: prefs.reminderHour ?? prefs.reminderHour,
      reminder_minute: prefs.reminderMinute ?? prefs.reminderMinute,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' }
  );

  if (error) console.error('saveUserPreferences:', error);
}

// ── Onboarding ─────────────────────────────────────────────────────────────────
export async function isOnboardingComplete() {
  const userId = await getUserId();
  if (!userId) return false;

  const { data, error } = await supabase
    .from('user_preferences')
    .select('onboarding_complete')
    .eq('user_id', userId)
    .maybeSingle();

  if (error || !data) return false;
  return data.onboarding_complete === true;
}

// ── Reminder settings (maps to user_preferences) ──────────────────────────────
export async function getReminderSettings() {
  const prefs = await getUserPreferences();
  return {
    enabled: prefs.notificationsEnabled,
    hour: prefs.reminderHour,
    minute: prefs.reminderMinute,
  };
}

export async function saveReminderSettings(settings) {
  const userId = await getUserId();
  if (!userId) return;

  const { error } = await supabase.from('user_preferences').upsert(
    {
      user_id: userId,
      notifications_enabled: settings.enabled,
      reminder_hour: settings.hour,
      reminder_minute: settings.minute,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' }
  );

  if (error) console.error('saveReminderSettings:', error);
}
