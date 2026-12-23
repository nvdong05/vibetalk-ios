import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { PERSONAS } from '../data/personas';
import { speakReply } from '../services/speech';
import { SavedVocab, UserStats } from '../types';

interface Props {
  stats: UserStats;
  vocab: SavedVocab[];
  onDeleteVocab: (id: string) => void;
}

export function VocabScreen({ stats, vocab, onDeleteVocab }: Props) {
  const defaultVoicePersona = PERSONAS[2];

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <Text style={styles.title}>Tiến trình & Sổ từ</Text>
      <Text style={styles.subtitle}>
        Vừa luyện phản xạ vừa lưu lại các câu nói tự nhiên như người bản xứ
      </Text>

      <View style={styles.statsGrid}>
        <View style={styles.statCard}>
          <Text style={styles.statEmoji}>⚡</Text>
          <Text style={styles.statValue}>{stats.xp}</Text>
          <Text style={styles.statLabel}>Điểm XP</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statEmoji}>💬</Text>
          <Text style={styles.statValue}>{stats.messagesSent}</Text>
          <Text style={styles.statLabel}>Lượt nói</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statEmoji}>✨</Text>
          <Text style={styles.statValue}>{stats.mistakesFixed}</Text>
          <Text style={styles.statLabel}>Lỗi đã sửa</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statEmoji}>🤬</Text>
          <Text style={styles.statValue}>{stats.angerTriggeredCount}</Text>
          <Text style={styles.statLabel}>Lần làm AI cáu</Text>
        </View>
      </View>

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>
          Cụm từ đã lưu ({vocab.length})
        </Text>
      </View>

      {vocab.length === 0 ? (
        <View style={styles.emptyBox}>
          <Ionicons name="bookmark-outline" size={34} color="#475569" />
          <Text style={styles.emptyTitle}>Chưa có cụm từ nào</Text>
          <Text style={styles.emptyDesc}>
            Trong lúc nói chuyện, bấm nút “Lưu” trên các thẻ cụm từ hay để ôn
            lại tại đây nhé!
          </Text>
        </View>
      ) : (
        <View style={styles.vocabList}>
          {vocab.map((item) => (
            <View key={item.id} style={styles.vocabCard}>
              <View style={styles.vocabTop}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.vocabPhrase}>{item.phrase}</Text>
                  <Text style={styles.vocabMeaning}>{item.meaningVi}</Text>
                </View>
                <View style={styles.actions}>
                  <Pressable
                    onPress={() =>
                      speakReply(item.phrase, defaultVoicePersona, 'neutral')
                    }
                    style={styles.iconBtn}
                    hitSlop={6}
                  >
                    <Ionicons name="volume-high" size={18} color="#38BDF8" />
                  </Pressable>
                  <Pressable
                    onPress={() => onDeleteVocab(item.id)}
                    style={styles.iconBtn}
                    hitSlop={6}
                  >
                    <Ionicons name="trash-outline" size={18} color="#F87171" />
                  </Pressable>
                </View>
              </View>
              {item.example ? (
                <Text style={styles.vocabExample}>“{item.example}”</Text>
              ) : null}
              <Text style={styles.vocabMeta}>Gợi ý bởi {item.personaName}</Text>
            </View>
          ))}
        </View>
      )}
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
    paddingBottom: 32,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    color: '#F8FAFC',
  },
  subtitle: {
    fontSize: 13.5,
    color: '#94A3B8',
    marginTop: 4,
    marginBottom: 18,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  statCard: {
    width: '48%',
    backgroundColor: '#131C31',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: '#1E293B',
  },
  statEmoji: {
    fontSize: 22,
  },
  statValue: {
    fontSize: 24,
    fontWeight: '800',
    color: '#F8FAFC',
    marginTop: 6,
  },
  statLabel: {
    fontSize: 12.5,
    color: '#94A3B8',
    marginTop: 2,
  },
  sectionHeader: {
    marginTop: 24,
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#E2E8F0',
  },
  emptyBox: {
    backgroundColor: '#131C31',
    borderRadius: 18,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#1E293B',
    gap: 8,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#E2E8F0',
  },
  emptyDesc: {
    fontSize: 13,
    color: '#94A3B8',
    textAlign: 'center',
    lineHeight: 19,
  },
  vocabList: {
    gap: 12,
  },
  vocabCard: {
    backgroundColor: '#131C31',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#1E293B',
  },
  vocabTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  vocabPhrase: {
    fontSize: 16,
    fontWeight: '700',
    color: '#7DD3FC',
  },
  vocabMeaning: {
    fontSize: 13.5,
    color: '#E2E8F0',
    marginTop: 3,
  },
  actions: {
    flexDirection: 'row',
    gap: 6,
  },
  iconBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#1E293B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  vocabExample: {
    fontSize: 13,
    fontStyle: 'italic',
    color: '#94A3B8',
    marginTop: 8,
  },
  vocabMeta: {
    fontSize: 11.5,
    color: '#64748B',
    marginTop: 6,
  },
});
