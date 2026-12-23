import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { StrictnessLevel, UserSettings } from '../types';

interface Props {
  settings: UserSettings;
  onChangeSettings: (next: UserSettings) => void;
}

const STRICTNESS_OPTIONS: Array<{
  id: StrictnessLevel;
  label: string;
  desc: string;
}> = [
  { id: 'chill', label: 'Hiền', desc: 'Nhẹ nhàng, ít khi cáu' },
  { id: 'balanced', label: 'Tự nhiên', desc: 'Vui vẻ nhưng sai nhiều sẽ gắt' },
  { id: 'savage', label: 'Cực gắt 🔥', desc: 'Sai là cà khịa & mắng ngay' },
];

const LEVEL_OPTIONS: Array<{
  id: UserSettings['userLevel'];
  label: string;
}> = [
  { id: 'beginner', label: 'Cơ bản' },
  { id: 'intermediate', label: 'Trung bình' },
  { id: 'advanced', label: 'Nâng cao' },
];

export function SettingsScreen({ settings, onChangeSettings }: Props) {
  const [showKey, setShowKey] = useState(false);
  const isConnected = settings.apiKey.trim().length > 10;

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <Text style={styles.title}>Cài đặt AI</Text>
      <Text style={styles.subtitle}>
        Kết nối Gemini API miễn phí để nói chuyện tự do & nghe giọng trực tiếp
      </Text>

      {/* Gemini API Key Section */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Text style={styles.cardTitle}>Gemini API Key</Text>
          <View
            style={[
              styles.statusBadge,
              {
                backgroundColor: isConnected
                  ? 'rgba(52, 211, 153, 0.16)'
                  : 'rgba(251, 191, 36, 0.16)',
              },
            ]}
          >
            <Text
              style={[
                styles.statusText,
                { color: isConnected ? '#34D399' : '#FBBF24' },
              ]}
            >
              {isConnected ? '● AI Thật' : '● Chế độ Demo'}
            </Text>
          </View>
        </View>

        <Text style={styles.helperText}>
          Lấy key miễn phí trong 30 giây tại Google AI Studio (aistudio.google.com)
          rồi dán vào đây. Key chỉ lưu trực tiếp trên iPhone của bạn.
        </Text>

        <View style={styles.keyInputRow}>
          <TextInput
            style={styles.keyInput}
            value={settings.apiKey}
            onChangeText={(apiKey) => onChangeSettings({ ...settings, apiKey })}
            placeholder="AIzaSy..."
            placeholderTextColor="#64748B"
            secureTextEntry={!showKey}
            autoCapitalize="none"
            autoCorrect={false}
          />
          <Pressable
            onPress={() => setShowKey((v) => !v)}
            style={styles.eyeBtn}
          >
            <Ionicons
              name={showKey ? 'eye-off-outline' : 'eye-outline'}
              size={20}
              color="#94A3B8"
            />
          </Pressable>
        </View>

        <Pressable
          onPress={() => Linking.openURL('https://aistudio.google.com/apikey')}
          style={styles.linkBtn}
        >
          <Ionicons name="open-outline" size={16} color="#60A5FA" />
          <Text style={styles.linkBtnText}>
            Mở Google AI Studio để lấy API Key miễn phí
          </Text>
        </Pressable>

        <View style={styles.divider} />

        <Text style={styles.switchTitle}>Model AI đang dùng</Text>
        <View style={styles.keyInputRow}>
          <TextInput
            style={styles.keyInput}
            value={settings.model}
            onChangeText={(model) => onChangeSettings({ ...settings, model })}
            placeholder="gemini-3.5-flash-lite"
            placeholderTextColor="#64748B"
            autoCapitalize="none"
            autoCorrect={false}
          />
        </View>
      </View>

      {/* Strictness / Anger sensitivity */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Độ "gắt" & dễ cáu của AI</Text>
        <View style={styles.optionCol}>
          {STRICTNESS_OPTIONS.map((opt) => {
            const active = settings.strictness === opt.id;
            return (
              <Pressable
                key={opt.id}
                onPress={() =>
                  onChangeSettings({ ...settings, strictness: opt.id })
                }
                style={[styles.optionCard, active && styles.optionCardActive]}
              >
                <View style={{ flex: 1 }}>
                  <Text
                    style={[
                      styles.optionLabel,
                      active && { color: '#FFFFFF' },
                    ]}
                  >
                    {opt.label}
                  </Text>
                  <Text style={styles.optionDesc}>{opt.desc}</Text>
                </View>
                {active && (
                  <Ionicons name="checkmark-circle" size={22} color="#38BDF8" />
                )}
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* User English Level */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Trình độ tiếng Anh của bạn</Text>
        <View style={styles.segmentRow}>
          {LEVEL_OPTIONS.map((opt) => {
            const active = settings.userLevel === opt.id;
            return (
              <Pressable
                key={opt.id}
                onPress={() =>
                  onChangeSettings({ ...settings, userLevel: opt.id })
                }
                style={[styles.segmentBtn, active && styles.segmentBtnActive]}
              >
                <Text
                  style={[
                    styles.segmentText,
                    active && styles.segmentTextActive,
                  ]}
                >
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Voice & Haptics toggles */}
      <View style={styles.card}>
        <View style={styles.switchRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.switchTitle}>Tự động đọc giọng AI</Text>
            <Text style={styles.switchDesc}>
              AI sẽ tự nói tiếng Anh sau mỗi tin nhắn (tốc độ đổi theo cảm xúc)
            </Text>
          </View>
          <Switch
            value={settings.autoSpeak}
            onValueChange={(autoSpeak) =>
              onChangeSettings({ ...settings, autoSpeak })
            }
            trackColor={{ false: '#334155', true: '#2563EB' }}
            thumbColor="#FFFFFF"
          />
        </View>

        <View style={styles.divider} />

        <View style={styles.switchRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.switchTitle}>Rung phản hồi trên iPhone</Text>
            <Text style={styles.switchDesc}>
              Rung nhẹ khi AI khen hoặc rung mạnh khi AI nổi đóa
            </Text>
          </View>
          <Switch
            value={settings.hapticsEnabled}
            onValueChange={(hapticsEnabled) =>
              onChangeSettings({ ...settings, hapticsEnabled })
            }
            trackColor={{ false: '#334155', true: '#2563EB' }}
            thumbColor="#FFFFFF"
          />
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0B1120',
  },
  content: {
    padding: 18,
    gap: 16,
    paddingBottom: 36,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    color: '#F8FAFC',
  },
  subtitle: {
    fontSize: 13.5,
    color: '#94A3B8',
    marginTop: -8,
    marginBottom: 4,
  },
  card: {
    backgroundColor: '#131C31',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#1E293B',
    gap: 12,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#F8FAFC',
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '700',
  },
  helperText: {
    fontSize: 13,
    color: '#94A3B8',
    lineHeight: 19,
  },
  keyInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0B1120',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#334155',
    paddingHorizontal: 12,
  },
  keyInput: {
    flex: 1,
    height: 44,
    fontSize: 14,
    color: '#F8FAFC',
  },
  eyeBtn: {
    padding: 6,
  },
  linkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingTop: 2,
  },
  linkBtnText: {
    fontSize: 13,
    color: '#60A5FA',
    fontWeight: '600',
  },
  optionCol: {
    gap: 8,
  },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0F172A',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1.5,
    borderColor: '#1E293B',
  },
  optionCardActive: {
    borderColor: '#38BDF8',
    backgroundColor: 'rgba(56, 189, 248, 0.1)',
  },
  optionLabel: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#E2E8F0',
  },
  optionDesc: {
    fontSize: 12.5,
    color: '#94A3B8',
    marginTop: 2,
  },
  segmentRow: {
    flexDirection: 'row',
    gap: 8,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#1E293B',
    alignItems: 'center',
  },
  segmentBtnActive: {
    backgroundColor: '#2563EB',
    borderColor: '#3B82F6',
  },
  segmentText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#94A3B8',
  },
  segmentTextActive: {
    color: '#FFFFFF',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  switchTitle: {
    fontSize: 14.5,
    fontWeight: '600',
    color: '#F1F5F9',
  },
  switchDesc: {
    fontSize: 12.5,
    color: '#94A3B8',
    marginTop: 2,
  },
  divider: {
    height: 1,
    backgroundColor: '#1E293B',
  },
});
