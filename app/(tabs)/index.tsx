import { useEffect, useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Colors } from '../../constants/colors';
import { VineyardProfile, DiseaseRisk } from '../../types';
import { useWeather } from '../../hooks/useWeather';
import { owmIconToEmoji, calculateDiseaseRisk } from '../../services/weather';
import { generateWeeklyTasks, currentBBCHLabel, GeneratedTask, estimateBBCH } from '../../services/weeklyTasks';
import { classifyVarietyGroup } from '../../data/varietyData';
import { SeasonStrip } from '../../components/SeasonStrip';
import { DiseaseRadar } from '../../components/DiseaseRadar';
import { estimateHarvest } from '../../services/harvestEstimator';
import { useLog } from '../../hooks/useLog';
import { TaskDoneModal, DoneData } from '../../components/TaskDoneModal';
import * as Haptics from 'expo-haptics';

const RISK_CONFIG = {
  low: {
    label: 'NISKIE RYZYKO',
    color: Colors.sage,
    bg: Colors.sageLight,
    border: Colors.sageBorder,
    bars: 1,
  },
  medium: {
    label: 'ŚREDNIE RYZYKO',
    color: Colors.amber,
    bg: Colors.amberLight,
    border: Colors.amberBorder,
    bars: 3,
  },
  high: {
    label: 'WYSOKIE RYZYKO',
    color: Colors.danger,
    bg: Colors.dangerLight,
    border: Colors.dangerBorder,
    bars: 5,
  },
};

function DiseaseRow({ disease }: { disease: DiseaseRisk }) {
  const [expanded, setExpanded] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);

  return (
    <View style={styles.diseaseDetail}>
      {/* Compact header row — always visible, tap to expand */}
      <Pressable style={styles.diseaseDetailTop} onPress={() => setExpanded((v) => !v)}>
        <View style={styles.diseaseDetailLeft}>
          <View style={[styles.diseaseIndicator, { backgroundColor: disease.color }]} />
          <Text style={styles.diseaseDetailName}>{disease.namePL ?? disease.name}</Text>
          {disease.varietyCritical && (
            <Pressable onPress={(e) => { e.stopPropagation?.(); setNoteOpen((v) => !v); }} hitSlop={8}>
              <Ionicons name={noteOpen ? 'warning' : 'warning-outline'} size={14} color={Colors.danger} />
            </Pressable>
          )}
        </View>
        <View style={styles.diseaseRightRow}>
          <Text style={[styles.diseaseDetailLevel, { color: disease.color }]}>{disease.levelText}</Text>
          <Ionicons
            name={expanded ? 'chevron-up' : 'chevron-down'}
            size={13} color={Colors.textTertiary}
          />
        </View>
      </Pressable>

      {/* Progress bar — always visible */}
      <View style={styles.diseaseBarTrack}>
        <View style={[styles.diseaseBarFill, { width: `${disease.level}%`, backgroundColor: disease.color }]} />
      </View>

      {/* Expandable description */}
      {expanded && (
        <View style={styles.diseaseExpanded}>
          <Text style={styles.diseaseDetailDesc}>{disease.description}</Text>
          {disease.seasonFlag && (
            <Text style={styles.seasonFlag}>{disease.seasonFlag}</Text>
          )}
          {noteOpen && disease.criticalNote && (
            <View style={styles.criticalNote}>
              <Ionicons name="warning" size={11} color={Colors.danger} />
              <Text style={styles.criticalNoteText}>{disease.criticalNote}</Text>
            </View>
          )}
        </View>
      )}
    </View>
  );
}

function TaskRow({
  task, isDone, onDone,
}: {
  task: GeneratedTask;
  isDone: boolean;
  onDone: (t: GeneratedTask) => void;
}) {
  const [open, setOpen] = useState(false);
  const hasDetail = !!(task.howTo || task.expectedOutcome || task.consequences || task.product);

  return (
    <Pressable onPress={() => hasDetail && setOpen((v) => !v)}>
      <View style={[styles.taskRow, isDone && { opacity: 0.45 }]}>
        <View style={[styles.taskDot, { backgroundColor: task.priorityColor }]} />
        <View style={styles.taskContent}>
          <View style={styles.taskTitleRow}>
            <Text style={styles.taskTitle}>{task.title}</Text>
            {hasDetail && (
              <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={13} color={Colors.textTertiary} />
            )}
          </View>
          {task.note ? <Text style={styles.taskNote}>{task.note}</Text> : null}

          {open && (
            <View style={styles.taskDetail}>
              {task.howTo && (
                <View style={styles.taskDetailSection}>
                  <Text style={styles.taskDetailLabel}>Jak to zrobić</Text>
                  <Text style={styles.taskDetailText}>{task.howTo}</Text>
                </View>
              )}
              {task.product && (
                <View style={styles.taskDetailSection}>
                  <Text style={styles.taskDetailLabel}>Produkt / substancja</Text>
                  <Text style={styles.taskDetailText}>{task.product}</Text>
                </View>
              )}
              {task.expectedOutcome && (
                <View style={styles.taskDetailSection}>
                  <Text style={styles.taskDetailLabel}>Oczekiwany wynik</Text>
                  <Text style={styles.taskDetailText}>{task.expectedOutcome}</Text>
                </View>
              )}
              {task.consequences && (
                <View style={[styles.taskDetailSection, { borderBottomWidth: 0 }]}>
                  <Text style={[styles.taskDetailLabel, { color: Colors.amber }]}>Konsekwencje pominięcia</Text>
                  <Text style={[styles.taskDetailText, { color: Colors.amber }]}>{task.consequences}</Text>
                </View>
              )}
            </View>
          )}

          {/* Done button */}
          {!isDone && (
            <Pressable
              style={styles.taskDoneBtn}
              onPress={(e) => { e.stopPropagation?.(); onDone(task); }}
            >
              <Ionicons name="checkmark-circle-outline" size={14} color={Colors.wine} />
              <Text style={styles.taskDoneBtnText}>Zrobione → dziennik</Text>
            </Pressable>
          )}
        </View>
      </View>
    </Pressable>
  );
}

export default function HomeScreen() {
  const [vineyard, setVineyard]               = useState<VineyardProfile | null>(null);
  const [profileLoading, setProfileLoading]   = useState(true);
  const [selectedVariety, setSelectedVariety] = useState<string | null>(null);
  const [showAllDiseases, setShowAllDiseases] = useState(false);
  const [bbchOverride, setBBCHOverride]       = useState<number | null>(null);
  const [doneKeys, setDoneKeys]               = useState<Set<string>>(new Set());
  const [taskModal, setTaskModal]             = useState<GeneratedTask | null>(null);
  const { addEntry }                          = useLog();

  const loadProfile = useCallback(async () => {
    const data = await AsyncStorage.getItem('vineyard_profile');
    if (!data) {
      router.replace('/onboarding');
    } else {
      setVineyard(JSON.parse(data));
    }
    setProfileLoading(false);
  }, []);

  useFocusEffect(useCallback(() => {
    loadProfile();
    Promise.all([
      AsyncStorage.getItem('action_done_keys'),
      AsyncStorage.getItem('bbch_override'),  // persist bbchOverride across restarts
    ]).then(([doneRaw, bbchRaw]) => {
      if (doneRaw) {
        const parsed = JSON.parse(doneRaw) as Record<string, string>;
        const cutoff = Date.now() - 7 * 86400000;
        const fresh  = Object.fromEntries(Object.entries(parsed).filter(([, ts]) => Number(ts) > cutoff));
        setDoneKeys(new Set(Object.keys(fresh)));
      }
      if (bbchRaw) setBBCHOverride(parseInt(bbchRaw));
    });
  }, [loadProfile]));

  // Open structured done modal
  const handleTaskDone = useCallback((task: GeneratedTask) => {
    setTaskModal(task);
  }, []);

  // Save with rich answers from modal
  const handleTaskSave = useCallback(async (data: DoneData) => {
    const { task, varieties: selectedVars, answers, comment, imageUri } = data;
    const answerLines = Object.values(answers).filter(Boolean).join(' · ');
    const varietyNote = selectedVars.length > 0 ? `Odmiany: ${selectedVars.join(', ')}. ` : '';
    const notes = [varietyNote + answerLines, comment.trim()].filter(Boolean).join('\n') || undefined;

    await addEntry({
      id:       `task_done_${Date.now()}`,
      type:     task.category === 'spray' ? 'treatment' : 'observation',
      title:    task.title,
      notes,
      imageUri,
      date:     new Date().toISOString().split('T')[0],
      variety:  selectedVars.length === 1 ? selectedVars[0] : selectedVars.length > 1 ? selectedVars.join(', ') : undefined,
      isSample: false,
    });

    const key    = task.doneKey ?? task.id;
    const raw    = await AsyncStorage.getItem('action_done_keys').catch(() => '{}');
    const stored = JSON.parse(raw ?? '{}');
    stored[key]  = String(Date.now());
    await AsyncStorage.setItem('action_done_keys', JSON.stringify(stored));
    setDoneKeys((prev) => new Set([...prev, key]));
    setTaskModal(null);
  }, [addEntry]);

  const weather = useWeather(vineyard?.coords ?? null, vineyard?.varieties ?? []);

  const today = new Date();
  const dateStr = today.toLocaleDateString('pl-PL', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  });

  const hasCoords = !!vineyard?.coords;

  // Always recalculate diseases fresh from live weather data — ensures all 11 diseases
  // are included (cache may have been created before new diseases were added)
  const displayedDiseases = useMemo<DiseaseRisk[]>(() => {
    const varieties = selectedVariety
      ? [selectedVariety]
      : (vineyard?.varieties ?? []);

    const base = weather.current && weather.forecast.length > 0
      ? calculateDiseaseRisk(weather.current, weather.forecast, varieties, [], bbchOverride)
      : [...weather.diseases].sort((a, b) => b.level - a.level);

    return base.sort((a, b) => b.level - a.level);
  }, [selectedVariety, vineyard?.varieties, weather.current, weather.forecast, weather.diseases, bbchOverride]);

  const displayedRiskLevel = useMemo(() => {
    const max = displayedDiseases.length
      ? Math.max(...displayedDiseases.map((d) => d.level))
      : 0;
    return max >= 60 ? 'high' : max >= 35 ? 'medium' : 'low';
  }, [displayedDiseases]);

  const risk = RISK_CONFIG[displayedRiskLevel];
  const weeklyTasks = useMemo(
    () => generateWeeklyTasks(vineyard, displayedDiseases, weather.alerts, selectedVariety, bbchOverride),
    [vineyard, displayedDiseases, weather.alerts, selectedVariety, bbchOverride]
  );
  const bbchLabel = currentBBCHLabel();

  const varietyGroup = selectedVariety ? classifyVarietyGroup(selectedVariety) : null;

  // Greeting
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Dzień dobry' : hour < 18 ? 'Witaj' : 'Dobry wieczór';

  // Harvest estimates
  const harvestEstimates = useMemo(() => {
    if (!vineyard?.varieties?.length) return [];
    return estimateHarvest(
      vineyard.varieties,
      bbchOverride,
      vineyard.coords?.lat ?? 52
    ).filter((h) => h.daysUntilFrom <= 90); // only show if within 90 days
  }, [vineyard?.varieties, bbchOverride, vineyard?.coords?.lat]);

  // Gradient stops based on risk
  const gradientColors: [string, string] = displayedRiskLevel === 'high'
    ? ['#F5ECE8', Colors.background]
    : displayedRiskLevel === 'medium'
    ? ['#F5F1E8', Colors.background]
    : ['#EBF2EC', Colors.background];

  const riskMessage = weather.alerts[0]
    ?? (displayedRiskLevel === 'high'
      ? 'Wiele czynników ryzyka aktywnych. Zalecana inspekcja i weryfikacja programu ochrony.'
      : displayedRiskLevel === 'medium'
      ? 'Podwyższona presja chorób. Monitoruj uważnie i sprawdź harmonogram oprysków.'
      : 'Warunki sprzyjające. Kontynuuj rutynowy monitoring.');

  if (profileLoading || !vineyard) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator color={Colors.wine} />
      </View>
    );
  }

  const profile = vineyard;

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={weather.loading}
            onRefresh={weather.refresh}
            tintColor={Colors.wine}
          />
        }
      >
        {/* Gradient header */}
        <LinearGradient colors={gradientColors} style={styles.gradientHeader}>
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text style={styles.greetingText}>{greeting}, {profile.name}</Text>
              <Text style={styles.vineyardMeta}>
                {dateStr}{profile.location ? ` · ${profile.location}` : ''}
              </Text>
            </View>
            <View style={styles.headerActions}>
              <Pressable style={styles.headerBtn} onPress={() => router.push('/library')}>
                <Ionicons name="book-outline" size={18} color={Colors.textSecondary} />
              </Pressable>
              <Pressable style={styles.headerBtn} onPress={() => router.push('/spray-calendar')}>
                <Ionicons name="calendar-outline" size={18} color={Colors.textSecondary} />
              </Pressable>
              <Pressable style={styles.headerBtn} onPress={() => router.push('/onboarding')}>
                <Ionicons name="settings-outline" size={18} color={Colors.textSecondary} />
              </Pressable>
            </View>
          </View>

          {/* Harvest estimates strip */}
          {harvestEstimates.length > 0 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false}
              style={styles.harvestStrip} contentContainerStyle={styles.harvestContainer}>
              {harvestEstimates.map((h) => (
                <View key={h.variety} style={styles.harvestChip}>
                  <Text style={styles.harvestVariety}>{h.variety}</Text>
                  <Text style={styles.harvestDate}>
                    {h.daysUntilFrom <= 0 ? '🍇 Teraz!' : `🍇 ${h.estimatedFrom}–${h.estimatedTo}`}
                  </Text>
                  <Text style={styles.harvestBrix}>{h.targetBrix}</Text>
                </View>
              ))}
            </ScrollView>
          )}
        </LinearGradient>

        {/* Season strip — tappable phase picker */}
        <SeasonStrip
          bbchOverride={bbchOverride}
          onBBCHChange={(v) => {
            setBBCHOverride(v);
            // Persist so Actions tab and other screens pick it up
            if (v !== null) AsyncStorage.setItem('bbch_override', String(v));
            else AsyncStorage.removeItem('bbch_override');
          }}
        />
        {/* Hint: nie wiesz w jakiej fazie jesteś? — tylko gdy brak override I brak live weather */}
        {!bbchOverride && !weather.current && (
          <Pressable style={styles.bbchHint} onPress={() => router.push('/(tabs)/ask')}>
            <Ionicons name="help-circle-outline" size={13} color={Colors.textTertiary} />
            <Text style={styles.bbchHintText}>
              Nie wiesz w jakiej fazie jest Twoja winorośl? Wyślij zdjęcie w Zapytaj →
            </Text>
          </Pressable>
        )}

        {/* No location banner */}
        {!hasCoords && (
          <Pressable style={styles.locationBanner} onPress={() => router.push('/pick-location')}>
            <Ionicons name="location-outline" size={16} color={Colors.amber} />
            <Text style={styles.locationBannerText}>
              Ustaw lokalizację winnicy, aby otrzymywać dane pogodowe i ryzyka chorób
            </Text>
            <Ionicons name="chevron-forward" size={14} color={Colors.amber} />
          </Pressable>
        )}

        {/* Risk Card */}
        {hasCoords && (
          <>
            <View style={[styles.riskCard, { backgroundColor: risk.bg, borderColor: risk.border }]}>
              <View style={styles.riskTopRow}>
                <View style={[styles.riskDot, { backgroundColor: risk.color }]} />
                <Text style={[styles.riskLabel, { color: risk.color }]}>{risk.label}</Text>
                {weather.loading && <ActivityIndicator size="small" color={risk.color} style={{ marginLeft: 8 }} />}
              </View>
              <Text style={styles.riskMessage}>{riskMessage}</Text>
              <View style={styles.riskBars}>
                {[1, 2, 3, 4, 5].map((i) => (
                  <View key={i} style={[styles.riskBar, { backgroundColor: i <= risk.bars ? risk.color : Colors.border }]} />
                ))}
              </View>
            </View>

            {/* Weather */}
            {weather.current && (
              <>
                <Text style={styles.sectionTitle}>Pogoda</Text>
                <View style={styles.card}>
                  <View style={styles.weatherMain}>
                    <View style={styles.weatherLeft}>
                      <Text style={styles.weatherEmoji}>{owmIconToEmoji(weather.current.icon)}</Text>
                      <View>
                        <Text style={styles.weatherTemp}>{weather.current.temp}°C</Text>
                        <Text style={styles.weatherDesc}>{weather.current.description}</Text>
                      </View>
                    </View>
                    <View style={styles.weatherStats}>
                      <Text style={styles.weatherStat}>💧 {weather.current.humidity}% wilg.</Text>
                      <Text style={styles.weatherStat}>💨 {weather.current.wind} km/h</Text>
                      <Text style={styles.weatherStat}>📍 {weather.current.cityName}</Text>
                    </View>
                  </View>
                  {weather.alerts.length > 0 && (
                    <View style={styles.weatherAlert}>
                      <Ionicons name="alert-circle-outline" size={15} color={Colors.amber} />
                      <Text style={styles.weatherAlertText}>{weather.alerts[0]}</Text>
                    </View>
                  )}
                </View>
              </>
            )}

            {/* Variety filter chips */}
            {profile.varieties?.length > 0 && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.filterBar}
                contentContainerStyle={styles.filterContainer}
              >
                <Pressable
                  style={[styles.filterChip, !selectedVariety && styles.filterChipActive]}
                  onPress={() => setSelectedVariety(null)}
                >
                  <Text style={[styles.filterChipText, !selectedVariety && styles.filterChipTextActive]}>Wszystkie</Text>
                </Pressable>
                {profile.varieties.map((v) => {
                  const active = selectedVariety === v;
                  return (
                    <Pressable
                      key={v}
                      style={[styles.filterChip, active && styles.filterChipActive]}
                      onPress={() => setSelectedVariety(active ? null : v)}
                    >
                      <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>{v}</Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            )}

            {/* Variety group badge */}
            {selectedVariety && varietyGroup && (
              <View style={styles.varietyBadge}>
                <Ionicons name="leaf-outline" size={12} color={Colors.wine} />
                <Text style={styles.varietyBadgeText}>
                  {selectedVariety} · {varietyGroup.replace(/-/g, ' ')}
                </Text>
              </View>
            )}

            {/* Disease pressure */}
            {displayedDiseases.length > 0 && (
              <>
                <Text style={styles.sectionTitle}>Presja chorób</Text>
                <View style={styles.card}>
                  {/* Radar — pełna szerokość */}
                  <DiseaseRadar diseases={displayedDiseases} />

                  {/* Choroby — expandable lista poniżej radaru */}
                  <View style={styles.diseaseList}>
                    {/* High + Medium zawsze widoczne */}
                    {displayedDiseases
                      .filter((d) => d.level >= 35 || d.varietyCritical)
                      .map((d) => <DiseaseRow key={d.id} disease={d} />)}

                    {/* Low risk za przyciskiem rozwiń */}
                    {showAllDiseases && displayedDiseases
                      .filter((d) => d.level < 35 && !d.varietyCritical)
                      .map((d) => <DiseaseRow key={d.id} disease={d} />)}

                    {displayedDiseases.some((d) => d.level < 35 && !d.varietyCritical) && (
                      <Pressable style={styles.expandBtn}
                        onPress={() => setShowAllDiseases((v) => !v)}>
                        <Text style={styles.expandBtnText}>
                          {showAllDiseases
                            ? 'Zwiń'
                            : `Pokaż niskie ryzyko (${displayedDiseases.filter((d) => d.level < 35 && !d.varietyCritical).length})`}
                        </Text>
                        <Ionicons
                          name={showAllDiseases ? 'chevron-up' : 'chevron-down'}
                          size={14} color={Colors.wine}
                        />
                      </Pressable>
                    )}
                  </View>

                  <Text style={styles.lastUpdated}>
                    {selectedVariety
                      ? `Obliczono dla: ${selectedVariety}`
                      : weather.lastUpdated
                      ? `Aktualizacja: ${new Date(weather.lastUpdated).toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' })}`
                      : ''}
                  </Text>
                </View>
              </>
            )}
          </>
        )}

        {/* Ten tydzień */}
        <View style={styles.sectionRow}>
          <View>
            <Text style={styles.sectionTitle}>Ten tydzień</Text>
            <Text style={styles.sectionSub}>{bbchLabel}</Text>
          </View>
          <Pressable style={styles.calendarLink} onPress={() => router.push('/spray-calendar')}>
            <Ionicons name="calendar-outline" size={13} color={Colors.wine} />
            <Text style={styles.calendarLinkText}>Kalendarz</Text>
          </Pressable>
        </View>
        <View style={styles.card}>
          {weeklyTasks
            .filter((t) => !doneKeys.has(t.doneKey ?? t.id))
            .map((task) => (
              <TaskRow
                key={task.id}
                task={task}
                isDone={false}
                onDone={handleTaskDone}
              />
            ))}
        </View>

        {/* Scan CTA */}
        <Pressable style={styles.scanButton} onPress={() => router.push('/(tabs)/scan')}>
          <Ionicons name="camera" size={20} color={Colors.textInverse} />
          <Text style={styles.scanButtonText}>Skanuj winorośl</Text>
        </Pressable>

        <View style={{ height: 16 }} />
      </ScrollView>

      <TaskDoneModal
        task={taskModal}
        varieties={profile.varieties ?? []}
        onClose={() => setTaskModal(null)}
        onSave={handleTaskSave}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  loadingContainer: { flex: 1, backgroundColor: Colors.background, alignItems: 'center', justifyContent: 'center' },
  scroll: { paddingHorizontal: 20, paddingTop: 0, paddingBottom: 8 },

  gradientHeader: { paddingHorizontal: 20, paddingBottom: 16 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingTop: 12,
    marginBottom: 10,
    gap: 10,
  },
  greetingText: {
    fontSize: 22, fontWeight: '700', color: Colors.textPrimary, letterSpacing: -0.4,
  },
  dateText: { fontSize: 12, color: Colors.textTertiary, marginTop: 2 },
  vineyardMeta: { fontSize: 12, color: Colors.textSecondary, marginTop: 3 },
  headerActions: { flexDirection: 'row', gap: 6, marginTop: 4 },
  headerBtn: {
    width: 34, height: 34, borderRadius: 17,
    backgroundColor: Colors.surface + 'CC',
    alignItems: 'center', justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth, borderColor: Colors.border,
  },

  // Harvest strip
  harvestStrip: { marginTop: 8 },
  harvestContainer: { gap: 8, paddingBottom: 4 },
  harvestChip: {
    backgroundColor: Colors.surface, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8,
    borderWidth: 1, borderColor: Colors.border, gap: 1,
  },
  harvestVariety: { fontSize: 11, fontWeight: '700', color: Colors.textPrimary },
  harvestDate:    { fontSize: 13, fontWeight: '600', color: Colors.wine },
  harvestBrix:    { fontSize: 10, color: Colors.textTertiary },

  diseaseList:   { marginTop: 12, gap: 2 },
  diseaseRightRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  diseaseExpanded: { paddingBottom: 10, paddingTop: 4 },

  // Calendar link
  calendarLink: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: Colors.wineFaded, borderRadius: 8,
    paddingHorizontal: 10, paddingVertical: 5,
  },
  calendarLinkText: { fontSize: 12, color: Colors.wine, fontWeight: '600' },

  locationBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: Colors.amberLight,
    borderRadius: 12, padding: 14, marginBottom: 16,
    borderWidth: 1, borderColor: Colors.amberBorder,
  },
  locationBannerText: { flex: 1, fontSize: 13, color: Colors.amber, fontWeight: '500' },

  riskCard: {
    borderRadius: 14, padding: 18, marginBottom: 24, borderWidth: 1,
  },
  riskTopRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  riskDot: { width: 8, height: 8, borderRadius: 4, marginRight: 8 },
  riskLabel: { fontSize: 11, fontWeight: '700', letterSpacing: 0.8 },
  riskMessage: { fontSize: 15, color: Colors.textPrimary, lineHeight: 22, marginBottom: 14 },
  riskBars: { flexDirection: 'row', gap: 5 },
  riskBar: { flex: 1, height: 4, borderRadius: 2 },

  sectionRow: {
    flexDirection: 'row', alignItems: 'baseline',
    justifyContent: 'space-between', marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 13, fontWeight: '600', color: Colors.textTertiary,
    letterSpacing: 0.6, textTransform: 'uppercase', marginBottom: 10,
  },
  sectionSub: { fontSize: 11, color: Colors.textTertiary },

  // Variety filter
  filterBar:      { marginBottom: 14, marginHorizontal: -4 },
  filterContainer: { gap: 8, paddingHorizontal: 4 },
  filterChip: {
    paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20,
    backgroundColor: Colors.surface,
    borderWidth: 1, borderColor: Colors.border,
  },
  filterChipActive: { backgroundColor: Colors.wineFaded, borderColor: Colors.wineBorder },
  filterChipText:       { fontSize: 13, color: Colors.textSecondary },
  filterChipTextActive: { color: Colors.wine, fontWeight: '600' },
  varietyBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    backgroundColor: Colors.wineFaded,
    borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5,
    alignSelf: 'flex-start', marginBottom: 12,
  },
  varietyBadgeText: { fontSize: 12, color: Colors.wine, fontWeight: '500' },

  card: {
    backgroundColor: Colors.surface, borderRadius: 14, padding: 16, marginBottom: 24,
    shadowColor: Colors.shadow, shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1, shadowRadius: 8, elevation: 2,
  },

  weatherMain: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', marginBottom: 4,
  },
  weatherLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  weatherEmoji: { fontSize: 36 },
  weatherTemp: { fontSize: 28, fontWeight: '700', color: Colors.textPrimary, letterSpacing: -0.5 },
  weatherDesc: { fontSize: 13, color: Colors.textSecondary, marginTop: 1, textTransform: 'capitalize' },
  weatherStats: { alignItems: 'flex-end', gap: 4 },
  weatherStat: { fontSize: 13, color: Colors.textSecondary },
  weatherAlert: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 7,
    marginTop: 12, paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Colors.border,
  },
  weatherAlertText: { flex: 1, fontSize: 13, color: Colors.amber, lineHeight: 18 },

  // Disease detail rows — same style as Alerts screen
  diseaseDetail: { marginBottom: 16 },
  diseaseDetailTop: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', marginBottom: 8,
  },
  diseaseDetailLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  diseaseIndicator: { width: 8, height: 8, borderRadius: 4 },
  diseaseDetailName: { fontSize: 14, fontWeight: '600', color: Colors.textPrimary },
  diseaseDetailLevel: { fontSize: 12, fontWeight: '700' },
  diseaseBarTrack: {
    height: 6, backgroundColor: Colors.borderLight,
    borderRadius: 3, overflow: 'hidden', marginBottom: 6,
  },
  diseaseBarFill: { height: 6, borderRadius: 3 },
  diseaseDetailDesc: { fontSize: 13, color: Colors.textSecondary, lineHeight: 19 },
  lastUpdated: { fontSize: 11, color: Colors.textTertiary, marginTop: 4 },
  criticalNote: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 5,
    backgroundColor: Colors.dangerLight, borderRadius: 6, padding: 7,
    marginTop: -6, marginBottom: 8,
  },
  criticalNoteText: { flex: 1, fontSize: 11, color: Colors.danger, lineHeight: 16 },
  seasonFlag: { fontSize: 11, color: Colors.textTertiary, marginTop: -6, marginBottom: 8, fontStyle: 'italic' },
  expandBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5,
    paddingTop: 10, marginTop: 4,
    borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Colors.border,
  },
  expandBtnText: { fontSize: 13, color: Colors.wine, fontWeight: '500' },

  taskRow:     { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginBottom: 10 },
  taskDot:     { width: 8, height: 8, borderRadius: 4, marginTop: 5 },
  taskContent: { flex: 1 },
  taskTitleRow:{ flexDirection: 'row', alignItems: 'center', gap: 6 },
  taskTitle:   { flex: 1, fontSize: 14, fontWeight: '500', color: Colors.textPrimary, lineHeight: 20 },
  taskNote:    { fontSize: 12, color: Colors.textTertiary, marginTop: 2, lineHeight: 18 },
  taskDetail: {
    marginTop: 10, backgroundColor: Colors.surfaceWarm,
    borderRadius: 10, overflow: 'hidden',
  },
  taskDetailSection: {
    padding: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  taskDetailLabel: {
    fontSize: 10, fontWeight: '700', color: Colors.textTertiary,
    textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 4,
  },
  taskDetailText: { fontSize: 13, color: Colors.textPrimary, lineHeight: 19 },
  taskDoneBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    marginTop: 8, paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Colors.borderLight,
  },
  taskDoneBtnText: { fontSize: 12, color: Colors.wine, fontWeight: '500' },
  bbchHint: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 5,
    marginBottom: 10, paddingHorizontal: 2,
  },
  bbchHintText: { flex: 1, fontSize: 11, color: Colors.textTertiary, lineHeight: 16 },

  scanButton: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10,
    backgroundColor: Colors.wine, borderRadius: 14, paddingVertical: 18, marginTop: 4,
    shadowColor: Colors.wine, shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3, shadowRadius: 12, elevation: 4,
  },
  scanButtonText: { fontSize: 16, fontWeight: '600', color: Colors.textInverse, letterSpacing: 0.3 },
});
