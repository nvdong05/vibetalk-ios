export type Mood =
  | 'happy'
  | 'playful'
  | 'neutral'
  | 'annoyed'
  | 'furious'
  | 'proud';

export type PersonaId = 'linh' | 'minh' | 'alex' | 'dave';

export type StrictnessLevel = 'chill' | 'balanced' | 'savage';

export interface SpeechSegment {
  text: string;
  lang: 'en' | 'vi';
}

export interface Persona {
  id: PersonaId;
  name: string;
  role: string;
  avatarEmoji: string;
  accentColor: string;
  tagline: string;
  description: string;
  angerTriggerDesc: string;
  defaultPatience: number;
  voicePitch: number;
  voiceRate: number;
  greeting: string;
  greetingViHint: string;
  systemPrompt: string;
  moodEmojis: Record<Mood, string>;
}

export interface Correction {
  original: string;
  natural: string;
  explanationVi: string;
  severity: 'minor' | 'major';
}

export interface VocabTip {
  phrase: string;
  meaningVi: string;
  example: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  spokenEnglish?: string;
  speechSegments?: SpeechSegment[];
  mood?: Mood;
  correction?: Correction | null;
  vocabTip?: VocabTip | null;
  isVoice?: boolean;
  isError?: boolean;
  timestamp: number;
}

export interface SavedVocab extends VocabTip {
  id: string;
  personaName: string;
  savedAt: number;
}

export interface Scenario {
  id: string;
  title: string;
  emoji: string;
  prompt: string;
}

export interface UserSettings {
  apiKey: string;
  model: string;
  autoSpeak: boolean;
  strictness: StrictnessLevel;
  userLevel: 'beginner' | 'intermediate' | 'advanced';
  hapticsEnabled: boolean;
}

export interface UserStats {
  xp: number;
  streak: number;
  messagesSent: number;
  mistakesFixed: number;
  angerTriggeredCount: number;
}

export interface AIResponsePayload {
  userTranscript?: string;
  reply: string;
  spokenEnglish: string;
  speechSegments: SpeechSegment[];
  mood: Mood;
  patienceDelta: number;
  correction: Correction | null;
  vocabTip: VocabTip | null;
}
