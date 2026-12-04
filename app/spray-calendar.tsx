import { useState, useCallback } from 'react';
import {
  View, Text, ScrollView, Pressable, StyleSheet, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Colors } from '../constants/colors';
import { SPRAY_PROGRAM_STEPS, SPRAY_PRODUCTS_CE_REFERENCE_V1, VARIETY_DISEASE_DETAILS_V1 } from '../data/kb_v2';
import { VineyardProfile } from '../types';
import { estimateBBCH } from '../services/weeklyTasks';
import { allVarietiesPIWI } from '../data/varietyData';

interface SprayWindow {
  date:        Date;
  dayLabel:    string;
  dateStr:     string;
  status:      'ideal' | 'caution' | 'bad' | 'past' | 'done';
  reason:      string;
  windKmh?:    number;
  rainMm?:     number;
}

function sprayStatusColor(s: SprayWindow['status']): string {
  if (s === 'ideal')   return Colors.sage;
  if (s === 'caution') return Colors.amber;
  if (s === 'bad')     return Colors.danger;
  if (s === 'done')    return Colors.wine;
  return Colors.textTertiary;
}

function sprayStatusIcon(s: SprayWindow['status']): string {
  if (s === 'ideal')   return 'checkmark-circle';
  if (s === 'caution') return 'warning';
  if (s === 'bad')     return 'close-circle';
  if (s === 'done')    return 'checkmark-done-circle';
  return 'ellipse-outline';
}

function sprayStatusLabel(s: SprayWindow['status']): string {
  if (s === 'ideal')   return 'Dobre okno';
  if (s === 'caution') return 'Ostrożnie';
  if (s === 'bad')     return 'Nie opryskiwać';
  if (s === 'done')    return 'Wykonano';
  return 'Minął';
}

function ProductCard({ product }: { product: any }) {
  return (
    <View style={styles.productCard}>
      <View style={styles.productTop}>
        <Text style={styles.productIngredient}>{product.activeIngredient}</Text>
        <View style={[styles.fracBadge,
          { backgroundColor: product.organicCertified ? Colors.sageLight : Colors.surfaceWarm }]}>
          <Text style={[styles.fracText,
            { color: product.organicCertified ? Colors.sage : Colors.textTertiary }]}>
            {product.organicCertified ? '🌿 Eko' : `FRAC ${product.fracCode}`}
          </Text>
        </View>
      </View>
      {product.brandExamples?.length > 0 && (
        <Text style={styles.productBrands}>Marki: {product.brandExamples.slice(0, 3).join(', ')}</Text>
      )}
      {product.preHarvestIntervalDays && (
        <Text style={styles.productPHI}>PHI: {product.preHarvestIntervalDays} dni</Text>
      )}
    </View>
  );
}

export default function SprayCalendarScreen() {
  const [vineyard,     setVineyard]     = useState<VineyardProfile | null>(null);
  const [forecast,     setForecast]     = useState<any[]>([]);
  const [logEntries,   setLogEntries]   = useState<any[]>([]);
  const [loading,      setLoading]      = useState(true);
  const [selectedStep, setSelectedStep] = useState<any>(null);
  const [bbchOverride, setBBCHOverride] = useState<number | null>(null);

  useFocusEffect(useCallback(() => {
    Promise.all([
      AsyncStorage.getItem('vineyard_profile'),
      AsyncStorage.getItem('vineyard_log'),
      AsyncStorage.getItem('bbch_override'),
    ]).then(([profileRaw, logRaw, bbchRaw]) => {
      setBBCHOverride(bbchRaw ? parseInt(bbchRaw) : null);
      const profile = profileRaw ? JSON.parse(profileRaw) : null;
      setVineyard(profile);

      const logList = logRaw ? JSON.parse(logRaw) : [];
      setLogEntries(logList.filter((e: any) => !e.isSample && e.type === 'treatment'));

      if (profile?.coords) {
        const key = `weather_cache_${profile.coords.lat.toFixed(3)}_${profile.coords.lon.toFixed(3)}`;
        AsyncStorage.getItem(key).then((cached) => {
          if (cached) {
            const parsed = JSON.parse(cached);
            setForecast(parsed.data?.forecast ?? []);
          }
          setLoading(false);
        });
      } else {
        setLoading(false);
      }
    });
  }, []));

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.centered}><ActivityIndicator color={Colors.wine} /></View>
      </SafeAreaView>
    );
  }

  const now      = new Date();
  const month    = now.getMonth() + 1;
  const bbch     = bbchOverride ?? estimateBBCH(month, now.getDate());
  const varieties = vineyard?.varieties ?? [];
  const isPIWI   = allVarietiesPIWI(varieties);
  const program  = isPIWI ? 'piwi-reduced' : 'conventional';

  // Spray steps relevant to current BBCH
  const relevantSteps = SPRAY_PROGRAM_STEPS.filter(
    (s) => s.program === program && bbch >= s.bbchFrom && bbch <= s.bbchTo
  );

  // Last spray date from log
  const lastSpray = logEntries.sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
  )[0];
  const daysSinceSpray = lastSpray
    ? Math.floor((now.getTime() - new Date(lastSpray.date).getTime()) / 86400000)
    : null;

  // Per-variety spray interval
  const getMinInterval = () => {
    if (!varieties.length) return 10;
    const intervals = varieties.map((v) => {
      const detail = VARIETY_DISEASE_DETAILS_V1.find(
        (vd) => vd.variety.toLowerCase() === v.toLowerCase()
      );
      const sp = detail?.sprayIntervalDays.find(
        (s: any) => s.program === program
      );
      return sp?.intervalDays ?? 10;
    });
    return Math.min(...intervals);
  };
  const interval = getMinInterval();
  const nextSprayDue = lastSpray
    ? Math.max(0, interval - (daysSinceSpray ?? 0))
    : 0;

  // Build 7-day window assessment
  const windows: SprayWindow[] = Array.from({ length: 7 }, (_, i) => {
    const d   = new Date(now);
    d.setDate(d.getDate() + i);
    const fcast = forecast[i];
    const wind  = fcast?.wind ?? 0;
    const rain  = fcast?.rainMm ?? 0;
    const dayNames = ['Nd','Pn','Wt','Śr','Cz','Pt','Sb'];
    const dayLabel  = i === 0 ? 'Dziś' : i === 1 ? 'Jutro' : dayNames[d.getDay()];
    const dateStr   = d.toLocaleDateString('pl-PL', { day: 'numeric', month: 'short' });

    // Check if spray was done on this day
    const wasDone = logEntries.some((e) => e.date === d.toISOString().split('T')[0]);
    if (wasDone) {
      return { date: d, dayLabel, dateStr, status: 'done' as const, reason: 'Zabieg wykonany' };
    }
    if (i < 0) {
      return { date: d, dayLabel, dateStr, status: 'past' as const, reason: 'Minął', windKmh: wind, rainMm: rain };
    }

    let status: SprayWindow['status'] = 'ideal';
    let reason = 'Dobre warunki do oprysku';

    if (wind > 20) { status = 'bad'; reason = `Zbyt silny wiatr (${wind} km/h)`; }
    else if (rain > 5) { status = 'bad'; reason = `Prognozowane opady (${rain.toFixed(0)}mm) — oprysk nieefektywny`; }
    else if (wind > 10 || rain > 1) { status = 'caution'; reason = `Wiatr ${wind} km/h, opady ${rain.toFixed(0)}mm — stosuj z ostrożnością`; }
    else if (i === 0 && (daysSinceSpray ?? 999) < interval) {
      status = 'caution';
      reason = `Ostatni zabieg ${daysSinceSpray} dni temu (interwał ${interval}d)`;
    }

    return { date: d, dayLabel, dateStr, status, reason, windKmh: wind, rainMm: rain };
  });

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Pressable style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={20} color={Colors.textPrimary} />
        </Pressable>
        <Text style={styles.screenTitle}>Kalendarz oprysków</Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Status bar */}
        <View style={styles.statusCard}>
          <View style={styles.statusRow}>
            <View style={styles.statusItem}>
              <Text style={styles.statusLabel}>Ostatni zabieg</Text>
              <Text style={styles.statusValue}>
                {lastSpray ? `${daysSinceSpray} dni temu` : 'Brak w logu'}
              </Text>
            </View>
            <View style={styles.statusItem}>
              <Text style={styles.statusLabel}>Interwał ({program === 'piwi-reduced' ? 'PIWI' : 'konw.'})</Text>
              <Text style={styles.statusValue}>{interval} dni</Text>
            </View>
            <View style={styles.statusItem}>
              <Text style={styles.statusLabel}>Następny za</Text>
              <Text style={[styles.statusValue,
                { color: nextSprayDue === 0 ? Colors.danger : nextSprayDue <= 2 ? Colors.amber : Colors.sage }]}>
                {nextSprayDue === 0 ? 'Teraz' : `${nextSprayDue} dni`}
              </Text>
            </View>
          </View>
          <Text style={styles.bbchNote}>BBCH {bbch} · Program: {program === 'piwi-reduced' ? 'PIWI zredukowany' : 'Konwencjonalny'}</Text>
        </View>

        {/* 7-day windows */}
        <Text style={styles.sectionTitle}>Okna pogodowe (7 dni)</Text>
        <View style={styles.windowsGrid}>
          {windows.map((w, i) => (
            <View key={i} style={[styles.windowCard,
              { borderColor: sprayStatusColor(w.status) + '66',
                backgroundColor: sprayStatusColor(w.status) + '11' }]}>
              <Text style={styles.windowDay}>{w.dayLabel}</Text>
              <Text style={styles.windowDate}>{w.dateStr}</Text>
              <Ionicons
                name={sprayStatusIcon(w.status) as any}
                size={22}
                color={sprayStatusColor(w.status)}
                style={{ marginVertical: 4 }}
              />
              <Text style={[styles.windowStatus, { color: sprayStatusColor(w.status) }]}>
                {sprayStatusLabel(w.status)}
              </Text>
              {w.rainMm != null && w.rainMm > 0.5 && (
                <Text style={styles.windowMeta}>💧{w.rainMm.toFixed(0)}mm</Text>
              )}
            </View>
          ))}
        </View>

        {/* Relevant spray steps */}
        {relevantSteps.length > 0 && (
          <>
            <Text style={styles.sectionTitle}>Zalecane zabiegi teraz</Text>
            {relevantSteps.map((step) => {
              const isSelected = selectedStep?.id === step.id;
              // Products from KB that match target diseases
              const products = (SPRAY_PRODUCTS_CE_REFERENCE_V1 as any[]).filter((p) =>
                step.targetDiseases.some((td) =>
                  p.targetDiseases?.some((pd: string) =>
                    pd.includes(td.split('_')[0]) || td.includes(pd.split('_')[0])
                  )
                )
              ).slice(0, 4);

              return (
                <View key={step.id} style={styles.stepCard}>
                  <Pressable
                    style={styles.stepHeader}
                    onPress={() => setSelectedStep(isSelected ? null : step)}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={styles.stepName}>{step.name}</Text>
                      <Text style={styles.stepBBCH}>BBCH {step.bbchFrom}–{step.bbchTo} · {step.program}</Text>
                    </View>
                    <Ionicons
                      name={isSelected ? 'chevron-up' : 'chevron-down'}
                      size={16} color={Colors.textTertiary}
                    />
                  </Pressable>

                  {isSelected && (
                    <View style={styles.stepExpanded}>
                      <Text style={styles.stepConditions}>{step.conditions}</Text>
                      <Text style={styles.stepNotes}>{step.notes}</Text>

                      {products.length > 0 && (
                        <>
                          <Text style={styles.productsLabel}>Produkty CE (check local register):</Text>
                          {products.map((p, i) => (
                            <ProductCard key={i} product={p} />
                          ))}
                        </>
                      )}
                    </View>
                  )}
                </View>
              );
            })}
          </>
        )}

        {relevantSteps.length === 0 && (
          <View style={styles.emptyState}>
            <Ionicons name="leaf-outline" size={36} color={Colors.textTertiary} />
            <Text style={styles.emptyText}>Brak zalecanych zabiegów dla BBCH {bbch}</Text>
          </View>
        )}

        {/* Resistance rotation note */}
        <View style={styles.resistanceNote}>
          <Ionicons name="sync-outline" size={14} color={Colors.wine} />
          <Text style={styles.resistanceText}>
            Rotacja FRAC: zmieniaj grupy fungicydów przy każdym zabiegu aby zapobiec odporności.
          </Text>
        </View>

        <View style={{ height: 24 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  centered:  { flex: 1, alignItems: 'center', justifyContent: 'center' },

  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 12,
    backgroundColor: Colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: Colors.border,
  },
  backBtn:     { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  screenTitle: { fontSize: 17, fontWeight: '700', color: Colors.textPrimary },

  scroll: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 8 },

  sectionTitle: {
    fontSize: 12, fontWeight: '700', color: Colors.textTertiary,
    letterSpacing: 0.7, textTransform: 'uppercase', marginBottom: 10, marginTop: 8,
  },

  statusCard: {
    backgroundColor: Colors.surface, borderRadius: 14, padding: 16, marginBottom: 20,
    shadowColor: Colors.shadow, shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1, shadowRadius: 8, elevation: 2,
  },
  statusRow:   { flexDirection: 'row', justifyContent: 'space-between' },
  statusItem:  { alignItems: 'center', flex: 1 },
  statusLabel: { fontSize: 11, color: Colors.textTertiary, marginBottom: 4 },
  statusValue: { fontSize: 16, fontWeight: '700', color: Colors.textPrimary },
  bbchNote:    { fontSize: 11, color: Colors.textTertiary, textAlign: 'center', marginTop: 10 },

  windowsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 20 },
  windowCard: {
    flex: 1, minWidth: 72, alignItems: 'center', padding: 10,
    borderRadius: 12, borderWidth: 1.5,
  },
  windowDay:    { fontSize: 11, fontWeight: '700', color: Colors.textTertiary },
  windowDate:   { fontSize: 10, color: Colors.textTertiary, marginBottom: 2 },
  windowStatus: { fontSize: 9, fontWeight: '600', textAlign: 'center' },
  windowMeta:   { fontSize: 9, color: Colors.textTertiary, marginTop: 2 },

  stepCard: {
    backgroundColor: Colors.surface, borderRadius: 12, marginBottom: 10, overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth, borderColor: Colors.border,
  },
  stepHeader:   { flexDirection: 'row', alignItems: 'center', padding: 14, gap: 8 },
  stepName:     { fontSize: 14, fontWeight: '600', color: Colors.textPrimary },
  stepBBCH:     { fontSize: 11, color: Colors.textTertiary, marginTop: 2 },
  stepExpanded: { padding: 14, paddingTop: 0, gap: 8 },
  stepConditions:{ fontSize: 13, color: Colors.textSecondary, lineHeight: 19 },
  stepNotes:    { fontSize: 12, color: Colors.textTertiary, lineHeight: 18, fontStyle: 'italic' },

  productsLabel: { fontSize: 11, fontWeight: '700', color: Colors.textTertiary,
    textTransform: 'uppercase', letterSpacing: 0.5, marginTop: 4 },
  productCard: {
    backgroundColor: Colors.surfaceWarm, borderRadius: 8, padding: 10, gap: 3,
  },
  productTop:      { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  productIngredient: { fontSize: 13, fontWeight: '600', color: Colors.textPrimary, flex: 1 },
  fracBadge:   { borderRadius: 6, paddingHorizontal: 7, paddingVertical: 2 },
  fracText:    { fontSize: 10, fontWeight: '600' },
  productBrands: { fontSize: 11, color: Colors.textSecondary },
  productPHI:    { fontSize: 11, color: Colors.amber },

  emptyState: { alignItems: 'center', paddingVertical: 32, gap: 10 },
  emptyText:  { fontSize: 14, color: Colors.textTertiary },

  resistanceNote: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 8,
    backgroundColor: Colors.wineFaded, borderRadius: 10, padding: 12, marginTop: 8,
  },
  resistanceText: { flex: 1, fontSize: 12, color: Colors.wine, lineHeight: 18 },
});
