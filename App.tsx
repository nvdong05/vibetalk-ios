import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { ChatScreen } from './src/components/ChatScreen';
import { PersonaPickerModal } from './src/components/PersonaPickerModal';
import { SettingsScreen } from './src/components/SettingsScreen';
import { VocabScreen } from './src/components/VocabScreen';
import { PERSONAS, getPersonaById } from './src/data/personas';
import { stopSpeaking } from './src/services/speech';
import {
  DEFAULT_SETTINGS,
  DEFAULT_STATS,
  loadChatHistory,
  loadSavedVocab,
  loadSettings,
  loadStats,
  saveChatHistory,
  saveSettings,
  saveStats,
  saveVocabList,
} from './src/services/storage';
import {
  ChatMessage,
  Mood,
  Persona,
  PersonaId,
  SavedVocab,
  UserSettings,
  UserStats,
  VocabTip,
} from './src/types';

type Tab = 'chat' | 'vocab' | 'settings';

function createGreetingMessage(persona: Persona): ChatMessage {
  return {
    id: `greet_${persona.id}_${Date.now()}`,
    role: 'assistant',
    text: `${persona.greeting}\n\n(${persona.greetingViHint})`,
    spokenEnglish: persona.greeting,
    mood: 'playful',
    timestamp: Date.now(),
  };
}

function MainApp() {
  const [activeTab, setActiveTab] = useState<Tab>('chat');
  const [personaId, setPersonaId] = useState<PersonaId>('linh');
  const [pickerVisible, setPickerVisible] = useState(false);

  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    createGreetingMessage(PERSONAS[0]),
  ]);
  const [patience, setPatience] = useState<number>(PERSONAS[0].defaultPatience);
  const [mood, setMood] = useState<Mood>('playful');
  const [mistakeStreak, setMistakeStreak] = useState<number>(0);

  const [settings, setSettings] = useState<UserSettings>(DEFAULT_SETTINGS);
  const [stats, setStats] = useState<UserStats>(DEFAULT_STATS);
  const [vocab, setVocab] = useState<SavedVocab[]>([]);

  const persona = useMemo(() => getPersonaById(personaId), [personaId]);

  const savedPhrases = useMemo(
    () => new Set(vocab.map((v) => v.phrase.toLowerCase())),
    [vocab]
  );

  // Hydrate persisted app state on launch
  useEffect(() => {
    (async () => {
      const [loadedSettings, loadedStats, loadedVocab, loadedChat] =
        await Promise.all([
          loadSettings(),
          loadStats(),
          loadSavedVocab(),
          loadChatHistory('linh'),
        ]);
      setSettings(loadedSettings);
      setStats(loadedStats);
      setVocab(loadedVocab);
      if (loadedChat && loadedChat.length > 0) {
        setMessages(loadedChat);
      }
    })();
  }, []);

  const handleSelectPersona = async (nextPersona: Persona) => {
    stopSpeaking();
    setPersonaId(nextPersona.id);
    setPatience(nextPersona.defaultPatience);
    setMood('playful');
    setMistakeStreak(0);
    const saved = await loadChatHistory(nextPersona.id);
    if (saved && saved.length > 0) {
      setMessages(saved);
    } else {
      setMessages([createGreetingMessage(nextPersona)]);
    }
  };

  const handleUpdateConversation = (
    nextMessages: ChatMessage[],
    nextPatience: number,
    nextMood: Mood,
    nextMistakeStreak: number,
    meta: { hadCorrection: boolean; becameFurious: boolean }
  ) => {
    setMessages(nextMessages);
    setPatience(nextPatience);
    setMood(nextMood);
    setMistakeStreak(nextMistakeStreak);
    saveChatHistory(personaId, nextMessages);

    // Only increment stats when an AI response finishes
    const lastMsg = nextMessages[nextMessages.length - 1];
    if (lastMsg?.role === 'assistant') {
      setStats((prev) => {
        const updated: UserStats = {
          ...prev,
          xp: prev.xp + (meta.hadCorrection ? 15 : 10),
          messagesSent: prev.messagesSent + 1,
          mistakesFixed: prev.mistakesFixed + (meta.hadCorrection ? 1 : 0),
          angerTriggeredCount:
            prev.angerTriggeredCount + (meta.becameFurious ? 1 : 0),
        };
        saveStats(updated);
        return updated;
      });
    }
  };

  const handleResetConversation = () => {
    stopSpeaking();
    const fresh = [createGreetingMessage(persona)];
    setMessages(fresh);
    setPatience(persona.defaultPatience);
    setMood('playful');
    setMistakeStreak(0);
    saveChatHistory(personaId, fresh);
  };

  const handleSaveVocab = (tip: VocabTip) => {
    if (savedPhrases.has(tip.phrase.toLowerCase())) return;
    const item: SavedVocab = {
      ...tip,
      id: `v_${Date.now()}`,
      personaName: persona.name,
      savedAt: Date.now(),
    };
    const next = [item, ...vocab];
    setVocab(next);
    saveVocabList(next);
  };

  const handleDeleteVocab = (id: string) => {
    const next = vocab.filter((v) => v.id !== id);
    setVocab(next);
    saveVocabList(next);
  };

  const handleChangeSettings = (next: UserSettings) => {
    setSettings(next);
    saveSettings(next);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <StatusBar style="light" />

      <View style={styles.body}>
        {activeTab === 'chat' && (
          <ChatScreen
            persona={persona}
            messages={messages}
            patience={patience}
            mood={mood}
            mistakeStreak={mistakeStreak}
            settings={settings}
            savedPhrases={savedPhrases}
            onOpenPersonaPicker={() => setPickerVisible(true)}
            onUpdateConversation={handleUpdateConversation}
            onResetConversation={handleResetConversation}
            onSaveVocab={handleSaveVocab}
            onGoToSettings={() => setActiveTab('settings')}
          />
        )}

        {activeTab === 'vocab' && (
          <VocabScreen
            stats={stats}
            vocab={vocab}
            onDeleteVocab={handleDeleteVocab}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsScreen
            settings={settings}
            onChangeSettings={handleChangeSettings}
          />
        )}
      </View>

      {/* iOS Bottom Tab Bar */}
      <View style={styles.tabBar}>
        <Pressable
          onPress={() => setActiveTab('chat')}
          style={styles.tabItem}
        >
          <Ionicons
            name={activeTab === 'chat' ? 'chatbubbles' : 'chatbubbles-outline'}
            size={22}
            color={activeTab === 'chat' ? '#38BDF8' : '#64748B'}
          />
          <Text
            style={[
              styles.tabLabel,
              activeTab === 'chat' && styles.tabLabelActive,
            ]}
          >
            Trò chuyện
          </Text>
        </Pressable>

        <Pressable
          onPress={() => setActiveTab('vocab')}
          style={styles.tabItem}
        >
          <Ionicons
            name={activeTab === 'vocab' ? 'book' : 'book-outline'}
            size={22}
            color={activeTab === 'vocab' ? '#38BDF8' : '#64748B'}
          />
          <Text
            style={[
              styles.tabLabel,
              activeTab === 'vocab' && styles.tabLabelActive,
            ]}
          >
            Sổ từ ({vocab.length})
          </Text>
        </Pressable>

        <Pressable
          onPress={() => setActiveTab('settings')}
          style={styles.tabItem}
        >
          <Ionicons
            name={activeTab === 'settings' ? 'settings' : 'settings-outline'}
            size={22}
            color={activeTab === 'settings' ? '#38BDF8' : '#64748B'}
          />
          <Text
            style={[
              styles.tabLabel,
              activeTab === 'settings' && styles.tabLabelActive,
            ]}
          >
            Cài đặt
          </Text>
        </Pressable>
      </View>

      <PersonaPickerModal
        visible={pickerVisible}
        selectedId={personaId}
        onSelect={handleSelectPersona}
        onClose={() => setPickerVisible(false)}
      />
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <MainApp />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#0F172A',
  },
  body: {
    flex: 1,
    backgroundColor: '#0B1120',
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#0F172A',
    borderTopWidth: 1,
    borderTopColor: '#1E293B',
    paddingTop: 8,
    paddingBottom: 6,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  tabLabel: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#64748B',
  },
  tabLabelActive: {
    color: '#38BDF8',
  },
});
