import React, { useState } from 'react';
import {
  View, Text, StyleSheet, Modal, TouchableOpacity,
  TouchableWithoutFeedback,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../lib/theme';
import { logDailyMood } from '../lib/storage';
import { MOODS } from '../screens/JournalScreen';

export default function DailyMoodModal({ visible, onDismiss }) {
  const { dark, colors } = useTheme();
  const [selected, setSelected] = useState(null);
  const [done, setDone] = useState(false);

  const handleSelect = async (mood) => {
    setSelected(mood);
    await logDailyMood(mood);
    setDone(true);
    setTimeout(() => {
      setDone(false);
      setSelected(null);
      onDismiss();
    }, 1200);
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onDismiss}
    >
      <TouchableWithoutFeedback onPress={onDismiss}>
        <View style={styles.backdrop}>
          <TouchableWithoutFeedback>
            <View style={[styles.sheet, { backgroundColor: colors.background, borderColor: colors.border }]}>
              {done ? (
                <View style={styles.doneState}>
                  <Ionicons name="checkmark-circle" size={52} color={colors.teal} />
                  <Text style={[styles.doneText, { color: colors.text }]}>Logged!</Text>
                </View>
              ) : (
                <>
                  <Text style={[styles.title, { color: colors.text }]}>
                    How are you feeling today?
                  </Text>
                  <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
                    One tap. You can change it any time in your journal.
                  </Text>

                  <View style={styles.moodGrid}>
                    {MOODS.map(m => {
                      const active = selected?.value === m.value;
                      return (
                        <TouchableOpacity
                          key={m.value}
                          onPress={() => handleSelect(m)}
                          style={[
                            styles.moodBtn,
                            { borderColor: active ? m.color : colors.border,
                              backgroundColor: active ? m.color + '20' : colors.surface },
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

                  <TouchableOpacity onPress={onDismiss} style={styles.skipBtn}>
                    <Text style={[styles.skipText, { color: colors.textSecondary }]}>Skip for now</Text>
                  </TouchableOpacity>
                </>
              )}
            </View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: 28, borderTopRightRadius: 28,
    borderTopWidth: StyleSheet.hairlineWidth,
    padding: 28, paddingBottom: 48,
  },
  title: { fontSize: 22, fontWeight: '800', marginBottom: 8, textAlign: 'center' },
  subtitle: { fontSize: 14, textAlign: 'center', lineHeight: 20, marginBottom: 28 },

  moodGrid: { flexDirection: 'row', justifyContent: 'space-between', gap: 8, marginBottom: 24 },
  moodBtn: {
    flex: 1, alignItems: 'center', paddingVertical: 14,
    borderRadius: 16, borderWidth: 1.5, gap: 6,
  },
  moodEmoji: { fontSize: 36, lineHeight: 40 },
  moodLabel: { fontSize: 11, fontWeight: '700' },

  skipBtn: { alignItems: 'center', paddingVertical: 8 },
  skipText: { fontSize: 14 },

  doneState: { alignItems: 'center', paddingVertical: 24, gap: 12 },
  doneText: { fontSize: 20, fontWeight: '800' },
});
