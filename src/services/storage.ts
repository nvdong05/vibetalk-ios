import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  ChatMessage,
  PersonaId,
  SavedVocab,
  UserSettings,
  UserStats,
} from '../types';

const KEYS = {
  SETTINGS: 'vibetalk_settings_v1',
  STATS: 'vibetalk_stats_v1',
  VOCAB: 'vibetalk_vocab_v1',
  CHAT_PREFIX: 'vibetalk_chat_v1_',
};

export const DEFAULT_SETTINGS: UserSettings = {
  apiKey: '',
  model: 'gemini-3.5-flash-lite',
  autoSpeak: true,
  strictness: 'balanced',
  userLevel: 'intermediate',
  hapticsEnabled: true,
};

export const DEFAULT_STATS: UserStats = {
  xp: 0,
  streak: 1,
  messagesSent: 0,
  mistakesFixed: 0,
  angerTriggeredCount: 0,
};

export async function loadSettings(): Promise<UserSettings> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.SETTINGS);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
    if (!parsed.model || parsed.model === 'gemini-2.5-flash') {
      parsed.model = 'gemini-3.5-flash-lite';
    }
    return parsed;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function saveSettings(settings: UserSettings): Promise<void> {
  try {
    await AsyncStorage.setItem(KEYS.SETTINGS, JSON.stringify(settings));
  } catch {
    // Ignore storage errors
  }
}

export async function loadStats(): Promise<UserStats> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.STATS);
    if (!raw) return DEFAULT_STATS;
    return { ...DEFAULT_STATS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_STATS;
  }
}

export async function saveStats(stats: UserStats): Promise<void> {
  try {
    await AsyncStorage.setItem(KEYS.STATS, JSON.stringify(stats));
  } catch {
    // Ignore storage errors
  }
}

export async function loadSavedVocab(): Promise<SavedVocab[]> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.VOCAB);
    if (!raw) return [];
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

export async function saveVocabList(list: SavedVocab[]): Promise<void> {
  try {
    await AsyncStorage.setItem(KEYS.VOCAB, JSON.stringify(list));
  } catch {
    // Ignore storage errors
  }
}

export async function loadChatHistory(
  personaId: PersonaId
): Promise<ChatMessage[] | null> {
  try {
    const raw = await AsyncStorage.getItem(`${KEYS.CHAT_PREFIX}${personaId}`);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export async function saveChatHistory(
  personaId: PersonaId,
  messages: ChatMessage[]
): Promise<void> {
  try {
    const trimmed = messages.slice(-60);
    await AsyncStorage.setItem(
      `${KEYS.CHAT_PREFIX}${personaId}`,
      JSON.stringify(trimmed)
    );
  } catch {
    // Ignore storage errors
  }
}
