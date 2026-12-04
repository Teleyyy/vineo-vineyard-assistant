import { useState, useRef, useCallback } from 'react';
import {
  View, Text, TextInput, Pressable, StyleSheet, ScrollView,
  Image, ActivityIndicator, KeyboardAvoidingView, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Colors } from '../../constants/colors';
import { VineyardProfile, DiseaseRisk } from '../../types';
import { sendAskMessage, ChatMessage } from '../../services/askAI';
import { currentBBCHLabel } from '../../services/weeklyTasks';
import { getRecentEntriesForContext } from '../../hooks/useLog';

const SUGGESTIONS = [
  'Czy moja winorośl rozwija się normalnie o tej porze roku?',
  'Na co powinienem zwracać uwagę na tym etapie wzrostu?',
  'Jak sprawdzić czy pH gleby wpływa na winogrona?',
  'Moje owoce są małe — co może być przyczyną?',
  'Mogę wysłać zdjęcie butelki wina, żeby ją zidentyfikować?',
];

function MessageBubble({ msg }: { msg: ChatMessage }) {
  const isUser = msg.role === 'user';
  return (
    <View style={[styles.bubbleRow, isUser && styles.bubbleRowUser]}>
      {!isUser && (
        <View style={styles.aiBadge}>
          <Ionicons name="leaf" size={13} color={Colors.textInverse} />
        </View>
      )}
      <View style={[styles.bubble, isUser ? styles.bubbleUser : styles.bubbleAI]}>
        {msg.imageUri && (
          <Image source={{ uri: msg.imageUri }} style={styles.bubbleImage} resizeMode="cover" />
        )}
        <Text style={[styles.bubbleText, isUser && styles.bubbleTextUser]}>
          {msg.text}
        </Text>
      </View>
    </View>
  );
}

function TypingIndicator() {
  return (
    <View style={styles.bubbleRow}>
      <View style={styles.aiBadge}>
        <Ionicons name="leaf" size={13} color={Colors.textInverse} />
      </View>
      <View style={[styles.bubble, styles.bubbleAI, styles.typingBubble]}>
        <ActivityIndicator size="small" color={Colors.textTertiary} />
        <Text style={styles.typingText}>Myślę…</Text>
      </View>
    </View>
  );
}

export default function AskScreen() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput]       = useState('');
  const [pendingImage, setPendingImage] = useState<string | null>(null);
  const [loading, setLoading]   = useState(false);
  const [profile,      setProfile]      = useState<VineyardProfile | null>(null);
  const [diseases,     setDiseases]     = useState<DiseaseRisk[]>([]);
  const [alerts,       setAlerts]       = useState<string[]>([]);
  const [bbchOverride, setBBCHOverride] = useState<number | null>(null);
  const scrollRef = useRef<ScrollView>(null);

  useFocusEffect(useCallback(() => {
    AsyncStorage.multiGet(['vineyard_profile', 'bbch_override']).then(async ([[, profileRaw], [, bbchRaw]]) => {
      if (!profileRaw) return;
      const prof: VineyardProfile = JSON.parse(profileRaw);
      setProfile(prof);
      setBBCHOverride(bbchRaw ? parseInt(bbchRaw) : null);
      if (prof.coords) {
        const key = `weather_cache_${prof.coords.lat.toFixed(3)}_${prof.coords.lon.toFixed(3)}`;
        const cached = await AsyncStorage.getItem(key);
        if (cached) {
          const parsed = JSON.parse(cached);
          setDiseases(parsed.data?.diseases ?? []);
          setAlerts(parsed.data?.alerts ?? []);
        }
      }
    });
  }, []));

  const pickImage = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'], quality: 0.8, allowsEditing: true,
    });
    if (!res.canceled && res.assets[0]) setPendingImage(res.assets[0].uri);
  };

  const takePhoto = async () => {
    const res = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'], quality: 0.8,
    });
    if (!res.canceled && res.assets[0]) setPendingImage(res.assets[0].uri);
  };

  const handleSend = useCallback(async (text?: string) => {
    const msg = (text ?? input).trim();
    if (!msg && !pendingImage) return;

    const userMsg: ChatMessage = {
      id:        `u_${Date.now()}`,
      role:      'user',
      text:      msg || '(photo)',
      imageUri:  pendingImage ?? undefined,
      timestamp: Date.now(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setPendingImage(null);
    setLoading(true);
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);

    try {
      const logCtx = await getRecentEntriesForContext(21);
      const reply = await sendAskMessage(
        msg, messages, profile, diseases, alerts, pendingImage ?? undefined, logCtx, bbchOverride
      );
      const aiMsg: ChatMessage = {
        id:        `a_${Date.now()}`,
        role:      'assistant',
        text:      reply,
        timestamp: Date.now(),
      };
      setMessages((prev) => [...prev, aiMsg]);
    } catch (e: any) {
      const errMsg: ChatMessage = {
        id:        `e_${Date.now()}`,
        role:      'assistant',
        text:      `Przepraszam, nie udało mi się przetworzyć tego zapytania. ${e?.message ?? ''}`,
        timestamp: Date.now(),
      };
      setMessages((prev) => [...prev, errMsg]);
    } finally {
      setLoading(false);
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 150);
    }
  }, [input, pendingImage, messages, profile, diseases, alerts]);

  const bbchLabel = currentBBCHLabel();

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Zapytaj Vineo</Text>
        <Text style={styles.headerSub}>
          {profile ? `${profile.name} · ${bbchLabel}` : bbchLabel}
        </Text>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={0}
      >
        {/* Messages */}
        <ScrollView
          ref={scrollRef}
          style={styles.messages}
          contentContainerStyle={styles.messagesContent}
          showsVerticalScrollIndicator={false}
          onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: false })}
        >
          {messages.length === 0 && (
            <View style={styles.emptyState}>
              <View style={styles.emptyIcon}>
                <Ionicons name="chatbubble-ellipses-outline" size={32} color={Colors.wine} />
              </View>
              <Text style={styles.emptyTitle}>Twój asystent winnicy</Text>
              <Text style={styles.emptyText}>
                Zapytaj o cokolwiek — zdrowie winorośli, winifikację, rozpoznawanie chorób, układ winnicy, lub wyślij zdjęcie do analizy.
              </Text>
              <View style={styles.contextNote}>
                <Ionicons name="location-outline" size={12} color={Colors.textTertiary} />
                <Text style={styles.contextNoteText}>
                  Domyślnie odpowiadam w kontekście Twojej winnicy: lokalizacja, odmiany, gleba, pogoda, dziennik. Chcesz odpowiedzi ogólnej lub dla innej winnicy? Zaznacz to w pytaniu.
                </Text>
              </View>
              <View style={styles.suggestions}>
                {SUGGESTIONS.map((s, i) => (
                  <Pressable key={i} style={styles.suggestion} onPress={() => handleSend(s)}>
                    <Text style={styles.suggestionText}>{s}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          )}

          {messages.map((m) => <MessageBubble key={m.id} msg={m} />)}
          {loading && <TypingIndicator />}
        </ScrollView>

        {/* Pending image preview */}
        {pendingImage && (
          <View style={styles.imagePreview}>
            <Image source={{ uri: pendingImage }} style={styles.imageThumb} resizeMode="cover" />
            <Text style={styles.imagePreviewLabel}>Zdjęcie dołączone</Text>
            <Pressable onPress={() => setPendingImage(null)} style={styles.imageRemove}>
              <Ionicons name="close-circle" size={20} color={Colors.danger} />
            </Pressable>
          </View>
        )}

        {/* Input bar */}
        <View style={styles.inputBar}>
          <Pressable style={styles.attachBtn} onPress={pickImage}>
            <Ionicons name="images-outline" size={22} color={Colors.textSecondary} />
          </Pressable>
          <Pressable style={styles.attachBtn} onPress={takePhoto}>
            <Ionicons name="camera-outline" size={22} color={Colors.textSecondary} />
          </Pressable>
          <TextInput
            style={styles.input}
            value={input}
            onChangeText={setInput}
            placeholder="Zapytaj o swoją winnicę…"
            placeholderTextColor={Colors.textTertiary}
            multiline
            maxLength={500}
            returnKeyType="send"
            onSubmitEditing={() => handleSend()}
          />
          <Pressable
            style={[styles.sendBtn, (!input.trim() && !pendingImage) && styles.sendBtnDisabled]}
            onPress={() => handleSend()}
            disabled={loading || (!input.trim() && !pendingImage)}
          >
            <Ionicons name="arrow-up" size={18} color={Colors.textInverse} />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },

  header: {
    paddingHorizontal: 20, paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  headerTitle: { fontSize: 18, fontWeight: '700', color: Colors.textPrimary, letterSpacing: -0.3 },
  headerSub:   { fontSize: 12, color: Colors.textTertiary, marginTop: 2 },

  messages:        { flex: 1 },
  messagesContent: { padding: 16, gap: 12 },

  emptyState: { alignItems: 'center', paddingTop: 20, paddingHorizontal: 16, gap: 12 },
  emptyIcon: {
    width: 60, height: 60, borderRadius: 30,
    backgroundColor: Colors.wineFaded, alignItems: 'center', justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle:     { fontSize: 17, fontWeight: '700', color: Colors.textPrimary },
  emptyText:      { fontSize: 14, color: Colors.textSecondary, textAlign: 'center', lineHeight: 21 },
  contextNote:    { flexDirection: 'row', alignItems: 'flex-start', gap: 5, marginTop: 12, paddingHorizontal: 8 },
  contextNoteText:{ flex: 1, fontSize: 11, color: Colors.textTertiary, lineHeight: 16, textAlign: 'left' },

  suggestions: { width: '100%', gap: 8, marginTop: 8 },
  suggestion: {
    backgroundColor: Colors.surface, borderRadius: 12, padding: 12,
    borderWidth: 1, borderColor: Colors.border,
  },
  suggestionText: { fontSize: 13, color: Colors.textSecondary, lineHeight: 18 },

  bubbleRow: {
    flexDirection: 'row', alignItems: 'flex-end', gap: 8, marginBottom: 4,
  },
  bubbleRowUser: { justifyContent: 'flex-end' },

  aiBadge: {
    width: 28, height: 28, borderRadius: 14,
    backgroundColor: Colors.wine, alignItems: 'center', justifyContent: 'center',
    flexShrink: 0,
  },

  bubble: {
    maxWidth: '80%', borderRadius: 16, padding: 12, gap: 8,
  },
  bubbleAI: {
    backgroundColor: Colors.surface,
    borderWidth: StyleSheet.hairlineWidth, borderColor: Colors.border,
    borderBottomLeftRadius: 4,
  },
  bubbleUser: {
    backgroundColor: Colors.wine,
    borderBottomRightRadius: 4,
  },
  bubbleText:     { fontSize: 14, color: Colors.textPrimary, lineHeight: 21 },
  bubbleTextUser: { color: Colors.textInverse },
  bubbleImage: { width: '100%', height: 160, borderRadius: 10 },

  typingBubble: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 10 },
  typingText:   { fontSize: 13, color: Colors.textTertiary },

  imagePreview: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: Colors.surface, paddingHorizontal: 16, paddingVertical: 8,
    borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Colors.border,
  },
  imageThumb:         { width: 48, height: 48, borderRadius: 8 },
  imagePreviewLabel:  { flex: 1, fontSize: 13, color: Colors.textSecondary },
  imageRemove:        { padding: 4 },

  inputBar: {
    flexDirection: 'row', alignItems: 'flex-end', gap: 8,
    paddingHorizontal: 12, paddingVertical: 10,
    backgroundColor: Colors.surface,
    borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Colors.border,
  },
  attachBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  input: {
    flex: 1, backgroundColor: Colors.background,
    borderRadius: 20, paddingHorizontal: 14, paddingVertical: 10,
    fontSize: 14, color: Colors.textPrimary, maxHeight: 100,
    borderWidth: 1, borderColor: Colors.border,
  },
  sendBtn: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: Colors.wine, alignItems: 'center', justifyContent: 'center',
  },
  sendBtnDisabled: { backgroundColor: Colors.textTertiary },
});
