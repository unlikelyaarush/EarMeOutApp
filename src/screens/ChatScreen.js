import React, { useState, useRef, useCallback, useEffect } from 'react';
import {
  View, Text, StyleSheet, StatusBar, FlatList,
  TextInput, TouchableOpacity, KeyboardAvoidingView,
  Platform, ActivityIndicator, Keyboard, Image,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../lib/theme';
import { supabase } from '../lib/supabase';

const ECHO_AVATAR = 'https://earmeout.org/earmeout-bot.png';

const API_URL = 'https://earmeout.org/message';

// Simple unique id generator
let _msgId = 0;
const uid = () => `msg_${Date.now()}_${++_msgId}`;

// ── Message bubble ─────────────────────────────────────────────────────────────
function Bubble({ msg, colors }) {
  const isUser = msg.role === 'user';
  return (
    <View style={[styles.bubbleRow, isUser && styles.bubbleRowUser]}>
      {!isUser && (
        <Image
          source={{ uri: ECHO_AVATAR }}
          style={styles.avatar}
          defaultSource={require('../../assets/icon.png')}
        />
      )}
      <View
        style={[
          styles.bubble,
          isUser
            ? { backgroundColor: colors.teal }
            : { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: StyleSheet.hairlineWidth },
        ]}
      >
        {msg.loading ? (
          <View style={styles.typingDots}>
            <View style={[styles.dot, { backgroundColor: colors.teal }]} />
            <View style={[styles.dot, { backgroundColor: colors.teal }]} />
            <View style={[styles.dot, { backgroundColor: colors.teal }]} />
          </View>
        ) : (
          <Text style={[styles.bubbleText, { color: isUser ? '#fff' : colors.text }]}>
            {msg.text}
          </Text>
        )}
      </View>
    </View>
  );
}

const CONVERSATIONS_URL = 'https://earmeout.org/conversations';

// Gets a guaranteed-fresh access token. Supabase auto-refreshes internally;
// calling getSession() after the client is initialized always returns a valid token.
async function getFreshToken() {
  // First try refreshSession for a brand-new token
  const { data: refreshed } = await supabase.auth.refreshSession();
  if (refreshed?.session?.access_token) return refreshed.session.access_token;
  // Fall back to cached session
  const { data } = await supabase.auth.getSession();
  return data?.session?.access_token ?? null;
}

const STORED_ERROR_PREFIXES = [
  'Sorry, I encountered an error',
  'Sorry, there was an issue with the AI model',
  'The AI service is currently busy',
  'The AI service is not configured',
];

function isStoredErrorMessage(text) {
  return STORED_ERROR_PREFIXES.some(prefix => String(text || '').startsWith(prefix));
}

// Stored assistant messages keep their [CRISIS]/[SPLIT] markers, so saved history
// has to be expanded into separate bubbles the same way live replies are.
function mapHistory(history) {
  const out = [];
  (history || []).forEach((m, i) => {
    const content = m.content ?? '';
    if (m.role !== 'assistant') {
      out.push({ id: `hist_${i}`, role: 'user', text: content, loading: false });
      return;
    }
    const cleaned = content.startsWith('[CRISIS]')
      ? content.replace('[CRISIS]', '').trim()
      : content;
    if (isStoredErrorMessage(cleaned)) return;
    const parts = cleaned.split('[SPLIT]').map(p => p.trim()).filter(Boolean);
    parts.forEach((part, j) => {
      out.push({ id: `hist_${i}_${j}`, role: 'assistant', text: part, loading: false });
    });
  });
  return out;
}

// Loads stored messages for a conversation. Reads Supabase directly first, then
// falls back to the API — the Authorization header gets stripped in transit, so
// the token is also passed as a query param.
async function loadHistory(convId) {
  const { data, error } = await supabase
    .from('conversations')
    .select('history')
    .eq('id', convId)
    .single();

  if (!error && data?.history?.length) {
    console.log('[Chat] restored from Supabase:', data.history.length, 'messages');
    return mapHistory(data.history);
  }
  if (error) console.log('[Chat] Supabase read failed:', error.message, '— trying API');

  const token = await getFreshToken();
  if (!token) return null;

  try {
    const res = await fetch(`${CONVERSATIONS_URL}?token=${encodeURIComponent(token)}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      console.log('[Chat] conversations fetch failed:', res.status);
      return null;
    }
    const json = await res.json();
    const conv = (json.conversations || []).find(c => c.id === convId);
    console.log('[Chat] restored from API:', conv?.history?.length ?? 0, 'messages');
    return conv?.history?.length ? mapHistory(conv.history) : null;
  } catch (e) {
    console.log('[Chat] conversations fetch threw:', e.message);
    return null;
  }
}

// ── Main screen ────────────────────────────────────────────────────────────────
export default function ChatScreen({ navigation }) {
  const { dark, colors } = useTheme();
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(true);
  const conversationIdRef = useRef(null);
  const listRef = useRef(null);
  const tokenRef = useRef(null);
  const userIdRef = useRef(null);
  const storageKeyRef = useRef(null); // "app_conv_<userId>"

  // Load token + restore conversation — tries Supabase profile first (cross-device),
  // falls back to AsyncStorage (device-local) if the column isn't there yet.
  useEffect(() => {
    const init = async () => {
      // Get the current session for userId — Supabase client handles auth internally
      const { data } = await supabase.auth.getSession();
      let userId = data?.session?.user?.id ?? null;

      // If no session yet, wait briefly for Supabase to restore from AsyncStorage then retry
      if (!userId) {
        await new Promise(r => setTimeout(r, 800));
        const { data: retried } = await supabase.auth.getSession();
        userId = retried?.session?.user?.id ?? null;
      }

      userIdRef.current = userId;
      // tokenRef is populated fresh right before each API call (see getFreshToken helper)

      if (userIdRef.current) {
        storageKeyRef.current = `app_conv_${userIdRef.current}`;

        // 1. Try Supabase profile (cross-device / reinstall source of truth)
        let savedConvId = null;
        try {
          const { data: profile, error: profileErr } = await supabase
            .from('profiles')
            .select('app_conversation_id')
            .eq('id', userIdRef.current)
            .single();
          savedConvId = profile?.app_conversation_id ?? null;
          if (profileErr) console.log('[Chat] profile read error:', profileErr.message);
          else console.log('[Chat] profile app_conversation_id:', savedConvId);
        } catch (e) {
          console.log('[Chat] profile fetch threw:', e.message);
        }

        // 2. Fall back to AsyncStorage if profile doesn't have it yet
        if (!savedConvId) {
          savedConvId = await AsyncStorage.getItem(storageKeyRef.current).catch(() => null);
          if (savedConvId) console.log('[Chat] using AsyncStorage fallback ID:', savedConvId);
        }

        // 3. If we have a saved ID, restore history
        if (savedConvId) {
          conversationIdRef.current = savedConvId;
          console.log('[Chat] restoring conversation:', savedConvId);
          const restored = await loadHistory(savedConvId);
          if (restored?.length) setMessages(restored);
        } else {
          console.log('[Chat] no saved conversation ID found — fresh start');
        }
      }

      setHistoryLoading(false);
    };

    init();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      tokenRef.current = session?.access_token ?? null;
    });

    return () => subscription.unsubscribe();
  }, []);

  const scrollToBottom = useCallback(() => {
    setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 80);
  }, []);

  const send = async () => {
    const text = input.trim();
    if (!text || sending) return;

    Keyboard.dismiss();
    setInput('');
    setSending(true);

    const userMsg = { id: uid(), role: 'user', text };
    const loadingMsg = { id: uid(), role: 'assistant', text: '', loading: true };

    setMessages(prev => [...prev, userMsg, loadingMsg]);
    scrollToBottom();

    try {
      // Always get a fresh token for each message send
      const token = await getFreshToken();
      tokenRef.current = token;
      console.log('[Chat] sending with token:', !!token);

      const res = await fetch(API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          message: text,
          conversationId: conversationIdRef.current,
          ...(token ? { token } : {}),
        }),
      });

      const data = await res.json();

      if (!res.ok || data.error) {
        throw new Error(data.error ?? `HTTP ${res.status}`);
      }

      // Persist conversation ID so history survives reinstalls / device switches
      if (data.conversationId) {
        const isNew = conversationIdRef.current !== data.conversationId;
        conversationIdRef.current = data.conversationId;
        if (isNew && storageKeyRef.current) {
          // AsyncStorage — device-local cache (cleared on reinstall)
          AsyncStorage.setItem(storageKeyRef.current, data.conversationId).catch(() => {});

          // Supabase profiles — cross-device / reinstall source of truth
          if (userIdRef.current) {
            const saveConvId = async () => {
              // Safe update — only touches app_conversation_id on existing rows
              const { error } = await supabase.from('profiles')
                .update({
                  app_conversation_id: data.conversationId,
                  updated_at: new Date().toISOString(),
                })
                .eq('id', userIdRef.current);

              if (error) {
                console.log('[Chat] profile update failed, will try insert:', error.message);
                // Profile row may not exist yet — create a minimal one
                const { error: insertErr } = await supabase.from('profiles').insert({
                  id: userIdRef.current,
                  app_conversation_id: data.conversationId,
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
                if (insertErr) console.log('[Chat] profile insert also failed:', insertErr.message);
                else console.log('[Chat] profile row created with conversation ID');
              } else {
                console.log('[Chat] conversation ID saved to profile');
              }
            };
            saveConvId();
          }
        }
      }

      let raw = data.message ?? data.reply ?? '';

      // Strip [CRISIS] prefix (same as website)
      if (raw.startsWith('[CRISIS]')) {
        raw = raw.replace('[CRISIS]', '').trim();
      }

      // Split on [SPLIT] markers into multiple bubbles
      const parts = raw.split('[SPLIT]').map(p => p.trim()).filter(Boolean);
      if (parts.length === 0) parts.push('(No response)');

      // Replace the loading bubble with the first part
      setMessages(prev =>
        prev.map(m => m.id === loadingMsg.id
          ? { ...m, text: parts[0], loading: false }
          : m
        )
      );
      scrollToBottom();

      // Append any additional parts with natural delays
      for (let i = 1; i < parts.length; i++) {
        await new Promise(r => setTimeout(r, 800 + Math.random() * 700));
        setMessages(prev => [
          ...prev,
          { id: uid(), role: 'assistant', text: parts[i], loading: false },
        ]);
        scrollToBottom();
      }
    } catch (err) {
      console.error('Chat error:', err.message);
      setMessages(prev =>
        prev.map(m => m.id === loadingMsg.id
          ? { ...m, text: `Error: ${err.message}`, loading: false }
          : m
        )
      );
    } finally {
      setSending(false);
      scrollToBottom();
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <StatusBar barStyle={dark ? 'light-content' : 'dark-content'} />
      <SafeAreaView style={styles.safe}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.flex}
          keyboardVerticalOffset={0}
        >
          {/* Header */}
          <View style={[styles.header, { borderBottomColor: colors.border }]}>
            <TouchableOpacity
              onPress={() => navigation.navigate('Journal')}
              style={styles.backBtn}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            >
              <Ionicons name="arrow-back" size={24} color={colors.text} />
            </TouchableOpacity>
            <View style={styles.headerCenter}>
              <Image
                source={{ uri: ECHO_AVATAR }}
                style={[styles.headerAvatar, { borderColor: colors.teal }]}
                defaultSource={require('../../assets/icon.png')}
              />
              <Text style={[styles.headerTitle, { color: colors.text }]}>Echo</Text>
              <Text style={[styles.headerSub, { color: colors.textSecondary }]}>
                Your supportive listener
              </Text>
            </View>
            <View style={styles.headerSpacer} />
          </View>

          {/* Messages */}
          {historyLoading ? (
            <View style={styles.emptyState}>
              <ActivityIndicator color={colors.teal} size="large" />
            </View>
          ) : messages.length === 0 ? (
            <View style={styles.emptyState}>
              <Image
                source={{ uri: ECHO_AVATAR }}
                style={[styles.emptyAvatar, { borderColor: colors.teal }]}
                defaultSource={require('../../assets/icon.png')}
              />
              <Text style={[styles.emptyTitle, { color: colors.text }]}>Hi there! I'm Echo 👋</Text>
              <Text style={[styles.emptyBody, { color: colors.textSecondary }]}>
                I'm here to listen and support you. Share whatever's on your mind — there's no judgment here, just understanding.
              </Text>
              <View style={[styles.suggestionBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <Text style={[styles.suggestionTitle, { color: colors.teal }]}>We can talk about:</Text>
                {[
                  "How you're feeling today",
                  'Things that are worrying you',
                  'Stress management techniques',
                  'Building healthy coping strategies',
                ].map((s, i) => (
                  <View key={i} style={styles.suggestionItem}>
                    <View style={[styles.suggestionDot, { backgroundColor: colors.teal }]} />
                    <Text style={[styles.suggestionText, { color: colors.textSecondary }]}>{s}</Text>
                  </View>
                ))}
              </View>
            </View>
          ) : messages.length > 0 ? (
            <FlatList
              ref={listRef}
              data={messages}
              keyExtractor={m => m.id}
              renderItem={({ item }) => <Bubble msg={item} colors={colors} />}
              contentContainerStyle={styles.messageList}
              showsVerticalScrollIndicator={false}
              onContentSizeChange={scrollToBottom}
            />
          ) : null}

          {/* Input bar */}
          <View style={[styles.inputBar, { backgroundColor: colors.background, borderTopColor: colors.border }]}>
            <TextInput
              style={[styles.input, { backgroundColor: colors.surface, color: colors.text, borderColor: colors.border }]}
              placeholder="Type a message…"
              placeholderTextColor={colors.textSecondary}
              value={input}
              onChangeText={setInput}
              multiline
              maxLength={2000}
              returnKeyType="send"
              onSubmitEditing={send}
              blurOnSubmit={false}
            />
            <TouchableOpacity
              onPress={send}
              disabled={!input.trim() || sending}
              style={[
                styles.sendBtn,
                { backgroundColor: input.trim() && !sending ? colors.teal : colors.surface },
              ]}
              activeOpacity={0.8}
            >
              <Ionicons
                name="send"
                size={18}
                color={input.trim() && !sending ? '#fff' : colors.textSecondary}
              />
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  safe: { flex: 1 },
  flex: { flex: 1 },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  backBtn: { width: 36, alignItems: 'flex-start' },
  headerCenter: { flex: 1, alignItems: 'center', gap: 4 },
  headerAvatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 2,
    marginBottom: 2,
  },
  headerTitle: { fontSize: 16, fontWeight: '800' },
  headerSub: { fontSize: 11, marginTop: 0 },
  headerSpacer: { width: 36 },

  // Empty / welcome state
  emptyState: {
    flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32,
  },
  emptyAvatar: {
    width: 88, height: 88, borderRadius: 44, marginBottom: 20, borderWidth: 3,
  },
  emptyTitle: { fontSize: 22, fontWeight: '800', textAlign: 'center', marginBottom: 10 },
  emptyBody: { fontSize: 14, textAlign: 'center', lineHeight: 21, marginBottom: 24 },
  suggestionBox: {
    width: '100%', borderRadius: 16, padding: 16,
    borderWidth: StyleSheet.hairlineWidth,
  },
  suggestionTitle: { fontSize: 12, fontWeight: '700', marginBottom: 10, letterSpacing: 0.4 },
  suggestionItem: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  suggestionDot: { width: 5, height: 5, borderRadius: 2.5 },
  suggestionText: { fontSize: 14, flex: 1 },

  // Messages
  messageList: { padding: 16, gap: 12 },
  bubbleRow: {
    flexDirection: 'row', alignItems: 'flex-end', gap: 8, marginBottom: 4,
  },
  bubbleRowUser: { flexDirection: 'row-reverse' },
  avatar: {
    width: 30, height: 30, borderRadius: 15,
  },
  bubble: {
    maxWidth: '78%', borderRadius: 18, paddingHorizontal: 14, paddingVertical: 10,
    minHeight: 38, justifyContent: 'center',
  },
  bubbleText: { fontSize: 15, lineHeight: 22 },

  // Typing indicator dots
  typingDots: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    paddingHorizontal: 2, paddingVertical: 4,
  },
  dot: {
    width: 7, height: 7, borderRadius: 3.5,
    opacity: 0.7,
  },

  // Input bar
  inputBar: {
    flexDirection: 'row', alignItems: 'flex-end',
    paddingHorizontal: 12, paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth, gap: 10,
  },
  input: {
    flex: 1, borderRadius: 22, borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 16, paddingVertical: 10,
    fontSize: 15, maxHeight: 120,
  },
  sendBtn: {
    width: 42, height: 42, borderRadius: 21,
    alignItems: 'center', justifyContent: 'center',
  },
});
