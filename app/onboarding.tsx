import { useState, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Colors } from '../constants/colors';
import { VineyardProfile, Coords, VarietyPlanting } from '../types';
import { ONBOARDING_VARIETY_SUGGESTIONS } from '../data/varietyData';

const SOIL_TYPES = ['Piaszczysta', 'Piaszczysto-gliniasta', 'Gliniasta', 'Gliniasto-ilasta', 'Ilasta', 'Kamienista', 'Nie wiem'];

type Step = 1 | 2 | 3;

function StepIndicator({ current, total }: { current: Step; total: number }) {
  return (
    <View style={styles.stepIndicator}>
      {Array.from({ length: total }, (_, i) => (
        <View
          key={i}
          style={[
            styles.stepDot,
            i + 1 === current && styles.stepDotActive,
            i + 1 < current && styles.stepDotDone,
          ]}
        />
      ))}
    </View>
  );
}

function FieldLabel({ label, required }: { label: string; required?: boolean }) {
  return (
    <Text style={styles.fieldLabel}>
      {label}
      {required && <Text style={{ color: Colors.danger }}> *</Text>}
    </Text>
  );
}

function InputField({
  value,
  onChangeText,
  placeholder,
  keyboardType,
}: {
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
  keyboardType?: 'default' | 'decimal-pad';
}) {
  return (
    <TextInput
      style={styles.input}
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      placeholderTextColor={Colors.textTertiary}
      keyboardType={keyboardType ?? 'default'}
    />
  );
}

export default function OnboardingScreen() {
  const [step, setStep] = useState<Step>(1);

  const [name, setName] = useState('');
  const [location, setLocation] = useState('');
  const [sizeHa, setSizeHa] = useState('');
  const [pinnedCoords, setPinnedCoords] = useState<Coords | null>(null);

  // When returning from pick-location, read saved coords
  useFocusEffect(useCallback(() => {
    AsyncStorage.getItem('vineo_temp_coords').then((raw) => {
      if (raw) {
        const parsed = JSON.parse(raw) as { coords: Coords; address: string };
        setPinnedCoords(parsed.coords);
        if (!location && parsed.address) setLocation(parsed.address);
      }
    });
  }, []));

  const [varietyInput, setVarietyInput] = useState('');
  const [varieties, setVarieties] = useState<string[]>([]);
  // Planting data per variety: key = variety name
  const [plantings, setPlantings] = useState<Record<string, { year: string; month: string; ageAtPlanting: string }>>({});
  const [hasIrrigation, setHasIrrigation] = useState(false);
  const [soilType, setSoilType] = useState('');
  const [soilPH, setSoilPH] = useState('');

  const addVariety = (v: string) => {
    const trimmed = v.trim();
    if (trimmed && !varieties.includes(trimmed)) {
      setVarieties([...varieties, trimmed]);
      setPlantings((prev) => ({ ...prev, [trimmed]: { year: '', month: '', ageAtPlanting: '1' } }));
    }
    setVarietyInput('');
  };

  const removeVariety = (v: string) => {
    setVarieties(varieties.filter((x) => x !== v));
    setPlantings((prev) => { const n = { ...prev }; delete n[v]; return n; });
  };

  const updatePlanting = (variety: string, field: 'year' | 'month' | 'ageAtPlanting', value: string) => {
    setPlantings((prev) => ({ ...prev, [variety]: { ...prev[variety], [field]: value } }));
  };

  const handleNext = () => {
    if (step === 1) {
      if (!name.trim()) {
        Alert.alert('Wymagane', 'Wpisz nazwę swojej winnicy.');
        return;
      }
      setStep(2);
    } else if (step === 2) {
      setStep(3);
    }
  };

  const handleFinish = async () => {
    const varietyPlantings: VarietyPlanting[] = varieties
      .map((v) => {
        const p = plantings[v];
        if (!p?.year) return null;
        const year = parseInt(p.year);
        if (isNaN(year)) return null;
        return {
          variety:              v,
          plantingYear:         year,
          plantingMonth:        p.month ? parseInt(p.month) : undefined,
          ageAtPlantingYears:   p.ageAtPlanting ? parseInt(p.ageAtPlanting) : 1,
        } as VarietyPlanting;
      })
      .filter((x): x is VarietyPlanting => x !== null);

    const profile: VineyardProfile = {
      id: `v${Date.now()}`,
      name: name.trim() || 'My Vineyard',
      location: location.trim(),
      coords: pinnedCoords ?? undefined,
      varieties,
      varietyPlantings: varietyPlantings.length > 0 ? varietyPlantings : undefined,
      sizeHa: parseFloat(sizeHa) || 0,
      hasIrrigation,
      soilType: soilType || 'Unknown',
      soilPH: soilPH ? parseFloat(soilPH) : undefined,
      createdAt: new Date().toISOString().split('T')[0],
    };
    await AsyncStorage.removeItem('vineo_temp_coords');
    await AsyncStorage.setItem('vineyard_profile', JSON.stringify(profile));
    router.replace('/(tabs)');
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
        >
          {/* Logo/brand */}
          <View style={styles.brandRow}>
            <View style={styles.logoMark}>
              <Ionicons name="leaf" size={20} color={Colors.textInverse} />
            </View>
            <Text style={styles.brandName}>Vineo</Text>
          </View>

          <StepIndicator current={step} total={3} />

          {/* Step 1: Welcome + basic info */}
          {step === 1 && (
            <View>
              <Text style={styles.stepTitle}>Skonfiguruj winnicę</Text>
              <Text style={styles.stepSubtitle}>
                Powiedz nam o swojej winnicy, aby Vineo mogło generować trafne rekomendacje i alerty ryzyka.
              </Text>

              <FieldLabel label="Nazwa winnicy" required />
              <InputField
                value={name}
                onChangeText={setName}
                placeholder="np. Winnica Zachodnia"
              />

              <FieldLabel label="Lokalizacja" />
              <InputField
                value={location}
                onChangeText={setLocation}
                placeholder="np. Zielona Góra, Polska"
              />
              <Pressable
                style={[styles.mapPinButton, pinnedCoords && styles.mapPinButtonActive]}
                onPress={() => router.push('/pick-location?returnTo=onboarding')}
              >
                <Ionicons
                  name="location"
                  size={16}
                  color={pinnedCoords ? Colors.wine : Colors.textSecondary}
                />
                <Text style={[styles.mapPinText, pinnedCoords && styles.mapPinTextActive]}>
                  {pinnedCoords
                    ? `📍 ${pinnedCoords.lat.toFixed(4)}, ${pinnedCoords.lon.toFixed(4)} — dotknij, aby zmienić`
                    : 'Oznacz dokładną lokalizację na mapie'}
                </Text>
                {!pinnedCoords && <Ionicons name="chevron-forward" size={14} color={Colors.textTertiary} />}
              </Pressable>

              <FieldLabel label="Powierzchnia (hektary)" />
              <InputField
                value={sizeHa}
                onChangeText={setSizeHa}
                placeholder="np. 0.5"
                keyboardType="decimal-pad"
              />
            </View>
          )}

          {/* Step 2: Varieties & irrigation */}
          {step === 2 && (
            <View>
              <Text style={styles.stepTitle}>Odmiany i nawadnianie</Text>
              <Text style={styles.stepSubtitle}>
                Pomaga Vineo kalibrować wrażliwość na choroby i timing faz wzrostu.
              </Text>

              <FieldLabel label="Odmiany winogron" />
              <View style={styles.varietyInputRow}>
                <TextInput
                  style={[styles.input, { flex: 1 }]}
                  value={varietyInput}
                  onChangeText={setVarietyInput}
                  placeholder="Wpisz odmianę i kliknij Dodaj"
                  placeholderTextColor={Colors.textTertiary}
                  onSubmitEditing={() => addVariety(varietyInput)}
                  returnKeyType="done"
                />
                <Pressable
                  style={styles.addVarietyBtn}
                  onPress={() => addVariety(varietyInput)}
                >
                  <Text style={styles.addVarietyBtnText}>Dodaj</Text>
                </Pressable>
              </View>

              {/* Suggestions — full KB variety list */}
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.suggestions}>
                {ONBOARDING_VARIETY_SUGGESTIONS.filter((v) => !varieties.includes(v)).map((v) => (
                  <Pressable key={v} style={styles.suggestion} onPress={() => addVariety(v)}>
                    <Text style={styles.suggestionText}>{v}</Text>
                  </Pressable>
                ))}
              </ScrollView>

              {/* Selected varieties + planting dates */}
              {varieties.length > 0 && (
                <View style={styles.plantingList}>
                  {varieties.map((v) => {
                    const p = plantings[v] ?? { year: '', month: '', ageAtPlanting: '1' };
                    const plantYear = parseInt(p.year);
                    const ageAtPlant = parseInt(p.ageAtPlanting) || 1;
                    const vineAge = p.year && !isNaN(plantYear)
                      ? new Date().getFullYear() - plantYear + ageAtPlant
                      : null;
                    return (
                      <View key={v} style={styles.plantingCard}>
                        <View style={styles.plantingCardHeader}>
                          <View style={styles.tag}>
                            <Text style={styles.tagText}>{v}</Text>
                          </View>
                          {vineAge != null && (
                            <Text style={styles.vineAgeLabel}>~{vineAge} yr old</Text>
                          )}
                          <Pressable onPress={() => removeVariety(v)} style={styles.removeBtn}>
                            <Ionicons name="close-circle" size={18} color={Colors.textTertiary} />
                          </Pressable>
                        </View>
                        <View style={styles.plantingRow}>
                          <View style={styles.plantingField}>
                            <Text style={styles.plantingLabel}>Rok sadzenia *</Text>
                            <TextInput
                              style={styles.plantingInput}
                              value={p.year}
                              onChangeText={(val) => updatePlanting(v, 'year', val)}
                              placeholder="e.g. 2020"
                              placeholderTextColor={Colors.textTertiary}
                              keyboardType="number-pad"
                              maxLength={4}
                            />
                          </View>
                          <View style={styles.plantingField}>
                            <Text style={styles.plantingLabel}>Miesiąc</Text>
                            <TextInput
                              style={styles.plantingInput}
                              value={p.month}
                              onChangeText={(val) => updatePlanting(v, 'month', val)}
                              placeholder="1–12"
                              placeholderTextColor={Colors.textTertiary}
                              keyboardType="number-pad"
                              maxLength={2}
                            />
                          </View>
                          <View style={styles.plantingField}>
                            <Text style={styles.plantingLabel}>Wiek sadzonki</Text>
                            <TextInput
                              style={styles.plantingInput}
                              value={p.ageAtPlanting}
                              onChangeText={(val) => updatePlanting(v, 'ageAtPlanting', val)}
                              placeholder="1"
                              placeholderTextColor={Colors.textTertiary}
                              keyboardType="number-pad"
                              maxLength={1}
                            />
                          </View>
                        </View>
                      </View>
                    );
                  })}
                </View>
              )}

              {/* Irrigation */}
              <View style={styles.switchRow}>
                <View>
                  <Text style={styles.switchLabel}>Nawadnianie kroplowe</Text>
                  <Text style={styles.switchHint}>Wpływa na obliczenia stresu wodnego</Text>
                </View>
                <Switch
                  value={hasIrrigation}
                  onValueChange={setHasIrrigation}
                  trackColor={{ false: Colors.border, true: Colors.wineBorder }}
                  thumbColor={hasIrrigation ? Colors.wine : Colors.surface}
                />
              </View>
            </View>
          )}

          {/* Step 3: Soil info */}
          {step === 3 && (
            <View>
              <Text style={styles.stepTitle}>Podstawy gleby</Text>
              <Text style={styles.stepSubtitle}>
                Nawet przybliżone dane pomagają Vineo kalibrować wskaźniki stresu wodnego i ryzyka niedoborów.
              </Text>

              <FieldLabel label="Typ gleby" />
              <View style={styles.soilGrid}>
                {SOIL_TYPES.map((type) => (
                  <Pressable
                    key={type}
                    style={[
                      styles.soilOption,
                      soilType === type && styles.soilOptionActive,
                    ]}
                    onPress={() => setSoilType(type)}
                  >
                    <Text
                      style={[
                        styles.soilOptionText,
                        soilType === type && styles.soilOptionTextActive,
                      ]}
                    >
                      {type}
                    </Text>
                  </Pressable>
                ))}
              </View>

              <FieldLabel label="pH gleby (opcjonalne — z badania laboratoryjnego)" />
              <InputField
                value={soilPH}
                onChangeText={setSoilPH}
                placeholder="np. 6.5"
                keyboardType="decimal-pad"
              />

              <View style={styles.infoBox}>
                <Ionicons name="leaf-outline" size={16} color={Colors.sage} />
                <Text style={styles.infoBoxText}>
                  Szczegółowe wyniki badań gleby i notatki terroir możesz dodać później w zakładce Alerty.
                </Text>
              </View>
            </View>
          )}

          {/* Navigation */}
          <View style={styles.navRow}>
            {step > 1 ? (
              <Pressable style={styles.backButton} onPress={() => setStep((step - 1) as Step)}>
                <Ionicons name="arrow-back" size={16} color={Colors.textSecondary} />
                <Text style={styles.backButtonText}>Wstecz</Text>
              </Pressable>
            ) : (
              <View />
            )}

            {step < 3 ? (
              <Pressable style={styles.nextButton} onPress={handleNext}>
                <Text style={styles.nextButtonText}>Dalej</Text>
                <Ionicons name="arrow-forward" size={16} color={Colors.textInverse} />
              </Pressable>
            ) : (
              <Pressable style={styles.nextButton} onPress={handleFinish}>
                <Text style={styles.nextButtonText}>Zaczynamy</Text>
                <Ionicons name="checkmark" size={16} color={Colors.textInverse} />
              </Pressable>
            )}
          </View>

          {step === 1 && (
            <Pressable style={styles.skipLink} onPress={handleFinish}>
              <Text style={styles.skipLinkText}>Pomiń konfigurację — użyj danych demo</Text>
            </Pressable>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  scroll: { paddingHorizontal: 24, paddingTop: 12, paddingBottom: 40 },

  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 32,
  },
  logoMark: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: Colors.wine,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandName: {
    fontSize: 22,
    fontWeight: '700',
    color: Colors.textPrimary,
    letterSpacing: -0.5,
  },

  stepIndicator: { flexDirection: 'row', gap: 6, marginBottom: 32 },
  stepDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.border,
  },
  stepDotActive: { width: 24, backgroundColor: Colors.wine },
  stepDotDone: { backgroundColor: Colors.wineBorder },

  stepTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: Colors.textPrimary,
    letterSpacing: -0.5,
    marginBottom: 8,
  },
  stepSubtitle: {
    fontSize: 15,
    color: Colors.textSecondary,
    lineHeight: 22,
    marginBottom: 28,
  },

  fieldLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textTertiary,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    marginBottom: 8,
    marginTop: 20,
  },
  input: {
    backgroundColor: Colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: 14,
    paddingVertical: 13,
    fontSize: 15,
    color: Colors.textPrimary,
  },

  // Varieties
  varietyInputRow: { flexDirection: 'row', gap: 10 },
  addVarietyBtn: {
    backgroundColor: Colors.wine,
    borderRadius: 12,
    paddingHorizontal: 18,
    justifyContent: 'center',
  },
  addVarietyBtnText: {
    color: Colors.textInverse,
    fontSize: 14,
    fontWeight: '600',
  },
  suggestions: { marginTop: 10, marginBottom: 4 },
  suggestion: {
    backgroundColor: Colors.surface,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginRight: 8,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  suggestionText: { fontSize: 13, color: Colors.textSecondary },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.wineFaded,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: Colors.wineBorder,
  },
  tagText: { fontSize: 13, color: Colors.wine, fontWeight: '500' },

  // Switch
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 14,
    marginTop: 24,
  },
  switchLabel: { fontSize: 14, fontWeight: '500', color: Colors.textPrimary },
  switchHint: { fontSize: 12, color: Colors.textTertiary, marginTop: 2 },

  // Soil
  soilGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  soilOption: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  soilOptionActive: {
    borderColor: Colors.wine,
    backgroundColor: Colors.wineFaded,
  },
  soilOptionText: { fontSize: 13, color: Colors.textSecondary },
  soilOptionTextActive: { color: Colors.wine, fontWeight: '600' },

  // Info box
  infoBox: {
    flexDirection: 'row',
    gap: 10,
    backgroundColor: Colors.sageLight,
    borderRadius: 12,
    padding: 14,
    marginTop: 24,
    borderWidth: 1,
    borderColor: Colors.sageBorder,
  },
  infoBoxText: {
    flex: 1,
    fontSize: 13,
    color: Colors.sage,
    lineHeight: 19,
  },

  // Navigation
  navRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 36,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 12,
    paddingHorizontal: 4,
  },
  backButtonText: { fontSize: 15, color: Colors.textSecondary },
  nextButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.wine,
    borderRadius: 12,
    paddingHorizontal: 24,
    paddingVertical: 14,
    shadowColor: Colors.wine,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 4,
  },
  nextButtonText: { fontSize: 15, fontWeight: '600', color: Colors.textInverse },

  skipLink: { alignItems: 'center', marginTop: 20, paddingVertical: 8 },
  skipLinkText: { fontSize: 13, color: Colors.textTertiary },

  plantingList: { gap: 12 },
  plantingCard: {
    backgroundColor: Colors.surface, borderRadius: 12,
    borderWidth: 1, borderColor: Colors.border, padding: 12,
  },
  plantingCardHeader: {
    flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10,
  },
  vineAgeLabel: { fontSize: 12, color: Colors.sage, fontWeight: '600', flex: 1 },
  removeBtn: { padding: 2 },
  plantingRow: { flexDirection: 'row', gap: 8 },
  plantingField: { flex: 1 },
  plantingLabel: {
    fontSize: 10, fontWeight: '600', color: Colors.textTertiary,
    letterSpacing: 0.4, textTransform: 'uppercase', marginBottom: 4,
  },
  plantingInput: {
    backgroundColor: Colors.background, borderRadius: 8,
    borderWidth: 1, borderColor: Colors.border,
    paddingHorizontal: 10, paddingVertical: 8,
    fontSize: 14, color: Colors.textPrimary, textAlign: 'center',
  },

  mapPinButton: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    marginTop: 10, paddingVertical: 12, paddingHorizontal: 14,
    borderRadius: 12, borderWidth: 1, borderColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  mapPinButtonActive: {
    borderColor: Colors.wineBorder, backgroundColor: Colors.wineFaded,
  },
  mapPinText: { flex: 1, fontSize: 13, color: Colors.textSecondary },
  mapPinTextActive: { color: Colors.wine, fontWeight: '500' },
});
