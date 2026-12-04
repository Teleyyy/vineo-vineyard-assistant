import { useState, useCallback, useMemo } from 'react';
import {
  View, Text, ScrollView, Pressable, StyleSheet, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import { Colors } from '../../constants/colors';
import { VineyardProfile } from '../../types';
import { useWeather } from '../../hooks/useWeather';
import { calculateDiseaseRisk } from '../../services/weather';
import { useLog } from '../../hooks/useLog';
import { generateActions, SuggestedAction, ActionCategory, ActionUrgency } from '../../services/actionSuggestions';
import { bbchLabel, estimateBBCH, generateWeeklyTasks, GeneratedTask } from '../../services/weeklyTasks';
import { TaskDoneModal, DoneData } from '../../components/TaskDoneModal';

// Convert SuggestedAction → GeneratedTask shape expected by TaskDoneModal
function toGeneratedTask(action: SuggestedAction): GeneratedTask {
  const urgMap: Record<ActionUrgency, 'urgent' | 'normal' | 'low'> = {
    now: 'urgent', today: 'urgent', 'this-week': 'normal', 'plan-ahead': 'low',
  };
  const colorMap: Record<ActionUrgency, string> = {
    now: Colors.danger, today: Colors.amber, 'this-week': Colors.textTertiary, 'plan-ahead': Colors.textTertiary,
  };
  const productStr = action.products?.length
    ? action.products.map((p) => `${p.ingredient} (FRAC ${p.fracCode}${p.phiDays ? `, PHI ${p.phiDays}d` : ''})`).join('; ')
    : undefined;
  return {
    id:            action.id,
    title:         action.title,
    note:          action.reason,
    priority:      urgMap[action.urgency],
    priorityColor: colorMap[action.urgency],
    done:          false,
    category:      action.category,
    source:        'spray' as const,
    doneKey:       action.doneKey,
    howTo:         action.detail?.split('\n\n')[0],
    expectedOutcome: action.detail?.split('\n\n')[1],
    product:       productStr,
  };
}

const URGENCY_CONFIG: Record<ActionUrgency, { label: string; color: string; bg: string }> = {
  now:          { label: 'TERAZ',        color: Colors.danger, bg: Colors.dangerLight  },
  today:        { label: 'DZIŚ',         color: Colors.amber,  bg: Colors.amberLight   },
  'this-week':  { label: 'TEN TYDZIEŃ',  color: Colors.wine,   bg: Colors.wineFaded    },
  'plan-ahead': { label: 'PLANUJ',       color: Colors.textTertiary, bg: Colors.surfaceWarm },
};

const CATEGORY_ICONS: Record<ActionCategory, string> = {
  spray:      'flask-outline',
  canopy:     'leaf-outline',
  monitoring: 'eye-outline',
  soil:       'earth-outline',
  harvest:    'basket-outline',
  urgent:     'warning-outline',
};

const FILTERS: { key: ActionCategory | 'all'; label: string }[] = [
  { key: 'all',        label: 'Wszystkie' },
  { key: 'spray',      label: 'Opryski'   },
  { key: 'canopy',     label: 'Prace'     },
  { key: 'monitoring', label: 'Monitoring'},
  { key: 'harvest',    label: 'Zbiór'     },
];

// ── Action card ───────────────────────────────────────────────────────────────

function ActionCard({
  action,
  isDone,
  onDone,
}: {
  action:  SuggestedAction;
  isDone:  boolean;
  onDone:  (action: SuggestedAction) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const urg = URGENCY_CONFIG[action.urgency];

  return (
    <View style={[styles.card, isDone && styles.cardDone]}>
      {/* Header row */}
      <Pressable style={styles.cardHeader} onPress={() => setExpanded((v) => !v)}>
        <View style={[styles.categoryIcon, { backgroundColor: urg.bg }]}>
          <Ionicons
            name={CATEGORY_ICONS[action.category] as any}
            size={16}
            color={isDone ? Colors.textTertiary : urg.color}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.cardTitle, isDone && styles.cardTitleDone]}>
            {action.title}
          </Text>
          <Text style={styles.cardReason} numberOfLines={expanded ? undefined : 2}>
            {action.reason}
          </Text>
        </View>
        <Ionicons
          name={expanded ? 'chevron-up' : 'chevron-down'}
          size={14} color={Colors.textTertiary}
        />
      </Pressable>

      {/* Expanded details */}
      {expanded && (
        <View style={styles.cardDetail}>
          {action.detail ? (
            <Text style={styles.detailText}>{action.detail}</Text>
          ) : null}

          {/* Products */}
          {action.products && action.products.length > 0 && (
            <View style={styles.productsBox}>
              <Text style={styles.productsLabel}>Produkty:</Text>
              {action.products.map((p, i) => (
                <View key={i} style={styles.productRow}>
                  <View style={[styles.fracBadge, { backgroundColor: p.organic ? Colors.sageLight : Colors.surfaceWarm }]}>
                    <Text style={[styles.fracText, { color: p.organic ? Colors.sage : Colors.textTertiary }]}>
                      {p.organic ? '🌿' : `FRAC ${p.fracCode}`}
                    </Text>
                  </View>
                  <Text style={styles.productText}>
                    {p.ingredient}
                    {p.phiDays ? ` · PHI ${p.phiDays}d` : ''}
                    {p.brands.length ? ` (${p.brands.join(', ')})` : ''}
                  </Text>
                </View>
              ))}
              <Text style={styles.registryNote}>
                Sprawdź aktualny rejestr MRiRW przed zakupem środka.
              </Text>
            </View>
          )}

          {/* Weather window */}
          {action.weatherWindow && (
            <View style={[styles.windowBox,
              { backgroundColor: action.weatherWindow.status === 'ideal' ? Colors.sageLight : Colors.amberLight }]}>
              <Ionicons
                name="calendar-outline" size={13}
                color={action.weatherWindow.status === 'ideal' ? Colors.sage : Colors.amber}
              />
              <Text style={[styles.windowText,
                { color: action.weatherWindow.status === 'ideal' ? Colors.sage : Colors.amber }]}>
                Najlepsze okno: {action.weatherWindow.day} — {action.weatherWindow.note}
              </Text>
            </View>
          )}
        </View>
      )}

      {/* Done button */}
      <Pressable
        style={[styles.doneBtn, isDone && styles.doneBtnDone]}
        onPress={() => !isDone && onDone(action)}
        disabled={isDone}
      >
        <Ionicons
          name={isDone ? 'checkmark-circle' : 'checkmark-circle-outline'}
          size={16}
          color={isDone ? Colors.sage : Colors.wine}
        />
        <Text style={[styles.doneBtnText, isDone && styles.doneBtnTextDone]}>
          {isDone ? 'Zapisano w dzienniku' : 'Zrobione → dodaj do dziennika'}
        </Text>
      </Pressable>
    </View>
  );
}

// LogModal replaced by TaskDoneModal — see import at top

// ── Main screen ───────────────────────────────────────────────────────────────

export default function ActionsScreen() {
  const [profile, setProfile]         = useState<VineyardProfile | null>(null);
  const [doneKeys, setDoneKeys]        = useState<Set<string>>(new Set());
  const [filter, setFilter]             = useState<ActionCategory | 'all'>('all');
  const [doneModalTask, setDoneModalTask] = useState<GeneratedTask | null>(null);
  const [bbchOverride, setBBCHOverride]   = useState<number | null>(null);

  const { entries: logEntries, load: loadLog, addEntry } = useLog();
  const weather = useWeather(profile?.coords ?? null, profile?.varieties ?? []);

  useFocusEffect(useCallback(() => {
    Promise.all([
      AsyncStorage.getItem('vineyard_profile'),
      AsyncStorage.getItem('action_done_keys'),
      AsyncStorage.getItem('bbch_override'),  // read shared BBCH override
    ]).then(([profileRaw, doneRaw, bbchRaw]) => {
      if (profileRaw) setProfile(JSON.parse(profileRaw));
      if (bbchRaw)    setBBCHOverride(parseInt(bbchRaw));
      else            setBBCHOverride(null);
      if (doneRaw) {
        const parsed = JSON.parse(doneRaw) as Record<string, string>;
        const cutoff = Date.now() - 7 * 86400000;
        const fresh  = Object.fromEntries(Object.entries(parsed).filter(([, ts]) => Number(ts) > cutoff));
        setDoneKeys(new Set(Object.keys(fresh)));
        AsyncStorage.setItem('action_done_keys', JSON.stringify(fresh));
      }
    });
    loadLog();
  }, [loadLog]));

  const realLog = useMemo(
    () => logEntries.filter((e) => !e.isSample),
    [logEntries]
  );

  // Re-calculate diseases with bbchOverride so BBCH windows match selected stage
  const diseases = useMemo(() => {
    if (!weather.current || !weather.forecast.length) {
      // No live data yet — sort cached diseases descending so UI is at least ordered
      return [...weather.diseases].sort((a, b) => b.level - a.level);
    }
    return calculateDiseaseRisk(
      weather.current, weather.forecast,
      profile?.varieties ?? [], [], bbchOverride
    ).sort((a, b) => b.level - a.level);
  }, [weather.current, weather.forecast, weather.diseases, profile?.varieties, bbchOverride]);

  // Convert GeneratedTask → SuggestedAction for display in actions tab
  const weeklyAsActions = useMemo((): SuggestedAction[] => {
    const tasks = generateWeeklyTasks(
      profile,
      diseases,
      weather.alerts,
      null,           // no variety filter in actions
      bbchOverride
    );
    return tasks.map((t): SuggestedAction => ({
      id:          `weekly_${t.id}`,
      category:    t.category as ActionCategory,
      urgency:     t.priority === 'urgent' ? 'today' : 'this-week',
      title:       t.title,
      reason:      t.note ?? '',
      detail:      [t.howTo, t.expectedOutcome].filter(Boolean).join('\n\n'),
      priority:    t.priority === 'urgent' ? 65 : 30,
      doneKey:     t.doneKey ?? t.id,
      logTemplate: {
        type:  t.category === 'spray' ? 'treatment' : 'observation',
        title: t.title,
        notes: t.note ?? '',
      },
    }));
  }, [profile, diseases, weather.alerts, bbchOverride]);

  const actions = useMemo(() => {
    const generated = generateActions(
      profile,
      diseases,
      weather.alerts,
      weather.forecastDays,
      weather.current,
      realLog,
      bbchOverride
    );
    // Merge weekly tasks — deduplicate by doneKey
    const seenKeys = new Set(generated.map((a) => a.doneKey));
    const extra = weeklyAsActions.filter((a) => !seenKeys.has(a.doneKey));
    return [...generated, ...extra].sort((a, b) => {
      const urgOrd: Record<ActionUrgency, number> = { now: 4, today: 3, 'this-week': 2, 'plan-ahead': 1 };
      return (urgOrd[b.urgency] - urgOrd[a.urgency]) || (b.priority - a.priority);
    });
  }, [profile, diseases, weather.alerts, weather.forecastDays, weather.current, realLog, bbchOverride, weeklyAsActions]);

  const displayed = filter === 'all'
    ? actions
    : actions.filter((a) => a.category === filter);

  const grouped = useMemo(() => {
    const order: ActionUrgency[] = ['now', 'today', 'this-week', 'plan-ahead'];
    return order
      .map((urg) => ({ urg, items: displayed.filter((a) => a.urgency === urg) }))
      .filter((g) => g.items.length > 0);
  }, [displayed]);

  // Open TaskDoneModal (same as Ten tydzień in home screen)
  const handleDone = (action: SuggestedAction) => {
    setDoneModalTask(toGeneratedTask(action));
  };

  // Save from TaskDoneModal with rich answers
  const handleSaveFromModal = useCallback(async (data: DoneData) => {
    const { task, varieties: selectedVars, answers, comment, imageUri } = data;
    const answerLines = Object.values(answers).filter(Boolean).join(' · ');
    const varietyNote = selectedVars.length > 0 ? `Odmiany: ${selectedVars.join(', ')}. ` : '';
    const notes = [varietyNote + answerLines, comment.trim()].filter(Boolean).join('\n') || undefined;

    await addEntry({
      id:       `action_${Date.now()}`,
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
    setDoneModalTask(null);
  }, [addEntry]);

  const now    = new Date();
  const bbch   = bbchOverride ?? estimateBBCH(now.getMonth() + 1, now.getDate());
  const bbchLbl = bbchLabel(bbch);

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.screenTitle}>Sugerowane działania</Text>
          <Text style={styles.screenSub}>
            {profile?.name ? `${profile.name} · ` : ''}{bbchLbl}
            {weather.current ? ` · ${weather.current.temp}°C` : ''}
          </Text>
        </View>
        {weather.loading && <ActivityIndicator color={Colors.wine} size="small" />}
      </View>

      {/* Filter bar */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false}
        style={styles.filterBar} contentContainerStyle={styles.filterContainer}>
        {FILTERS.map((f) => (
          <Pressable key={f.key}
            style={[styles.filterChip, filter === f.key && styles.filterChipActive]}
            onPress={() => setFilter(f.key)}>
            <Text style={[styles.filterText, filter === f.key && styles.filterTextActive]}>
              {f.label}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      {/* Action list */}
      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        {!profile?.coords && (
          <View style={styles.noDataBanner}>
            <Ionicons name="location-outline" size={16} color={Colors.amber} />
            <Text style={styles.noDataText}>
              Ustaw lokalizację winnicy w Alertach, aby działania były spersonalizowane pod pogodę i presję chorób.
            </Text>
          </View>
        )}

        {grouped.length === 0 && (
          <View style={styles.empty}>
            <Ionicons name="checkmark-circle-outline" size={48} color={Colors.sage} />
            <Text style={styles.emptyTitle}>Wszystko pod kontrolą</Text>
            <Text style={styles.emptyText}>
              Brak pilnych działań dla tej kategorii. Sprawdź ponownie jutro lub po zmianie warunków.
            </Text>
          </View>
        )}

        {grouped.map(({ urg, items }) => {
          const cfg = URGENCY_CONFIG[urg];
          return (
            <View key={urg}>
              <View style={[styles.urgencyHeader, { backgroundColor: cfg.bg }]}>
                <View style={[styles.urgencyDot, { backgroundColor: cfg.color }]} />
                <Text style={[styles.urgencyLabel, { color: cfg.color }]}>{cfg.label}</Text>
                <Text style={styles.urgencyCount}>{items.length}</Text>
              </View>
              {items.map((action) => (
                <ActionCard
                  key={action.id}
                  action={action}
                  isDone={doneKeys.has(action.doneKey)}
                  onDone={handleDone}
                />
              ))}
            </View>
          );
        })}

        <View style={{ height: 24 }} />
      </ScrollView>

      <TaskDoneModal
        task={doneModalTask}
        varieties={profile?.varieties ?? []}
        onClose={() => setDoneModalTask(null)}
        onSave={handleSaveFromModal}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },

  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start',
    paddingHorizontal: 20, paddingTop: 16, paddingBottom: 12,
  },
  screenTitle: { fontSize: 22, fontWeight: '700', color: Colors.textPrimary, letterSpacing: -0.4 },
  screenSub:   { fontSize: 12, color: Colors.textTertiary, marginTop: 3 },

  filterBar:       { maxHeight: 44, marginBottom: 8 },
  filterContainer: { paddingHorizontal: 20, gap: 8 },
  filterChip: {
    paddingHorizontal: 14, paddingVertical: 8,
    borderRadius: 20, backgroundColor: Colors.surface,
    borderWidth: 1, borderColor: Colors.border,
  },
  filterChipActive: { backgroundColor: Colors.wineFaded, borderColor: Colors.wineBorder },
  filterText:       { fontSize: 13, color: Colors.textSecondary },
  filterTextActive: { color: Colors.wine, fontWeight: '600' },

  scrollView: { flex: 1 },
  scroll: { paddingHorizontal: 16, paddingBottom: 120 },

  urgencyHeader: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    borderRadius: 10, paddingHorizontal: 12, paddingVertical: 7,
    marginBottom: 8, marginTop: 4,
  },
  urgencyDot:   { width: 7, height: 7, borderRadius: 3.5 },
  urgencyLabel: { fontSize: 11, fontWeight: '700', letterSpacing: 0.7, flex: 1 },
  urgencyCount: { fontSize: 11, color: Colors.textTertiary },

  card: {
    backgroundColor: Colors.surface, borderRadius: 14, marginBottom: 10,
    borderWidth: StyleSheet.hairlineWidth, borderColor: Colors.border,
    shadowColor: Colors.shadow, shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1, shadowRadius: 6, elevation: 2,
  },
  cardDone: { opacity: 0.6 },

  cardHeader: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 10,
    padding: 14,
  },
  categoryIcon: {
    width: 32, height: 32, borderRadius: 10,
    alignItems: 'center', justifyContent: 'center', flexShrink: 0,
  },
  cardTitle:     { fontSize: 14, fontWeight: '600', color: Colors.textPrimary, marginBottom: 3 },
  cardTitleDone: { color: Colors.textTertiary },
  cardReason:    { fontSize: 12, color: Colors.textSecondary, lineHeight: 17 },

  cardDetail: { paddingHorizontal: 14, paddingBottom: 10, gap: 10 },
  detailText: { fontSize: 13, color: Colors.textSecondary, lineHeight: 19 },

  productsBox:   { backgroundColor: Colors.surfaceWarm, borderRadius: 10, padding: 10, gap: 6 },
  productsLabel: { fontSize: 11, fontWeight: '700', color: Colors.textTertiary, textTransform: 'uppercase', letterSpacing: 0.5 },
  productRow:    { flexDirection: 'row', alignItems: 'center', gap: 8 },
  fracBadge:     { borderRadius: 5, paddingHorizontal: 6, paddingVertical: 2 },
  fracText:      { fontSize: 10, fontWeight: '600' },
  productText:   { flex: 1, fontSize: 12, color: Colors.textPrimary },
  registryNote:  { fontSize: 10, color: Colors.textTertiary, fontStyle: 'italic', marginTop: 2 },

  windowBox: {
    flexDirection: 'row', alignItems: 'center', gap: 7,
    borderRadius: 8, padding: 8,
  },
  windowText: { flex: 1, fontSize: 12, fontWeight: '500' },

  doneBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7,
    borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Colors.border,
    paddingVertical: 12, backgroundColor: Colors.wineFaded,
  },
  doneBtnDone: { backgroundColor: Colors.sageLight },
  doneBtnText:     { fontSize: 13, fontWeight: '600', color: Colors.wine },
  doneBtnTextDone: { color: Colors.sage },

  noDataBanner: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 8,
    backgroundColor: Colors.amberLight, borderRadius: 12,
    padding: 14, marginBottom: 16,
    borderWidth: 1, borderColor: Colors.amberBorder,
  },
  noDataText: { flex: 1, fontSize: 13, color: Colors.amber, lineHeight: 19 },

  empty: { alignItems: 'center', paddingTop: 60, paddingHorizontal: 40, gap: 12 },
  emptyTitle: { fontSize: 17, fontWeight: '700', color: Colors.textSecondary },
  emptyText:  { fontSize: 14, color: Colors.textTertiary, textAlign: 'center', lineHeight: 21 },

  modalContainer: { flex: 1, backgroundColor: Colors.background },
  modalHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingVertical: 14,
    backgroundColor: Colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: Colors.border,
  },
  modalTitle:  { fontSize: 16, fontWeight: '600', color: Colors.textPrimary },
  modalCancel: { fontSize: 15, color: Colors.textSecondary },
  modalSave:   { fontSize: 15, color: Colors.wine, fontWeight: '600' },
  modalContent:{ padding: 20, gap: 4 },
  modalLabel:  { fontSize: 12, fontWeight: '600', color: Colors.textTertiary, textTransform: 'uppercase', letterSpacing: 0.5, marginTop: 16, marginBottom: 8 },
  modalInput: {
    backgroundColor: Colors.surface, borderRadius: 12,
    borderWidth: 1, borderColor: Colors.border,
    paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, color: Colors.textPrimary,
  },
});
