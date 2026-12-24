import * as Haptics from 'expo-haptics';
import * as Speech from 'expo-speech';
import { Platform } from 'react-native';
import { Mood, Persona, SpeechSegment } from '../types';

let activeSpeechSession = 0;

const VIETNAMESE_CHAR_REGEX =
  /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđÀÁẠẢÃÂẦẤẬẨẪĂẰẮẶẲẴÈÉẸẺẼÊỀẾỆỂỄÌÍỊỈĨÒÓỌỎÕÔỒỐỘỔỖƠỜỚỢỞỠÙÚỤỦŨƯỪỨỰỬỮỲÝỴỶỸĐ]/;

export function stopSpeaking(): void {
  activeSpeechSession += 1;
  try {
    Speech.stop();
  } catch {
    // Ignore on unsupported environments
  }
}

/**
 * Unlocks Web SpeechSynthesis inside a direct user tap on iOS Safari so
 * automatic voice playback after async Gemini responses isn't blocked.
 */
export function unlockWebSpeech(): void {
  if (Platform.OS !== 'web') return;
  try {
    const synth = (globalThis as unknown as { speechSynthesis?: SpeechSynthesis })
      .speechSynthesis;
    const Utterance = (
      globalThis as unknown as {
        SpeechSynthesisUtterance?: typeof SpeechSynthesisUtterance;
      }
    ).SpeechSynthesisUtterance;
    if (synth && Utterance) {
      const u = new Utterance('');
      u.volume = 0;
      synth.speak(u);
    }
  } catch {
    // Ignore
  }
}

function cleanSpeechText(text: string): string {
  return text
    .replace(/[*_`~#]/g, '')
    .replace(
      /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu,
      ''
    )
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Automatically splits mixed Vietnamese + English text into sentence chunks
 * tagged with 'vi' or 'en' so TTS switches voices cleanly when speechSegments
 * are not explicitly provided.
 */
export function splitBilingualText(text: string): SpeechSegment[] {
  const cleaned = cleanSpeechText(text);
  if (!cleaned) return [];

  const rawChunks = cleaned
    .split(/(?<=[.!?…\n])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const segments: SpeechSegment[] = [];
  for (const chunk of rawChunks) {
    const lang: 'vi' | 'en' = VIETNAMESE_CHAR_REGEX.test(chunk) ? 'vi' : 'en';
    const prev = segments[segments.length - 1];
    if (prev && prev.lang === lang) {
      prev.text = `${prev.text} ${chunk}`;
    } else {
      segments.push({ text: chunk, lang });
    }
  }
  return segments;
}

/**
 * Speaks bilingual Vietnamese + English segments sequentially with pitch & speed
 * modulated by the persona and current emotion.
 */
export function speakSegments(
  segments: SpeechSegment[],
  persona: Persona,
  mood: Mood
): void {
  const cleanedSegments = segments
    .map((seg) => ({
      text: cleanSpeechText(seg.text),
      lang: seg.lang === 'vi' ? ('vi' as const) : ('en' as const),
    }))
    .filter((seg) => seg.text.length > 0);

  if (cleanedSegments.length === 0) return;

  stopSpeaking();
  const sessionId = activeSpeechSession;

  let baseRate = persona.voiceRate;
  let basePitch = persona.voicePitch;

  if (mood === 'furious') {
    baseRate = Math.min(1.22, persona.voiceRate + 0.12);
    basePitch = Math.min(1.22, persona.voicePitch + 0.08);
  } else if (mood === 'annoyed') {
    baseRate = Math.min(1.14, persona.voiceRate + 0.05);
    basePitch = Math.max(0.86, persona.voicePitch - 0.04);
  } else if (mood === 'happy' || mood === 'proud') {
    basePitch = Math.min(1.18, persona.voicePitch + 0.05);
  }

  const speakAt = (index: number) => {
    if (sessionId !== activeSpeechSession || index >= cleanedSegments.length) {
      return;
    }

    const seg = cleanedSegments[index];
    const language = seg.lang === 'vi' ? 'vi-VN' : 'en-US';
    // Vietnamese iOS voices sound most natural around ~1.0x
    const rate = seg.lang === 'vi' ? Math.min(1.08, baseRate) : baseRate;

    try {
      Speech.speak(seg.text, {
        language,
        rate,
        pitch: basePitch,
        onDone: () => speakAt(index + 1),
        onError: () => speakAt(index + 1),
      });
    } catch {
      speakAt(index + 1);
    }
  };

  speakAt(0);
}

/**
 * Convenience helper that speaks a reply using explicit speechSegments when
 * available, or automatically detects Vietnamese vs English chunks.
 */
export function speakReply(
  text: string,
  persona: Persona,
  mood: Mood,
  segments?: SpeechSegment[]
): void {
  if (segments && segments.length > 0) {
    speakSegments(segments, persona, mood);
    return;
  }
  const autoSegments = splitBilingualText(text);
  speakSegments(autoSegments, persona, mood);
}

export function triggerMoodHaptic(mood: Mood, enabled: boolean): void {
  if (!enabled || Platform.OS === 'web') return;
  try {
    if (mood === 'furious') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } else if (mood === 'annoyed') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    } else if (mood === 'proud' || mood === 'happy') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } else {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  } catch {
    // Ignore on simulators/unsupported hardware
  }
}
