import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PERSONAS } from '../data/personas';
import { Persona, PersonaId } from '../types';

interface Props {
  visible: boolean;
  selectedId: PersonaId;
  onSelect: (persona: Persona) => void;
  onClose: () => void;
}

export function PersonaPickerModal({
  visible,
  selectedId,
  onSelect,
  onClose,
}: Props) {
  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <View>
            <Text style={styles.title}>Chọn tính cách AI</Text>
            <Text style={styles.subtitle}>
              Mỗi nhân vật có kiểu nói chuyện & độ dễ cáu khác nhau
            </Text>
          </View>
          <Pressable onPress={onClose} style={styles.closeBtn}>
            <Ionicons name="close" size={22} color="#E2E8F0" />
          </Pressable>
        </View>

        <ScrollView
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
        >
          {PERSONAS.map((persona) => {
            const active = persona.id === selectedId;
            return (
              <Pressable
                key={persona.id}
                onPress={() => {
                  onSelect(persona);
                  onClose();
                }}
                style={({ pressed }) => [
                  styles.card,
                  active && {
                    borderColor: persona.accentColor,
                    backgroundColor: '#1E293B',
                  },
                  pressed && { opacity: 0.88, transform: [{ scale: 0.99 }] },
                ]}
              >
                <View style={styles.cardTop}>
                  <View
                    style={[
                      styles.avatarWrap,
                      { backgroundColor: `${persona.accentColor}22` },
                    ]}
                  >
                    <Text style={styles.avatar}>{persona.avatarEmoji}</Text>
                  </View>
                  <View style={styles.cardInfo}>
                    <View style={styles.nameRow}>
                      <Text style={styles.name}>{persona.name}</Text>
                      {active && (
                        <View
                          style={[
                            styles.activeBadge,
                            { backgroundColor: persona.accentColor },
                          ]}
                        >
                          <Text style={styles.activeBadgeText}>Đang chọn</Text>
                        </View>
                      )}
                    </View>
                    <Text style={styles.role}>{persona.role}</Text>
                  </View>
                </View>

                <Text style={styles.tagline}>“{persona.tagline}”</Text>
                <Text style={styles.desc}>{persona.description}</Text>

                <View style={styles.triggerBox}>
                  <Ionicons
                    name="flame-outline"
                    size={15}
                    color={persona.accentColor}
                  />
                  <Text style={styles.triggerText}>
                    {persona.angerTriggerDesc}
                  </Text>
                </View>

                <View style={styles.patienceRow}>
                  <Text style={styles.patienceLabel}>Độ kiên nhẫn khởi đầu</Text>
                  <Text
                    style={[
                      styles.patienceValue,
                      { color: persona.accentColor },
                    ]}
                  >
                    {persona.defaultPatience}/100
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </ScrollView>
      </SafeAreaView>
    </Modal>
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
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#1E293B',
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: '#F8FAFC',
  },
  subtitle: {
    fontSize: 13,
    color: '#94A3B8',
    marginTop: 2,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#1E293B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: {
    padding: 16,
    gap: 14,
    paddingBottom: 32,
  },
  card: {
    backgroundColor: '#131C31',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1.5,
    borderColor: '#1E293B',
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatarWrap: {
    width: 52,
    height: 52,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatar: {
    fontSize: 28,
  },
  cardInfo: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  name: {
    fontSize: 18,
    fontWeight: '700',
    color: '#F8FAFC',
  },
  activeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  activeBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  role: {
    fontSize: 13,
    color: '#94A3B8',
    marginTop: 2,
  },
  tagline: {
    fontSize: 14,
    fontWeight: '600',
    color: '#E2E8F0',
    marginTop: 12,
  },
  desc: {
    fontSize: 13,
    color: '#94A3B8',
    lineHeight: 19,
    marginTop: 6,
  },
  triggerBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 12,
    backgroundColor: '#0F172A',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
  },
  triggerText: {
    flex: 1,
    fontSize: 12,
    color: '#CBD5E1',
  },
  patienceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 10,
  },
  patienceLabel: {
    fontSize: 12,
    color: '#64748B',
  },
  patienceValue: {
    fontSize: 12,
    fontWeight: '700',
  },
});
