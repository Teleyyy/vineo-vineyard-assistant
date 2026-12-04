import { useState, useCallback } from 'react';
import {
  View,
  Text,
  Image,
  ScrollView,
  Pressable,
  StyleSheet,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../../constants/colors';
import { LogEntry, EntryType } from '../../types';
import { useLog } from '../../hooks/useLog';
import * as ImagePicker from 'expo-image-picker';

const TYPE_CONFIG: Record<EntryType, { label: string; icon: string; color: string; bg: string }> = {
  observation: { label: 'Obserwacja', icon: 'eye-outline',       color: Colors.sage,   bg: Colors.sageLight   },
  treatment:   { label: 'Zabieg',     icon: 'flask-outline',     color: Colors.wine,   bg: Colors.wineFaded   },
  note:        { label: 'Notatka',    icon: 'document-outline',  color: Colors.textSecondary, bg: Colors.surfaceWarm },
};

function LogCard({ entry, onDelete }: { entry: LogEntry; onDelete: (id: string) => void }) {
  const config  = TYPE_CONFIG[entry.type];
  const [showDelete, setShowDelete] = useState(false);
  const dateStr = new Date(entry.date).toLocaleDateString('pl-PL', {
    day: 'numeric', month: 'short', year: 'numeric',
  });

  const handleLongPress = async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setShowDelete((v) => !v);
  };

  const handleDelete = () => {
    Alert.alert('Usuń wpis', 'Na pewno chcesz usunąć ten wpis?', [
      { text: 'Anuluj', style: 'cancel', onPress: () => setShowDelete(false) },
      { text: 'Usuń', style: 'destructive', onPress: () => onDelete(entry.id) },
    ]);
  };

  return (
    <Pressable onLongPress={handleLongPress} delayLongPress={400}>
      <View style={styles.logCard}>
        <View style={styles.logCardLeft}>
          <View style={[styles.typeIcon, { backgroundColor: config.bg }]}>
            <Ionicons name={config.icon as any} size={16} color={config.color} />
          </View>
          <View style={styles.timelineLine} />
        </View>
        <View style={styles.logCardRight}>
          <View style={styles.logCardHeader}>
            <View style={styles.logCardHeaderLeft}>
              <Text style={[styles.typeLabel, { color: config.color }]}>{config.label}</Text>
              {entry.isSample && (
                <View style={styles.sampleBadge}>
                  <Text style={styles.sampleBadgeText}>Przykład</Text>
                </View>
              )}
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Text style={styles.logDate}>{dateStr}</Text>
              {showDelete && (
                <Pressable onPress={handleDelete} style={styles.deleteBtn}>
                  <Ionicons name="trash-outline" size={14} color={Colors.danger} />
                </Pressable>
              )}
            </View>
          </View>
          <Text style={styles.logTitle}>{entry.title}</Text>
          {entry.imageUri ? (
            <Image source={{ uri: entry.imageUri }} style={styles.logImage} resizeMode="cover" />
          ) : null}
          {entry.notes ? <Text style={styles.logNotes}>{entry.notes}</Text> : null}
          {entry.weather ? (
            <View style={styles.weatherRow}>
              <Ionicons name="thermometer-outline" size={12} color={Colors.textTertiary} />
              <Text style={styles.logWeather}>{entry.weather}</Text>
            </View>
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}

type NewEntry = { type: EntryType; title: string; notes: string };

function AddEntryModal({
  visible,
  onClose,
  onSave,
}: {
  visible: boolean;
  onClose: () => void;
  onSave: (entry: NewEntry) => void;
}) {
  const [type, setType] = useState<EntryType>('observation');
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');

  const handleSave = () => {
    if (!title.trim()) {
      Alert.alert('Missing title', 'Please add a title for this entry.');
      return;
    }
    onSave({ type, title: title.trim(), notes: notes.trim() });
    setTitle('');
    setNotes('');
    setType('observation');
  };

  const types: EntryType[] = ['observation', 'treatment', 'note'];

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.modalContainer}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={{ flex: 1 }}
        >
          {/* Modal header */}
          <View style={styles.modalHeader}>
            <Pressable onPress={onClose}>
              <Text style={styles.modalCancel}>Anuluj</Text>
            </Pressable>
            <Text style={styles.modalTitle}>Nowy wpis</Text>
            <Pressable onPress={handleSave}>
              <Text style={styles.modalSave}>Zapisz</Text>
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.modalContent}>
            {/* Type selector */}
            <Text style={styles.modalFieldLabel}>Typ wpisu</Text>
            <View style={styles.typeSelector}>
              {types.map((t) => {
                const cfg = TYPE_CONFIG[t];
                const active = type === t;
                return (
                  <Pressable
                    key={t}
                    style={[
                      styles.typeOption,
                      active && { backgroundColor: cfg.bg, borderColor: cfg.color },
                    ]}
                    onPress={() => setType(t)}
                  >
                    <Ionicons
                      name={cfg.icon as any}
                      size={16}
                      color={active ? cfg.color : Colors.textTertiary}
                    />
                    <Text
                      style={[
                        styles.typeOptionText,
                        active && { color: cfg.color, fontWeight: '600' },
                      ]}
                    >
                      {cfg.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Title */}
            <Text style={styles.modalFieldLabel}>Tytuł</Text>
            <TextInput
              style={styles.textInput}
              placeholder="Co zaobserwowałeś lub wykonałeś?"
              placeholderTextColor={Colors.textTertiary}
              value={title}
              onChangeText={setTitle}
              maxLength={80}
            />

            {/* Notes */}
            <Text style={styles.modalFieldLabel}>Notatki (opcjonalne)</Text>
            <TextInput
              style={[styles.textInput, styles.textAreaInput]}
              placeholder="Dodaj szczegóły, pomiary, warunki pogodowe…"
              placeholderTextColor={Colors.textTertiary}
              value={notes}
              onChangeText={setNotes}
              multiline
              numberOfLines={4}
              textAlignVertical="top"
            />

            <Text style={styles.modalHint}>
              Data i godzina zostaną zapisane automatycznie.
            </Text>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

export default function LogScreen() {
  const { entries, load, addEntry, deleteEntry } = useLog();
  const [modalVisible, setModalVisible] = useState(false);
  const [filter, setFilter] = useState<EntryType | 'all'>('all');

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const sampleCount = entries.filter((e) => e.isSample).length;
  const realCount   = entries.filter((e) => !e.isSample).length;

  const handleSave = async (entry: NewEntry) => {
    const newEntry: LogEntry = {
      id:        `l${Date.now()}`,
      type:      entry.type,
      title:     entry.title,
      notes:     entry.notes || undefined,
      date:      new Date().toISOString().split('T')[0],
      isSample:  false,
    };
    await addEntry(newEntry);
    setModalVisible(false);
  };

  const filters: Array<{ key: EntryType | 'all'; label: string }> = [
    { key: 'all',         label: 'Wszystkie'   },
    { key: 'observation', label: 'Obserwacje'  },
    { key: 'treatment',   label: 'Zabiegi'     },
    { key: 'note',        label: 'Notatki'     },
  ];

  const filtered =
    filter === 'all' ? entries : entries.filter((e) => e.type === filter);

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.screenTitle}>Dziennik sezonu</Text>
            <Text style={styles.screenSubtitle}>
              {realCount > 0
                ? `${realCount} ${realCount === 1 ? 'wpis' : 'wpisy'} zapisane`
                : `${sampleCount} przykładowe wpisy — dodaj swój pierwszy wpis`}
            </Text>
          </View>
          <Pressable
            style={styles.addButton}
            onPress={() => setModalVisible(true)}
          >
            <Ionicons name="add" size={22} color={Colors.textInverse} />
          </Pressable>
        </View>

        {/* Filter bar */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.filterBar}
          contentContainerStyle={styles.filterContainer}
        >
          {filters.map((f) => (
            <Pressable
              key={f.key}
              style={[
                styles.filterChip,
                filter === f.key && styles.filterChipActive,
              ]}
              onPress={() => setFilter(f.key)}
            >
              <Text
                style={[
                  styles.filterChipText,
                  filter === f.key && styles.filterChipTextActive,
                ]}
              >
                {f.label}
              </Text>
            </Pressable>
          ))}
        </ScrollView>

        {/* Timeline */}
        {filtered.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="document-text-outline" size={40} color={Colors.textTertiary} />
            <Text style={styles.emptyTitle}>Brak wpisów</Text>
            <Text style={styles.emptyText}>
              Zacznij zapisywać obserwacje i zabiegi, aby budować historię sezonu.
            </Text>
          </View>
        ) : (
          <View style={styles.timeline}>
            {filtered.map((entry) => (
              <LogCard key={entry.id} entry={entry} onDelete={deleteEntry} />
            ))}
          </View>
        )}

        <View style={{ height: 16 }} />
      </ScrollView>

      <AddEntryModal
        visible={modalVisible}
        onClose={() => setModalVisible(false)}
        onSave={handleSave}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  scroll: { paddingHorizontal: 20, paddingBottom: 8 },

  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingTop: 16,
    marginBottom: 20,
  },
  screenTitle: {
    fontSize: 26,
    fontWeight: '700',
    color: Colors.textPrimary,
    letterSpacing: -0.5,
  },
  screenSubtitle: { fontSize: 13, color: Colors.textSecondary, marginTop: 4 },
  addButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.wine,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
    shadowColor: Colors.wine,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },

  // Filter bar
  filterBar: { marginBottom: 20, marginHorizontal: -4 },
  filterContainer: { gap: 8, paddingHorizontal: 4 },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  filterChipActive: {
    backgroundColor: Colors.wineFaded,
    borderColor: Colors.wineBorder,
  },
  filterChipText: { fontSize: 13, color: Colors.textSecondary },
  filterChipTextActive: { color: Colors.wine, fontWeight: '600' },

  // Timeline
  timeline: {},
  logCard: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 2,
  },
  logCardLeft: { alignItems: 'center', width: 36 },
  typeIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timelineLine: {
    flex: 1,
    width: 1.5,
    backgroundColor: Colors.border,
    marginTop: 4,
    marginBottom: -4,
  },
  logCardRight: {
    flex: 1,
    paddingBottom: 20,
  },
  logCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  typeLabel: { fontSize: 11, fontWeight: '700', letterSpacing: 0.4 },
  logDate: { fontSize: 12, color: Colors.textTertiary },
  logTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: Colors.textPrimary,
    lineHeight: 21,
    marginBottom: 4,
  },
  logNotes: {
    fontSize: 13,
    color: Colors.textSecondary,
    lineHeight: 19,
    marginBottom: 6,
  },
  weatherRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  logWeather: { fontSize: 12, color: Colors.textTertiary },
  logImage: {
    width: '100%', height: 160, borderRadius: 10,
    marginBottom: 8, marginTop: 6,
  },
  deleteBtn: {
    width: 28, height: 28, borderRadius: 14,
    backgroundColor: Colors.dangerLight,
    alignItems: 'center', justifyContent: 'center',
  },
  logCardHeaderLeft: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  sampleBadge: {
    backgroundColor: Colors.borderLight, borderRadius: 4,
    paddingHorizontal: 6, paddingVertical: 2,
  },
  sampleBadgeText: { fontSize: 10, color: Colors.textTertiary, fontWeight: '600' },

  // Empty
  emptyState: {
    alignItems: 'center',
    paddingTop: 60,
    paddingHorizontal: 40,
    gap: 12,
  },
  emptyTitle: { fontSize: 17, fontWeight: '600', color: Colors.textSecondary },
  emptyText: {
    fontSize: 14,
    color: Colors.textTertiary,
    textAlign: 'center',
    lineHeight: 21,
  },

  // Modal
  modalContainer: { flex: 1, backgroundColor: Colors.background },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  modalTitle: { fontSize: 16, fontWeight: '600', color: Colors.textPrimary },
  modalCancel: { fontSize: 15, color: Colors.textSecondary },
  modalSave: { fontSize: 15, color: Colors.wine, fontWeight: '600' },
  modalContent: { padding: 20 },
  modalFieldLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textTertiary,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    marginBottom: 10,
    marginTop: 20,
  },
  typeSelector: { flexDirection: 'row', gap: 8 },
  typeOption: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  typeOptionText: { fontSize: 12, color: Colors.textTertiary },
  textInput: {
    backgroundColor: Colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  textAreaInput: { height: 100, paddingTop: 12 },
  modalHint: {
    fontSize: 12,
    color: Colors.textTertiary,
    marginTop: 20,
    textAlign: 'center',
  },
});
