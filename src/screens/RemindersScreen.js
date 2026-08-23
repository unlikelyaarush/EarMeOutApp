import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, StatusBar, ScrollView,
  Switch, TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../lib/theme';
import { getReminderSettings, saveReminderSettings } from '../lib/storage';

function pad(n) { return String(n).padStart(2, '0'); }

function formatTime(hour, minute) {
  const h = hour % 12 || 12;
  const ampm = hour < 12 ? 'AM' : 'PM';
  return `${h}:${pad(minute)} ${ampm}`;
}

// Simple +/- time adjuster (no native picker needed)
function TimeAdjuster({ hour, minute, onChange, colors }) {
  const adjustHour = (delta) => {
    let h = (hour + delta + 24) % 24;
    onChange(h, minute);
  };
  const adjustMinute = (delta) => {
    let m = (minute + delta + 60) % 60;
    onChange(hour, m);
  };

  const btnStyle = [styles.adjBtn, { backgroundColor: colors.tealMuted }];
  const labelStyle = [styles.adjLabel, { color: colors.text }];

  return (
    <View style={styles.adjRow}>
      {/* Hour */}
      <View style={styles.adjUnit}>
        <TouchableOpacity style={btnStyle} onPress={() => adjustHour(1)}>
          <Ionicons name="chevron-up" size={18} color={colors.teal} />
        </TouchableOpacity>
        <Text style={labelStyle}>{pad(hour)}</Text>
        <TouchableOpacity style={btnStyle} onPress={() => adjustHour(-1)}>
          <Ionicons name="chevron-down" size={18} color={colors.teal} />
        </TouchableOpacity>
      </View>

      <Text style={[styles.adjColon, { color: colors.text }]}>:</Text>

      {/* Minute */}
      <View style={styles.adjUnit}>
        <TouchableOpacity style={btnStyle} onPress={() => adjustMinute(5)}>
          <Ionicons name="chevron-up" size={18} color={colors.teal} />
        </TouchableOpacity>
        <Text style={labelStyle}>{pad(minute)}</Text>
        <TouchableOpacity style={btnStyle} onPress={() => adjustMinute(-5)}>
          <Ionicons name="chevron-down" size={18} color={colors.teal} />
        </TouchableOpacity>
      </View>

      {/* AM/PM */}
      <View style={styles.adjUnit}>
        <TouchableOpacity
          style={btnStyle}
          onPress={() => onChange((hour + 12) % 24, minute)}
        >
          <Ionicons name="swap-vertical" size={18} color={colors.teal} />
        </TouchableOpacity>
        <Text style={labelStyle}>{hour < 12 ? 'AM' : 'PM'}</Text>
        <View style={[btnStyle, { opacity: 0 }]} pointerEvents="none">
          <Ionicons name="swap-vertical" size={18} color="transparent" />
        </View>
      </View>
    </View>
  );
}

export default function RemindersScreen() {
  const { dark, colors } = useTheme();
  const [settings, setSettings] = useState({ enabled: false, hour: 20, minute: 0 });
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    getReminderSettings().then(s => { setSettings(s); setLoaded(true); });
  }, []);

  const update = (next) => {
    setSettings(next);
    saveReminderSettings(next);
  };

  if (!loaded) return <View style={[styles.container, { backgroundColor: colors.background }]} />;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <StatusBar barStyle={dark ? 'light-content' : 'dark-content'} />
      <SafeAreaView style={styles.safe}>
        <ScrollView
          contentContainerStyle={[styles.scroll, { paddingBottom: 110 }]}
          showsVerticalScrollIndicator={false}
        >
          {/* Header */}
          <View style={[styles.header, { borderBottomColor: colors.border }]}>
            <View>
              <Text style={[styles.headerTitle, { color: colors.text }]}>Reminders</Text>
              <Text style={[styles.headerSub, { color: colors.textSecondary }]}>
                A gentle nudge, if you want one
              </Text>
            </View>
          </View>

          {/* Main card */}
          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            {/* Toggle row */}
            <View style={[styles.row, { borderBottomColor: colors.border }]}>
              <View style={styles.rowText}>
                <Text style={[styles.rowTitle, { color: colors.text }]}>Daily reminder</Text>
                <Text style={[styles.rowSub, { color: colors.textSecondary }]}>
                  A single, quiet notification once a day.
                </Text>
              </View>
              <Switch
                value={settings.enabled}
                onValueChange={(v) => update({ ...settings, enabled: v })}
                trackColor={{ false: colors.border, true: colors.teal }}
                thumbColor="#fff"
              />
            </View>

            {/* Time picker row */}
            <View style={styles.timeSection}>
              <View style={styles.timeLabelRow}>
                <View>
                  <Text style={[styles.rowTitle, { color: colors.text }]}>Time</Text>
                  <Text style={[styles.rowSub, { color: colors.textSecondary }]}>
                    When you'd like to be reminded.
                  </Text>
                </View>
                <View style={styles.timePill}>
                  <Ionicons name="time-outline" size={14} color={colors.teal} />
                  <Text style={[styles.timePillText, { color: colors.teal }]}>
                    {formatTime(settings.hour, settings.minute)}
                  </Text>
                </View>
              </View>

              {settings.enabled && (
                <TimeAdjuster
                  hour={settings.hour}
                  minute={settings.minute}
                  onChange={(h, m) => update({ ...settings, hour: h, minute: m })}
                  colors={colors}
                />
              )}
            </View>
          </View>

          {/* Privacy note */}
          <Text style={[styles.note, { color: colors.textSecondary }]}>
            Reminders are scheduled entirely on your device. Nothing is sent to a server,
            and there are no streaks or pressure — skip any day you like.
          </Text>

          {/* Info card */}
          <View style={[styles.infoCard, { backgroundColor: colors.tealMuted, borderColor: colors.teal + '33' }]}>
            <Ionicons name="information-circle-outline" size={18} color={colors.teal} />
            <Text style={[styles.infoText, { color: colors.teal }]}>
              Notification scheduling is available in the full release build. Your time preference is saved.
            </Text>
          </View>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  safe: { flex: 1 },
  scroll: { paddingHorizontal: 16 },

  header: {
    paddingHorizontal: 6, paddingVertical: 16,
    borderBottomWidth: StyleSheet.hairlineWidth, marginBottom: 16,
  },
  headerTitle: { fontSize: 26, fontWeight: '800', letterSpacing: 0.3 },
  headerSub: { fontSize: 13, marginTop: 2 },

  card: {
    borderRadius: 16, borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden', marginBottom: 16,
  },
  row: {
    flexDirection: 'row', alignItems: 'center',
    padding: 16, gap: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  rowText: { flex: 1 },
  rowTitle: { fontSize: 16, fontWeight: '600', marginBottom: 3 },
  rowSub: { fontSize: 13, lineHeight: 18 },

  timeSection: { padding: 16 },
  timeLabelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  timePill: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  timePillText: { fontSize: 15, fontWeight: '700' },

  // Adjuster
  adjRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 16 },
  adjUnit: { alignItems: 'center', gap: 8 },
  adjBtn: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  adjLabel: { fontSize: 28, fontWeight: '700', minWidth: 44, textAlign: 'center' },
  adjColon: { fontSize: 28, fontWeight: '700', marginBottom: 4 },

  note: { fontSize: 13, lineHeight: 20, textAlign: 'center', marginBottom: 16, paddingHorizontal: 8 },

  infoCard: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 10,
    borderRadius: 12, borderWidth: 1, padding: 14,
  },
  infoText: { flex: 1, fontSize: 13, lineHeight: 19 },
});
