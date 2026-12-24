import { Ionicons } from '@expo/vector-icons';
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
} from 'expo-audio';
import { File } from 'expo-file-system';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { MOOD_META, SCENARIOS } from '../data/personas';
import { sendMessageToAI } from '../services/aiService';
import {
  speakReply,
  stopSpeaking,
  triggerMoodHaptic,
  unlockWebSpeech,
} from '../services/speech';
import {
  ChatMessage,
  Mood,
  Persona,
  UserSettings,
  VocabTip,
} from '../types';

interface Props {
  persona: Persona;
  messages: ChatMessage[];
  patience: number;
  mood: Mood;
  mistakeStreak: number;
  settings: UserSettings;
  savedPhrases: Set<string>;
  onOpenPersonaPicker: () => void;
  onUpdateConversation: (
    nextMessages: ChatMessage[],
    nextPatience: number,
    nextMood: Mood,
    nextMistakeStreak: number,
    meta: { hadCorrection: boolean; becameFurious: boolean }
  ) => void;
  onResetConversation: () => void;
  onSaveVocab: (tip: VocabTip) => void;
  onGoToSettings: () => void;
}

async function readAudioAsBase64(uri: string): Promise<{
  base64: string;
  mimeType: string;
}> {
  if (Platform.OS === 'web') {
    const res = await fetch(uri);
    const blob = await res.blob();
    const isAppleMobile =
      typeof navigator !== 'undefined' &&
      /iPhone|iPad|iPod/i.test(navigator.userAgent);
    const fallbackMime = isAppleMobile ? 'audio/mp4' : 'audio/webm';
    const rawType = (blob.type || fallbackMime).split(';')[0].trim();
    const mimeType = rawType || fallbackMime;
    const base64 = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const result = String(reader.result || '');
        const comma = result.indexOf(',');
        resolve(comma >= 0 ? result.slice(comma + 1) : result);
      };
      reader.onerror = () => reject(new Error('Không đọc được file ghi âm'));
      reader.readAsDataURL(blob);
    });
    return { base64, mimeType };
  }

  const file = new File(uri);
  const base64 = await file.base64();
  return { base64, mimeType: 'audio/mp4' };
}

export function ChatScreen({
  persona,
  messages,
  patience,
  mood,
  mistakeStreak,
  settings,
  savedPhrases,
  onOpenPersonaPicker,
  onUpdateConversation,
  onResetConversation,
  onSaveVocab,
  onGoToSettings,
}: Props) {
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const listRef = useRef<FlatList<ChatMessage>>(null);
  const audioRecorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);

  const moodInfo = MOOD_META[mood];
  const patienceColor =
    patience >= 65 ? '#34D399' : patience >= 35 ? '#FBBF24' : '#F87171';

  useEffect(() => {
    const timer = setTimeout(() => {
      listRef.current?.scrollToEnd({ animated: true });
    }, 80);
    return () => clearTimeout(timer);
  }, [messages.length, loading]);

  const handleSend = async (
    textOverride?: string,
    audioData?: { base64: string; mimeType: string }
  ) => {
    const cleanText = (textOverride ?? input).trim();
    if (!cleanText && !audioData) return;
    if (loading) return;

    stopSpeaking();
    unlockWebSpeech();
    setInput('');
    setLoading(true);

    const tempUserId = `u_${Date.now()}`;
    const provisionalUserMsg: ChatMessage = {
      id: tempUserId,
      role: 'user',
      text: cleanText || '🎤 Đang gửi tin nhắn giọng nói...',
      isVoice: Boolean(audioData),
      timestamp: Date.now(),
    };

    const optimisticMessages = [...messages, provisionalUserMsg];
    onUpdateConversation(
      optimisticMessages,
      patience,
      mood,
      mistakeStreak,
      { hadCorrection: false, becameFurious: false }
    );

    try {
      const result = await sendMessageToAI({
        persona,
        history: messages,
        userText: cleanText || undefined,
        audioBase64: audioData?.base64,
        audioMimeType: audioData?.mimeType,
        patience,
        mistakeStreak,
        settings,
      });

      const finalUserMsg: ChatMessage = {
        ...provisionalUserMsg,
        text:
          audioData && result.userTranscript
            ? `🎤 "${result.userTranscript}"`
            : provisionalUserMsg.text,
      };

      const aiMsg: ChatMessage = {
        id: `a_${Date.now()}`,
        role: 'assistant',
        text: result.reply,
        spokenEnglish: result.spokenEnglish,
        speechSegments: result.speechSegments,
        mood: result.mood,
        correction: result.correction,
        vocabTip: result.vocabTip,
        timestamp: Date.now(),
      };

      const nextPatience = Math.max(
        0,
        Math.min(100, patience + result.patienceDelta)
      );
      const nextMistakeStreak =
        result.correction || result.patienceDelta <= -12
          ? mistakeStreak + 1
          : 0;

      const finalMessages = [...messages, finalUserMsg, aiMsg];
      onUpdateConversation(
        finalMessages,
        nextPatience,
        result.mood,
        nextMistakeStreak,
        {
          hadCorrection: Boolean(result.correction),
          becameFurious: result.mood === 'furious',
        }
      );

      triggerMoodHaptic(result.mood, settings.hapticsEnabled);
      if (settings.autoSpeak) {
        speakReply(result.reply, persona, result.mood, result.speechSegments);
      }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Không thể kết nối AI lúc này.';
      const errReply: ChatMessage = {
        id: `e_${Date.now()}`,
        role: 'assistant',
        text: `⚠️ Lỗi kết nối: ${msg}\nKiểm tra lại WiFi/4G hoặc Gemini API Key trong mục Cài đặt nhé!`,
        mood: 'neutral',
        isError: true,
        timestamp: Date.now(),
      };
      onUpdateConversation(
        [...optimisticMessages, errReply],
        patience,
        mood,
        mistakeStreak,
        { hadCorrection: false, becameFurious: false }
      );
    } finally {
      setLoading(false);
    }
  };

  const handleToggleRecording = async () => {
    if (loading) return;

    if (isRecording) {
      unlockWebSpeech();
      try {
        setIsRecording(false);
        await audioRecorder.stop();
        if (Platform.OS !== 'web') {
          await setAudioModeAsync({
            allowsRecording: false,
            playsInSilentMode: true,
          });
        }
        const uri = audioRecorder.uri;
        if (!uri) {
          Alert.alert('Lỗi ghi âm', 'Không tìm thấy file âm thanh vừa ghi.');
          return;
        }
        const audioData = await readAudioAsBase64(uri);
        await handleSend(undefined, audioData);
      } catch (err) {
        setIsRecording(false);
        Alert.alert(
          'Lỗi ghi âm',
          err instanceof Error ? err.message : 'Không thể xử lý đoạn ghi âm.'
        );
      }
      return;
    }

    try {
      stopSpeaking();
      const perm = await requestRecordingPermissionsAsync();
      if (!perm.granted) {
        Alert.alert(
          'Cần quyền Micro',
          'Hãy cho phép VibeTalk AI truy cập micro trong Cài đặt iPhone để nói chuyện trực tiếp nhé!'
        );
        return;
      }

      if (Platform.OS !== 'web') {
        await setAudioModeAsync({
          allowsRecording: true,
          playsInSilentMode: true,
        });
      }

      await audioRecorder.prepareToRecordAsync();
      audioRecorder.record();
      setIsRecording(true);
      triggerMoodHaptic('neutral', settings.hapticsEnabled);
    } catch (err) {
      setIsRecording(false);
      Alert.alert(
        'Không thể mở micro',
        err instanceof Error ? err.message : 'Hãy thử lại sau.'
      );
    }
  };

  const renderMessage = ({ item }: { item: ChatMessage }) => {
    const isUser = item.role === 'user';
    const msgMood = item.mood ? MOOD_META[item.mood] : null;
    const isSaved =
      item.vocabTip && savedPhrases.has(item.vocabTip.phrase.toLowerCase());

    if (isUser) {
      return (
        <View style={styles.userRow}>
          <View style={styles.userBubble}>
            <Text style={styles.userText}>{item.text}</Text>
          </View>
        </View>
      );
    }

    return (
      <View style={styles.aiRow}>
        <View style={styles.aiBubbleWrap}>
          <View
            style={[
              styles.aiBubble,
              item.mood === 'furious' && styles.furiousBubble,
              item.mood === 'annoyed' && styles.annoyedBubble,
            ]}
          >
            <View style={styles.aiBubbleHeader}>
              <View style={styles.aiSenderRow}>
                <Text style={styles.aiAvatarMini}>
                  {item.mood
                    ? persona.moodEmojis[item.mood]
                    : persona.avatarEmoji}
                </Text>
                <Text style={styles.aiName}>{persona.name}</Text>
                {msgMood && (
                  <View
                    style={[styles.moodPill, { backgroundColor: msgMood.bg }]}
                  >
                    <Text
                      style={[styles.moodPillText, { color: msgMood.color }]}
                    >
                      {msgMood.emoji} {msgMood.label}
                    </Text>
                  </View>
                )}
              </View>

              <Pressable
                onPress={() =>
                  speakReply(
                    item.text,
                    persona,
                    item.mood || 'neutral',
                    item.speechSegments
                  )
                }
                style={styles.speakBtn}
                hitSlop={8}
              >
                <Ionicons name="volume-high" size={16} color="#94A3B8" />
              </Pressable>
            </View>

            <Text style={styles.aiText}>{item.text}</Text>
          </View>

          {item.correction && (
            <View
              style={[
                styles.correctionCard,
                item.correction.severity === 'major' &&
                  styles.correctionCardMajor,
              ]}
            >
              <View style={styles.correctionTitleRow}>
                <Ionicons
                  name="sparkles"
                  size={14}
                  color={
                    item.correction.severity === 'major' ? '#FB7185' : '#FBBF24'
                  }
                />
                <Text
                  style={[
                    styles.correctionTitle,
                    item.correction.severity === 'major' && {
                      color: '#FDA4AF',
                    },
                  ]}
                >
                  {item.correction.severity === 'major'
                    ? 'Sửa lỗi quan trọng'
                    : 'Cách nói tự nhiên hơn'}
                </Text>
              </View>
              {item.correction.original ? (
                <Text style={styles.correctionOrig}>
                  ✗ {item.correction.original}
                </Text>
              ) : null}
              <Text style={styles.correctionNat}>
                ✓ {item.correction.natural}
              </Text>
              <Text style={styles.correctionExp}>
                {item.correction.explanationVi}
              </Text>
            </View>
          )}

          {item.vocabTip && (
            <View style={styles.vocabCard}>
              <View style={styles.vocabHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.vocabPhrase}>
                    💡 {item.vocabTip.phrase}
                  </Text>
                  <Text style={styles.vocabMeaning}>
                    {item.vocabTip.meaningVi}
                  </Text>
                </View>
                <Pressable
                  onPress={() => item.vocabTip && onSaveVocab(item.vocabTip)}
                  disabled={Boolean(isSaved)}
                  style={[
                    styles.saveVocabBtn,
                    isSaved && styles.saveVocabBtnSaved,
                  ]}
                >
                  <Ionicons
                    name={isSaved ? 'checkmark' : 'bookmark-outline'}
                    size={14}
                    color={isSaved ? '#34D399' : '#E2E8F0'}
                  />
                  <Text
                    style={[
                      styles.saveVocabText,
                      isSaved && { color: '#34D399' },
                    ]}
                  >
                    {isSaved ? 'Đã lưu' : 'Lưu'}
                  </Text>
                </Pressable>
              </View>
              {item.vocabTip.example ? (
                <Text style={styles.vocabExample}>
                  “{item.vocabTip.example}”
                </Text>
              ) : null}
            </View>
          )}
        </View>
      </View>
    );
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 92 : 0}
    >
      {/* Dynamic Persona & Mood Header */}
      <View
        style={[
          styles.header,
          mood === 'furious' && { borderBottomColor: 'rgba(248, 113, 113, 0.45)' },
        ]}
      >
        <Pressable onPress={onOpenPersonaPicker} style={styles.personaBtn}>
          <View
            style={[
              styles.headerAvatarWrap,
              {
                borderColor:
                  mood === 'furious' ? '#F87171' : persona.accentColor,
              },
            ]}
          >
            <Text style={styles.headerAvatar}>
              {persona.moodEmojis[mood] || persona.avatarEmoji}
            </Text>
          </View>
          <View style={styles.headerTextWrap}>
            <View style={styles.headerNameRow}>
              <Text style={styles.headerName}>{persona.name}</Text>
              <Ionicons name="chevron-down" size={16} color="#94A3B8" />
            </View>
            <Text style={[styles.headerMood, { color: moodInfo.color }]}>
              {moodInfo.emoji} {moodInfo.label} · Kiên nhẫn {patience}%
            </Text>
          </View>
        </Pressable>

        <Pressable
          onPress={onResetConversation}
          style={styles.resetBtn}
          hitSlop={8}
        >
          <Ionicons name="refresh" size={18} color="#94A3B8" />
        </Pressable>
      </View>

      {/* Live Patience Bar */}
      <View style={styles.patienceBarBg}>
        <View
          style={[
            styles.patienceBarFill,
            { width: `${patience}%`, backgroundColor: patienceColor },
          ]}
        />
      </View>

      {/* Demo mode banner if no API key yet */}
      {!settings.apiKey.trim() && (
        <Pressable onPress={onGoToSettings} style={styles.demoBanner}>
          <Ionicons name="flash" size={14} color="#FBBF24" />
          <Text style={styles.demoBannerText}>
            Đang ở chế độ Demo · Bấm vào đây để gắn Gemini API Key miễn phí (chat
            & nói không giới hạn)
          </Text>
          <Ionicons name="chevron-forward" size={14} color="#FBBF24" />
        </Pressable>
      )}

      {/* Chat Messages */}
      <FlatList
        ref={listRef}
        data={messages}
        keyExtractor={(item) => item.id}
        renderItem={renderMessage}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        ListFooterComponent={
          loading ? (
            <View style={styles.typingWrap}>
              <ActivityIndicator size="small" color={persona.accentColor} />
              <Text style={styles.typingText}>
                {persona.name} đang suy nghĩ...
              </Text>
            </View>
          ) : undefined
        }
      />

      {/* Quick Scenario Starters */}
      {messages.length <= 2 && !loading && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.scenarioRow}
          style={styles.scenarioScroll}
        >
          {SCENARIOS.map((sc) => (
            <Pressable
              key={sc.id}
              onPress={() => handleSend(sc.prompt)}
              style={({ pressed }) => [
                styles.scenarioChip,
                pressed && { opacity: 0.75 },
              ]}
            >
              <Text style={styles.scenarioText}>
                {sc.emoji} {sc.title}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      )}

      {/* Input & Voice Bar */}
      <View style={styles.inputBar}>
        <Pressable
          onPress={handleToggleRecording}
          style={({ pressed }) => [
            styles.micBtn,
            isRecording && styles.micBtnActive,
            pressed && { opacity: 0.85 },
          ]}
        >
          <Ionicons
            name={isRecording ? 'stop' : 'mic'}
            size={21}
            color="#FFFFFF"
          />
        </Pressable>

        <TextInput
          style={styles.input}
          value={input}
          onChangeText={setInput}
          placeholder={
            isRecording
              ? 'Đang nghe bạn nói... Bấm nút đỏ để gửi!'
              : 'Nhắn tiếng Anh hoặc Việt tùy thích...'
          }
          placeholderTextColor={isRecording ? '#FCA5A5' : '#64748B'}
          multiline
          maxLength={600}
          editable={!isRecording}
          onSubmitEditing={() => {
            if (Platform.OS === 'web') handleSend();
          }}
        />

        <Pressable
          onPress={() => handleSend()}
          disabled={!input.trim() || loading || isRecording}
          style={({ pressed }) => [
            styles.sendBtn,
            (!input.trim() || loading || isRecording) && styles.sendBtnDisabled,
            pressed && { opacity: 0.85 },
          ]}
        >
          <Ionicons name="arrow-up" size={20} color="#FFFFFF" />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0B1120',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#0F172A',
    borderBottomWidth: 1,
    borderBottomColor: '#1E293B',
  },
  personaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  headerAvatarWrap: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#1E293B',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
  },
  headerAvatar: {
    fontSize: 22,
  },
  headerTextWrap: {
    flex: 1,
  },
  headerNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  headerName: {
    fontSize: 17,
    fontWeight: '700',
    color: '#F8FAFC',
  },
  headerMood: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
  },
  resetBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#1E293B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  patienceBarBg: {
    height: 3,
    backgroundColor: '#1E293B',
    width: '100%',
  },
  patienceBarFill: {
    height: 3,
  },
  demoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(251, 191, 36, 0.12)',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(251, 191, 36, 0.22)',
  },
  demoBannerText: {
    flex: 1,
    fontSize: 12,
    color: '#FDE68A',
    fontWeight: '500',
  },
  listContent: {
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: 16,
    gap: 14,
  },
  userRow: {
    alignItems: 'flex-end',
  },
  userBubble: {
    maxWidth: '82%',
    backgroundColor: '#2563EB',
    borderRadius: 20,
    borderBottomRightRadius: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  userText: {
    fontSize: 15,
    color: '#FFFFFF',
    lineHeight: 21,
  },
  aiRow: {
    alignItems: 'flex-start',
  },
  aiBubbleWrap: {
    maxWidth: '90%',
    gap: 8,
  },
  aiBubble: {
    backgroundColor: '#162033',
    borderRadius: 20,
    borderBottomLeftRadius: 6,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: '#1E293B',
  },
  annoyedBubble: {
    borderColor: 'rgba(251, 191, 36, 0.45)',
    backgroundColor: '#1F1E24',
  },
  furiousBubble: {
    borderColor: 'rgba(248, 113, 113, 0.65)',
    backgroundColor: '#271520',
  },
  aiBubbleHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
    gap: 8,
  },
  aiSenderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
  },
  aiAvatarMini: {
    fontSize: 16,
  },
  aiName: {
    fontSize: 13,
    fontWeight: '700',
    color: '#E2E8F0',
  },
  moodPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  moodPillText: {
    fontSize: 11,
    fontWeight: '600',
  },
  speakBtn: {
    padding: 4,
  },
  aiText: {
    fontSize: 15,
    color: '#F1F5F9',
    lineHeight: 22,
  },
  correctionCard: {
    backgroundColor: 'rgba(251, 191, 36, 0.09)',
    borderWidth: 1,
    borderColor: 'rgba(251, 191, 36, 0.3)',
    borderRadius: 14,
    padding: 12,
    gap: 4,
  },
  correctionCardMajor: {
    backgroundColor: 'rgba(244, 63, 94, 0.1)',
    borderColor: 'rgba(244, 63, 94, 0.38)',
  },
  correctionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 2,
  },
  correctionTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FDE68A',
  },
  correctionOrig: {
    fontSize: 13,
    color: '#FDA4AF',
    textDecorationLine: 'line-through',
  },
  correctionNat: {
    fontSize: 14,
    fontWeight: '700',
    color: '#6EE7B7',
  },
  correctionExp: {
    fontSize: 12.5,
    color: '#CBD5E1',
    lineHeight: 18,
    marginTop: 2,
  },
  vocabCard: {
    backgroundColor: 'rgba(56, 189, 248, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.25)',
    borderRadius: 14,
    padding: 12,
    gap: 4,
  },
  vocabHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  vocabPhrase: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#7DD3FC',
  },
  vocabMeaning: {
    fontSize: 12.5,
    color: '#CBD5E1',
    marginTop: 2,
  },
  vocabExample: {
    fontSize: 12,
    fontStyle: 'italic',
    color: '#94A3B8',
    marginTop: 4,
  },
  saveVocabBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#1E293B',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  saveVocabBtnSaved: {
    backgroundColor: 'rgba(52, 211, 153, 0.14)',
  },
  saveVocabText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#E2E8F0',
  },
  typingWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
    paddingHorizontal: 6,
  },
  typingText: {
    fontSize: 13,
    color: '#94A3B8',
  },
  scenarioScroll: {
    maxHeight: 48,
  },
  scenarioRow: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    gap: 8,
    alignItems: 'center',
  },
  scenarioChip: {
    backgroundColor: '#162033',
    borderWidth: 1,
    borderColor: '#293548',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  scenarioText: {
    fontSize: 12.5,
    color: '#E2E8F0',
    fontWeight: '500',
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#0F172A',
    borderTopWidth: 1,
    borderTopColor: '#1E293B',
  },
  micBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#334155',
    alignItems: 'center',
    justifyContent: 'center',
  },
  micBtnActive: {
    backgroundColor: '#EF4444',
  },
  input: {
    flex: 1,
    minHeight: 42,
    maxHeight: 110,
    backgroundColor: '#1E293B',
    borderRadius: 21,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 10,
    fontSize: 15,
    color: '#F8FAFC',
  },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#2563EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnDisabled: {
    backgroundColor: '#1E293B',
    opacity: 0.6,
  },
});
