import * as Haptics from 'expo-haptics';
import * as Speech from 'expo-speech';
import { Platform } from 'react-native';
import { Mood, Persona } from '../types';

export function stopSpeaking(): void {
  try {
    Speech.stop();
  } catch {
    // Ignore on unsupported environments
  }
}

/**
 * Speaks the English portion of the AI's reply with pitch & speed modulated
 * by the persona and their current emotion (faster/sharper when furious!).
 */
export function speakReply(text: string, persona: Persona, mood: Mood): void {
  const clean = text.replace(/[*_`~#]/g, '').trim();
  if (!clean) return;

  stopSpeaking();

  let rate = persona.voiceRate;
  let pitch = persona.voicePitch;

  if (mood === 'furious') {
    rate = Math.min(1.22, persona.voiceRate + 0.14);
    pitch = Math.min(1.25, persona.voicePitch + 0.1);
  } else if (mood === 'annoyed') {
    rate = Math.min(1.14, persona.voiceRate + 0.06);
    pitch = Math.max(0.85, persona.voicePitch - 0.04);
  } else if (mood === 'happy' || mood === 'proud') {
    pitch = Math.min(1.2, persona.voicePitch + 0.06);
  }

  try {
    Speech.speak(clean, {
      language: 'en-US',
      rate,
      pitch,
    });
  } catch {
    // Ignore if speech synthesis is unavailable
  }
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
