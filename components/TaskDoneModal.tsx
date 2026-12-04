import { useState } from 'react';
import {
  View, Text, ScrollView, Pressable, StyleSheet,
  TextInput, Modal, Image, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as Haptics from 'expo-haptics';
import { Colors } from '../constants/colors';
import { GeneratedTask } from '../services/weeklyTasks';

// ── Question definitions ──────────────────────────────────────────────────────

export interface QuickQuestion {
  id:       string;
  question: string;
  options:  string[];
}

function getQuestionsForTask(task: GeneratedTask): QuickQuestion[] {
  const title = task.title.toLowerCase();
  const src   = task.source;
  const cat   = task.category;

  // Disease inspections
  if (src === 'disease' || title.includes('inspekcja') || title.includes('monitoring')) {
    if (title.includes('mączniak rzekomy') || title.includes('downy')) {
      return [
        { id: 'q1', question: 'Objawy na spodzie liści?', options: ['Biały nalot — wyraźny', 'Biały nalot — słaby', 'Plamy bez nalotu', 'Brak objawów'] },
        { id: 'q2', question: 'Odsetek liści z objawami?', options: ['0% — czysto', '< 5%', '5–10%', '> 10%'] },
      ];
    }
    if (title.includes('mączniak właściwy') || title.includes('powdery')) {
      return [
        { id: 'q1', question: 'Widoczny szarawy nalot?', options: ['Tak — wyraźny', 'Tak — punktowy', 'Nie', 'Niepewne'] },
        { id: 'q2', question: 'Gdzie objawy?', options: ['Liście', 'Pędy/wierzchołki', 'Grona', 'Nie znaleziono'] },
      ];
    }
    if (title.includes('szara pleśń') || title.includes('botrytis')) {
      return [
        { id: 'q1', question: 'Stan gronów?', options: ['Czyste', 'Pojedyncze jagody', 'Całe grono', 'Nie sprawdzano'] },
        { id: 'q2', question: 'Widoczna szara sporulacja?', options: ['Tak — pylący nalot', 'Brązowienie bez nalotu', 'Brak', 'Trudno ocenić'] },
      ];
    }
    if (title.includes('czarna zgnilizna') || title.includes('black rot')) {
      return [
        { id: 'q1', question: 'Czy znalazłeś zmumifikowane jagody?', options: ['Tak — wiele', 'Tak — pojedyncze', 'Nie', 'Nie sprawdzano'] },
        { id: 'q2', question: 'Plamy na liściach z punkcikami?', options: ['Tak — wyraźne', 'Tak — słabe', 'Nie', 'Trudno ocenić'] },
      ];
    }
    // Generic disease/monitoring
    return [
      { id: 'q1', question: 'Czy znalazłeś niepokojące objawy?', options: ['Tak — wyraźne', 'Tak — wczesne', 'Nie — czysto', 'Trudno ocenić'] },
      { id: 'q2', question: 'Stan winnicy ogólnie?', options: ['Dobry', 'Wymaga uwagi', 'Niepokojący', 'Taki jak ostatnio'] },
    ];
  }

  // Spray tasks
  if (cat === 'spray' || title.includes('oprysk')) {
    return [
      { id: 'q1', question: 'Warunki podczas zabiegu?', options: ['Idealne', 'Akceptowalne', 'Silny wiatr', 'Zbyt gorąco'] },
      { id: 'q2', question: 'Pokrycie roślin?', options: ['Pełne — obie strony', 'Dobre', 'Częściowe', 'Przerwano'] },
    ];
  }

  // Canopy management
  if (cat === 'canopy' || title.includes('odlistni') || title.includes('pozycjon') || title.includes('pędów')) {
    return [
      { id: 'q1', question: 'Zakres wykonanych prac?', options: ['Cała winnica', 'Większość rzędów', 'Kilka rzędów', 'Tylko inspekcja'] },
      { id: 'q2', question: 'Wigor roślin?', options: ['Bardzo dobry', 'Dobry', 'Słabszy niż zwykle', 'Różny w rzędach'] },
    ];
  }

  // Harvest related
  if (cat === 'harvest' || title.includes('brix') || title.includes('zbiór')) {
    return [
      { id: 'q1', question: 'Wynik pomiaru Brix?', options: ['Poniżej celu', 'Blisko celu', 'Osiągnięto cel', 'Powyżej celu'] },
      { id: 'q2', question: 'Smak pestek?', options: ['Zielone/gorzkie', 'Lekko brązowe', 'Brązowe — dojrzałe', 'Jeszcze nie sprawdzono'] },
    ];
  }

  // Soil/irrigation
  if (cat === 'soil' || title.includes('nawadni') || title.includes('wodny')) {
    return [
      { id: 'q1', question: 'Wilgotność gleby na głębokości 15cm?', options: ['Sucha — potrzeba nawodnienia', 'Lekko sucha', 'Odpowiednia', 'Mokra'] },
    ];
  }

  // Generic observation
  return [
    { id: 'q1', question: 'Stan roślin po inspekcji?', options: ['Dobry', 'Wymaga obserwacji', 'Niepokojący', 'Trudno ocenić'] },
  ];
}

// ── Props ─────────────────────────────────────────────────────────────────────

interface Props {
  task:      GeneratedTask | null;
  varieties: string[];          // from vineyard profile
  onClose:   () => void;
  onSave:    (data: DoneData) => void;
}

export interface DoneData {
  task:       GeneratedTask;
  varieties:  string[];         // selected varieties (empty = Wszystkie)
  answers:    Record<string, string>;
  comment:    string;
  imageUri?:  string;
}

// ── Component ─────────────────────────────────────────────────────────────────

export function TaskDoneModal({ task, varieties, onClose, onSave }: Props) {
  const [selectedVarieties, setSelectedVarieties] = useState<string[]>([]);
  const [answers, setAnswers]                 = useState<Record<string, string>>({});
  const [comment, setComment]                 = useState('');
  const [imageUri, setImageUri]               = useState<string | undefined>(undefined);

  if (!task) return null;

  const questions = getQuestionsForTask(task);

  const handlePhoto = async () => {
    const res = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.8 });
    if (!res.canceled && res.assets[0]) setImageUri(res.assets[0].uri);
  };
  const handleGallery = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
    if (!res.canceled && res.assets[0]) setImageUri(res.assets[0].uri);
  };

  const handleSave = async () => {
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    onSave({ task, varieties: selectedVarieties, answers, comment, imageUri });
  };

  const toggleVariety = (v: string) => {
    setSelectedVarieties((prev) =>
      prev.includes(v) ? prev.filter((x) => x !== v) : [...prev, v]
    );
  };

  const allSelected = selectedVarieties.length === 0;

  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <Pressable onPress={onClose}>
            <Text style={styles.cancel}>Anuluj</Text>
          </Pressable>
          <Text style={styles.title} numberOfLines={1}>Zapisz do dziennika</Text>
          <Pressable onPress={handleSave}>
            <Text style={styles.save}>Zapisz</Text>
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          {/* Task label */}
          <View style={styles.taskLabel}>
            <View style={[styles.taskDot, { backgroundColor: task.priorityColor }]} />
            <Text style={styles.taskTitle}>{task.title}</Text>
          </View>

          {/* Variety multi-select */}
          {varieties.length > 0 && (
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>
                Dotyczy odmiany
                {selectedVarieties.length > 0 && (
                  <Text style={styles.sectionLabelSub}> — zaznaczono: {selectedVarieties.join(', ')}</Text>
                )}
              </Text>
              <View style={styles.chipsWrap}>
                {/* "Wszystkie" chip — deselects individual picks */}
                <Pressable
                  style={[styles.chip, allSelected && styles.chipActive]}
                  onPress={() => setSelectedVarieties([])}>
                  <Text style={[styles.chipText, allSelected && styles.chipTextActive]}>
                    Wszystkie
                  </Text>
                </Pressable>
                {varieties.map((v) => {
                  const active = selectedVarieties.includes(v);
                  return (
                    <Pressable key={v}
                      style={[styles.chip, active && styles.chipActive]}
                      onPress={() => toggleVariety(v)}>
                      {active && <Ionicons name="checkmark" size={13} color={Colors.wine} />}
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>{v}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          )}

          {/* Quick questions */}
          {questions.map((q) => (
            <View key={q.id} style={styles.section}>
              <Text style={styles.sectionLabel}>{q.question}</Text>
              <View style={styles.optionsGrid}>
                {q.options.map((opt) => {
                  const selected = answers[q.id] === opt;
                  return (
                    <Pressable key={opt}
                      style={[styles.option, selected && styles.optionSelected]}
                      onPress={() => setAnswers((prev) => ({ ...prev, [q.id]: opt }))}>
                      <View style={[styles.optionDot, selected && styles.optionDotSelected]} />
                      <Text style={[styles.optionText, selected && styles.optionTextSelected]}>
                        {opt}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ))}

          {/* Comment */}
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>Komentarz (opcjonalnie)</Text>
            <TextInput
              style={styles.commentInput}
              value={comment}
              onChangeText={setComment}
              placeholder="Co zaobserwowałeś? Dodatkowe uwagi…"
              placeholderTextColor={Colors.textTertiary}
              multiline
              numberOfLines={3}
              textAlignVertical="top"
            />
          </View>

          {/* Photo */}
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>Zdjęcie (opcjonalnie)</Text>
            {imageUri ? (
              <View style={styles.photoPreview}>
                <Image source={{ uri: imageUri }} style={styles.photo} resizeMode="cover" />
                <Pressable style={styles.removePhoto} onPress={() => setImageUri(undefined)}>
                  <Ionicons name="close-circle" size={22} color={Colors.danger} />
                </Pressable>
              </View>
            ) : (
              <View style={styles.photoButtons}>
                <Pressable style={styles.photoBtn} onPress={handlePhoto}>
                  <Ionicons name="camera-outline" size={20} color={Colors.wine} />
                  <Text style={styles.photoBtnText}>Aparat</Text>
                </Pressable>
                <Pressable style={styles.photoBtn} onPress={handleGallery}>
                  <Ionicons name="images-outline" size={20} color={Colors.wine} />
                  <Text style={styles.photoBtnText}>Galeria</Text>
                </Pressable>
              </View>
            )}
          </View>

          {/* Save button */}
          <Pressable style={styles.saveBtn} onPress={handleSave}>
            <Ionicons name="checkmark-circle" size={18} color={Colors.textInverse} />
            <Text style={styles.saveBtnText}>Zapisz do dziennika</Text>
          </Pressable>

          <View style={{ height: 32 }} />
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },

  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingVertical: 14,
    backgroundColor: Colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: Colors.border,
  },
  title:  { flex: 1, fontSize: 15, fontWeight: '600', color: Colors.textPrimary, textAlign: 'center' },
  cancel: { fontSize: 15, color: Colors.textSecondary },
  save:   { fontSize: 15, fontWeight: '700', color: Colors.wine },

  scroll: { paddingHorizontal: 20, paddingTop: 16 },

  taskLabel: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 10,
    backgroundColor: Colors.surface, borderRadius: 12,
    padding: 14, marginBottom: 20,
    borderWidth: 1, borderColor: Colors.border,
  },
  taskDot:   { width: 8, height: 8, borderRadius: 4, marginTop: 5, flexShrink: 0 },
  taskTitle: { flex: 1, fontSize: 14, fontWeight: '600', color: Colors.textPrimary, lineHeight: 20 },

  section:      { marginBottom: 22 },
  sectionLabel: {
    fontSize: 11, fontWeight: '700', color: Colors.textTertiary,
    textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 10,
  },

  sectionLabelSub: { fontWeight: '400', textTransform: 'none', letterSpacing: 0, color: Colors.wine },
  // Variety chips — wrap layout for multi-select
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20,
    backgroundColor: Colors.surface, borderWidth: 1.5, borderColor: Colors.border,
  },
  chipActive:     { backgroundColor: Colors.wineFaded, borderColor: Colors.wine },
  chipText:       { fontSize: 13, color: Colors.textSecondary },
  chipTextActive: { color: Colors.wine, fontWeight: '700' },

  // Options
  optionsGrid: { gap: 8 },
  option: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: Colors.surface, borderRadius: 10,
    paddingHorizontal: 14, paddingVertical: 12,
    borderWidth: 1.5, borderColor: Colors.border,
  },
  optionSelected: { borderColor: Colors.wine, backgroundColor: Colors.wineFaded },
  optionDot: {
    width: 16, height: 16, borderRadius: 8,
    borderWidth: 2, borderColor: Colors.border,
    flexShrink: 0,
  },
  optionDotSelected: { borderColor: Colors.wine, backgroundColor: Colors.wine },
  optionText:         { flex: 1, fontSize: 14, color: Colors.textPrimary },
  optionTextSelected: { color: Colors.wine, fontWeight: '600' },

  // Comment
  commentInput: {
    backgroundColor: Colors.surface, borderRadius: 12,
    borderWidth: 1, borderColor: Colors.border,
    paddingHorizontal: 14, paddingVertical: 12,
    fontSize: 14, color: Colors.textPrimary,
    minHeight: 80,
  },

  // Photo
  photoButtons: { flexDirection: 'row', gap: 12 },
  photoBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: Colors.wineFaded, borderRadius: 12,
    paddingVertical: 14, borderWidth: 1, borderColor: Colors.wineBorder,
  },
  photoBtnText:  { fontSize: 14, fontWeight: '600', color: Colors.wine },
  photoPreview:  { position: 'relative' },
  photo:         { width: '100%', height: 180, borderRadius: 12 },
  removePhoto: {
    position: 'absolute', top: 8, right: 8,
    backgroundColor: Colors.surface, borderRadius: 11,
  },

  // Save button
  saveBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10,
    backgroundColor: Colors.wine, borderRadius: 14, paddingVertical: 17,
    shadowColor: Colors.wine, shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3, shadowRadius: 10, elevation: 4,
  },
  saveBtnText: { fontSize: 16, fontWeight: '700', color: Colors.textInverse },
});
