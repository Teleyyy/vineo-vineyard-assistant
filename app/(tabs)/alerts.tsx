import { useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  Pressable,
  RefreshControl,
  TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Colors } from '../../constants/colors';
import { VineyardProfile, DiseaseRisk } from '../../types';
import { useWeather, useSoilData } from '../../hooks/useWeather';
import { owmIconToEmoji, calculateDiseaseRisk } from '../../services/weather';
import {
  interpretSoilTexture,
  interpretWaterRetention,
  interpretDroughtSensitivity,
  interpretPH,
  interpretOrganicCarbon,
  getSoilVineyardImplications,
  getSoilWineStyleNote,
} from '../../services/soildata';
import { recommendVarieties } from '../../src/domain/varietyRecommendation/recommendVarieties';
import { R4_CORE_GRAPE_VARIETIES } from '../../data/kb/varieties/core';
import type { VarietyRecommendation } from '../../src/types/varietyRecommendation';
import type { MergedSoilProfile } from '../../src/types/soil';

function DiseaseDetailRow({ disease }: { disease: DiseaseRisk }) {
  return (
    <View style={styles.diseaseDetail}>
      <View style={styles.diseaseDetailTop}>
        <View style={styles.diseaseDetailLeft}>
          <View style={[styles.diseaseIndicator, { backgroundColor: disease.color }]} />
          <Text style={styles.diseaseDetailName}>{disease.namePL ?? disease.name}</Text>
        </View>
        <Text style={[styles.diseaseDetailLevel, { color: disease.color }]}>{disease.levelText}</Text>
      </View>
      <View style={styles.diseaseBarTrack}>
        <View style={[styles.diseaseBarFill, { width: `${disease.level}%`, backgroundColor: disease.color }]} />
      </View>
      <Text style={styles.diseaseDetailDesc}>{disease.description}</Text>
    </View>
  );
}

function DataRow({ label, value, unit }: { label: string; value: string | number | null; unit?: string }) {
  return (
    <View style={styles.dataRow}>
      <Text style={styles.dataLabel}>{label}</Text>
      <Text style={styles.dataValue}>
        {value != null ? `${value}${unit ? ' ' + unit : ''}` : '—'}
      </Text>
    </View>
  );
}

// ── A8 variety recommendation adapter ────────────────────────────────────────

function gddEstimate(lat: number, elevM: number): number {
  return Math.round(1900 - (lat - 48) * 105 - (elevM / 100) * 55);
}

function scoreToFit(score: number): { fitLabel: string; fitColor: string } {
  if (score >= 70) return { fitLabel: 'Doskonałe',  fitColor: Colors.sage   };
  if (score >= 55) return { fitLabel: 'Dobre',      fitColor: Colors.amber  };
  if (score >= 40) return { fitLabel: 'Umiarkowane',fitColor: Colors.amber  };
  return               { fitLabel: 'Ryzykowne',  fitColor: Colors.danger };
}

function adaptA8Recs(recs: VarietyRecommendation[], gddEst: number) {
  return recs.map((rec) => {
    const r4 = (R4_CORE_GRAPE_VARIETIES as unknown as any[]).find((v) => v.id === rec.varietyId);
    return {
      variety:      { name: rec.varietyName, isPIWI: r4?.isPIWI ?? false, type: r4?.type ?? 'white' },
      gddEst,
      gddNeeded:    [r4?.gddRequired?.min ?? 1400, r4?.gddRequired?.max ?? 1800] as [number, number],
      reasons:      rec.whyRecommendedPL,
      warnings:     [...rec.warningsPL, ...rec.assumptionsPL].slice(0, 3),
      winePotential: (r4?.wineStyle as string[] | undefined)?.slice(0, 2).join(', ') ?? '',
      ...scoreToFit(rec.totalScore),
    };
  });
}

interface UserSoilData {
  ph:           string;
  textureLabel: string;   // 'piaszczysty' | 'gliniasty' | 'ilasty' | ''
  organicMatter:string;   // %
  source:       'lab_test' | 'user_estimate';
  savedAt:      string;
}

const TEXTURE_OPTIONS = ['Piaszczysty', 'Piaszczysto-gliniasty', 'Gliniasty', 'Ilasto-gliniasty', 'Ilasty'];

export default function AlertsScreen() {
  const [vineyard,       setVineyard]       = useState<VineyardProfile | null>(null);
  const [bbchOverride,   setBBCHOverride]   = useState<number | null>(null);
  const [userSoil,       setUserSoil]       = useState<UserSoilData | null>(null);
  const [soilFormOpen,   setSoilFormOpen]   = useState(false);
  const [soilPhInput,    setSoilPhInput]    = useState('');
  const [soilTexture,    setSoilTexture]    = useState('');
  const [soilOmInput,    setSoilOmInput]    = useState('');
  const [soilSource,     setSoilSource]     = useState<'lab_test' | 'user_estimate'>('user_estimate');

  useFocusEffect(useCallback(() => {
    AsyncStorage.multiGet(['vineyard_profile', 'bbch_override']).then(([profItem, bbchItem]) => {
      if (profItem[1]) {
        const prof: VineyardProfile = JSON.parse(profItem[1]);
        setVineyard(prof);
        if (prof.coords) {
          const key = `user_soil_${prof.coords.lat.toFixed(3)}_${prof.coords.lon.toFixed(3)}`;
          AsyncStorage.getItem(key).then((raw) => {
            if (raw) {
              const data: UserSoilData = JSON.parse(raw);
              setUserSoil(data);
              setSoilPhInput(data.ph);
              setSoilTexture(data.textureLabel);
              setSoilOmInput(data.organicMatter);
              setSoilSource(data.source);
            }
          });
        }
      }
      setBBCHOverride(bbchItem[1] ? Number(bbchItem[1]) : null);
    });
  }, []));

  const saveUserSoil = useCallback(async () => {
    if (!vineyard?.coords) return;
    const data: UserSoilData = {
      ph:           soilPhInput.trim(),
      textureLabel: soilTexture,
      organicMatter:soilOmInput.trim(),
      source:       soilSource,
      savedAt:      new Date().toISOString(),
    };
    const key = `user_soil_${vineyard.coords.lat.toFixed(3)}_${vineyard.coords.lon.toFixed(3)}`;
    await AsyncStorage.setItem(key, JSON.stringify(data));
    setUserSoil(data);
    setSoilFormOpen(false);
  }, [vineyard?.coords, soilPhInput, soilTexture, soilOmInput, soilSource]);

  const clearUserSoil = useCallback(async () => {
    if (!vineyard?.coords) return;
    const key = `user_soil_${vineyard.coords.lat.toFixed(3)}_${vineyard.coords.lon.toFixed(3)}`;
    await AsyncStorage.removeItem(key);
    setUserSoil(null);
    setSoilPhInput('');
    setSoilTexture('');
    setSoilOmInput('');
    setSoilSource('user_estimate');
  }, [vineyard?.coords]);

  const weather = useWeather(vineyard?.coords ?? null, vineyard?.varieties ?? []);
  const soil = useSoilData(vineyard?.coords ?? null);

  // Re-calculate diseases with bbchOverride so disease windows match selected stage
  const diseases = useMemo<DiseaseRisk[]>(() => {
    const base = weather.current && weather.forecast.length > 0
      ? calculateDiseaseRisk(
          weather.current, weather.forecast,
          vineyard?.varieties ?? [], [], bbchOverride
        )
      : [...weather.diseases];
    return base.sort((a, b) => b.level - a.level);
  }, [weather.current, weather.forecast, weather.diseases, vineyard?.varieties, bbchOverride]);

  const hasCoords = !!vineyard?.coords;

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl refreshing={weather.loading} onRefresh={weather.refresh} tintColor={Colors.wine} />
        }
      >
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.screenTitle}>Alerty i ryzyko</Text>
          <Text style={styles.screenSubtitle}>
            {hasCoords ? `Dane na żywo dla: ${vineyard?.location || 'Twoja winnica'}` : 'Ustaw lokalizację, aby zobaczyć dane'}
          </Text>
        </View>

        {/* No location */}
        {!hasCoords && (
          <Pressable style={styles.locationBanner} onPress={() => router.push('/pick-location')}>
            <Ionicons name="location-outline" size={16} color={Colors.amber} />
            <Text style={styles.locationBannerText}>Ustaw lokalizację winnicy, aby zobaczyć pogodę i dane gleby</Text>
            <Ionicons name="chevron-forward" size={14} color={Colors.amber} />
          </Pressable>
        )}

        {/* Weather error */}
        {weather.error && hasCoords && (
          <View style={styles.errorBanner}>
            <Ionicons name="cloud-offline-outline" size={16} color={Colors.danger} />
            <Text style={styles.errorText}>
              {weather.error.includes('401')
                ? 'Klucz API pogody jeszcze nieaktywny — aktywacja do 2 godzin od rejestracji'
                : `Dane pogodowe niedostępne: ${weather.error}`}
            </Text>
          </View>
        )}

        {/* Active alerts */}
        {weather.alerts.length > 0 && (
          <>
            <Text style={styles.sectionTitle}>Aktywne alerty</Text>
            {weather.alerts.map((alert, i) => (
              <View key={i} style={styles.alertCard}>
                <Ionicons name="alert-circle" size={18} color={Colors.amber} />
                <Text style={styles.alertText}>{alert}</Text>
              </View>
            ))}
          </>
        )}

        {/* Current weather + forecast */}
        {weather.current && (
          <>
            <Text style={styles.sectionTitle}>Aktualna pogoda</Text>
            <View style={styles.card}>
              <View style={styles.currentWeather}>
                <View>
                  <Text style={styles.currentTemp}>{weather.current.temp}°C</Text>
                  <Text style={styles.currentDesc} numberOfLines={1}>
                    {weather.current.description}
                  </Text>
                </View>
                <View style={styles.currentStats}>
                  <View style={styles.statRow}>
                    <Ionicons name="water-outline" size={13} color={Colors.textTertiary} />
                    <Text style={styles.statText}>{weather.current.humidity}% wilg.</Text>
                  </View>
                  <View style={styles.statRow}>
                    <Ionicons name="navigate-outline" size={13} color={Colors.textTertiary} />
                    <Text style={styles.statText}>{weather.current.wind} km/h wiatr</Text>
                  </View>
                  <View style={styles.statRow}>
                    <Ionicons name="thermometer-outline" size={13} color={Colors.textTertiary} />
                    <Text style={styles.statText}>Odczuwalna {weather.current.feelsLike}°C</Text>
                  </View>
                  {weather.current.rain1h > 0 && (
                    <View style={styles.statRow}>
                      <Ionicons name="rainy-outline" size={13} color={Colors.textTertiary} />
                      <Text style={styles.statText}>{weather.current.rain1h} mm/h deszcz</Text>
                    </View>
                  )}
                </View>
              </View>

              {/* 7-day forecast */}
              {weather.forecastDays.length > 0 && (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={styles.forecastScroll}
                  contentContainerStyle={styles.forecastContainer}
                >
                  {weather.forecastDays.map((day, i) => (
                    <View key={i} style={styles.forecastCard}>
                      <Text style={styles.forecastDay}>{i === 0 ? 'Dziś' : day.day}</Text>
                      <Text style={styles.forecastIcon}>{owmIconToEmoji(day.icon)}</Text>
                      <Text style={styles.forecastHigh}>{day.high}°</Text>
                      <Text style={styles.forecastLow}>{day.low}°</Text>
                      {day.rainMm > 0.5 && (
                        <Text style={styles.forecastRain}>💧{day.rainMm}mm</Text>
                      )}
                    </View>
                  ))}
                </ScrollView>
              )}
            </View>
          </>
        )}

        {/* Disease risk */}
        {diseases.length > 0 && (
          <>
            <Text style={styles.sectionTitle}>Presja chorób</Text>
            <View style={styles.card}>
              {diseases.map((d) => (
                <DiseaseDetailRow key={d.id} disease={d} />
              ))}
              <View style={styles.disclaimerRow}>
                <Ionicons name="information-circle-outline" size={13} color={Colors.textTertiary} />
                <Text style={styles.disclaimerText}>
                  Poziomy ryzyka obliczane na podstawie danych pogodowych i modeli agronomicznych.
                  Weryfikuj obserwacją w terenie przed każdym zabiegiem.
                </Text>
              </View>
            </View>
          </>
        )}

        {/* Soil data */}
        {hasCoords && (
          <>
            <View style={styles.sectionRow}>
              <Text style={styles.sectionTitle}>Gleba i terroir</Text>
              {userSoil && (
                <View style={styles.userSoilBadge}>
                  <Ionicons name="checkmark-circle" size={13} color={Colors.sage} />
                  <Text style={styles.userSoilBadgeText}>
                    {userSoil.source === 'lab_test' ? 'Badanie lab' : 'Twój szacunek'}
                  </Text>
                </View>
              )}
            </View>
            <View style={styles.card}>
              {/* User soil data — shown first if present */}
              {userSoil && (
                <View style={styles.userSoilSection}>
                  <View style={styles.userSoilHeader}>
                    <Ionicons name="flask-outline" size={14} color={Colors.sage} />
                    <Text style={styles.userSoilHeaderText}>
                      {userSoil.source === 'lab_test' ? 'Twoje badanie laboratoryjne' : 'Twoje pomiary (szacunek)'}
                    </Text>
                    <View style={styles.accuracyBadge}>
                      <Text style={styles.accuracyBadgeText}>
                        {userSoil.source === 'lab_test' ? 'Dokładność: wysoka' : 'Dokładność: dobra'}
                      </Text>
                    </View>
                  </View>
                  {userSoil.ph ? <DataRow label="pH (Twoje dane)"           value={userSoil.ph} /> : null}
                  {userSoil.textureLabel ? <DataRow label="Tekstura (Twoje dane)"  value={userSoil.textureLabel} /> : null}
                  {userSoil.organicMatter ? <DataRow label="Materia organiczna"     value={userSoil.organicMatter} unit="%" /> : null}
                  <View style={styles.userSoilFooter}>
                    <Text style={styles.userSoilDate}>
                      Zapisano: {new Date(userSoil.savedAt).toLocaleDateString('pl-PL')}
                    </Text>
                    <Pressable onPress={clearUserSoil}>
                      <Text style={styles.clearSoilBtn}>Usuń</Text>
                    </Pressable>
                  </View>
                  <View style={styles.soilDivider} />
                  <Text style={styles.soilGridsLabel}>Dane modelowe SoilGrids (tło):</Text>
                </View>
              )}
              {soil.loading ? (
                <View style={styles.soilLoading}>
                  <ActivityIndicator color={Colors.wine} size="small" />
                  <Text style={styles.soilLoadingText}>Wczytuję dane glebowe z SoilGrids (ISRIC/FAO)…</Text>
                </View>
              ) : soil.error ? (
                <Text style={styles.soilError}>Dane glebowe chwilowo niedostępne</Text>
              ) : (
                <>
                  <DataRow label="Tekstura (USDA)"      value={interpretSoilTexture(soil.clay, soil.sand, soil.silt)} />
                  <DataRow label="Glina"                value={soil.clay != null ? soil.clay.toFixed(1) : null} unit="%" />
                  <DataRow label="Piasek"               value={soil.sand != null ? soil.sand.toFixed(1) : null} unit="%" />
                  <DataRow label="Pył"                  value={soil.silt != null ? soil.silt.toFixed(1) : null} unit="%" />
                  <DataRow label="pH gleby (0–5 cm)"    value={soil.ph != null ? soil.ph.toFixed(1) : null} />
                  <DataRow label="Węgiel organiczny"    value={soil.organicCarbon != null ? soil.organicCarbon.toFixed(1) : null} unit="g/kg" />
                  <DataRow label="Wysokość n.p.m."      value={soil.elevationM != null ? Math.round(soil.elevationM) : null} unit="m" />
                  <DataRow label="Retencja wody"        value={interpretWaterRetention(soil.clay, soil.sand, soil.silt)} />
                  <DataRow label="Wrażliwość na suszę"  value={interpretDroughtSensitivity(soil.clay, soil.sand, soil.silt)} />

                  {(() => {
                    const phInterp = interpretPH(soil.ph);
                    return phInterp ? (
                      <View style={styles.soilNote}>
                        <Text style={styles.soilNoteLabel}>Uwaga pH</Text>
                        <Text style={styles.soilNoteText}>{phInterp.interpretation}</Text>
                      </View>
                    ) : null;
                  })()}

                  {(() => {
                    const ocInterp = interpretOrganicCarbon(soil.organicCarbon);
                    return ocInterp ? (
                      <View style={styles.soilNote}>
                        <Text style={styles.soilNoteLabel}>Węgiel organiczny — {ocInterp.label}</Text>
                        <Text style={styles.soilNoteText}>{ocInterp.implication}</Text>
                      </View>
                    ) : null;
                  })()}

                  {(() => {
                    const implications = getSoilVineyardImplications(soil.clay, soil.sand, soil.silt);
                    const wineNote = getSoilWineStyleNote(soil.clay, soil.sand, soil.silt);
                    return implications.length ? (
                      <View style={styles.soilNote}>
                        <Text style={styles.soilNoteLabel}>Implikacje dla winnicy</Text>
                        {implications.map((imp, i) => (
                          <Text key={i} style={styles.soilNoteText}>· {imp}</Text>
                        ))}
                        {wineNote && <Text style={[styles.soilNoteText, { marginTop: 4, fontStyle: 'italic' }]}>{wineNote}</Text>}
                      </View>
                    ) : null;
                  })()}

                  <View style={styles.soilSource}>
                    <Text style={styles.soilSourceText}>
                      Gleba: SoilGrids 2.0 (ISRIC/FAO) · Tekstura: USDA (NRCS) · Wys.: OpenTopoData SRTM
                    </Text>
                  </View>
                </>
              )}

              {/* Add own measurements button */}
              <Pressable
                style={styles.addSoilBtn}
                onPress={() => setSoilFormOpen((v) => !v)}
              >
                <Ionicons
                  name={soilFormOpen ? 'chevron-up' : 'add-circle-outline'}
                  size={16} color={Colors.wine}
                />
                <Text style={styles.addSoilBtnText}>
                  {userSoil ? 'Edytuj własne pomiary gleby' : 'Dodaj własne pomiary gleby'}
                </Text>
                <View style={styles.higherAccBadge}>
                  <Text style={styles.higherAccText}>Wyższa dokładność</Text>
                </View>
              </Pressable>

              {soilFormOpen && (
                <View style={styles.soilForm}>
                  <Text style={styles.soilFormTitle}>Własne dane gleby</Text>
                  <Text style={styles.soilFormHint}>
                    Twoje dane zastąpią szacunek SoilGrids w analizach AI, dobieraniu odmian i skanowaniu.
                  </Text>

                  {/* Source type */}
                  <Text style={styles.soilFormLabel}>Typ danych</Text>
                  <View style={styles.sourceRow}>
                    {(['user_estimate', 'lab_test'] as const).map((s) => (
                      <Pressable
                        key={s}
                        style={[styles.sourceOption, soilSource === s && styles.sourceOptionActive]}
                        onPress={() => setSoilSource(s)}
                      >
                        <Text style={[styles.sourceOptionText, soilSource === s && styles.sourceOptionTextActive]}>
                          {s === 'lab_test' ? '🔬 Badanie lab' : '👤 Własny szacunek'}
                        </Text>
                      </Pressable>
                    ))}
                  </View>

                  {/* pH */}
                  <Text style={styles.soilFormLabel}>pH gleby</Text>
                  <TextInput
                    style={styles.soilInput}
                    placeholder="np. 6.5"
                    placeholderTextColor={Colors.textTertiary}
                    value={soilPhInput}
                    onChangeText={setSoilPhInput}
                    keyboardType="decimal-pad"
                  />

                  {/* Texture */}
                  <Text style={styles.soilFormLabel}>Tekstura gleby</Text>
                  <View style={styles.textureGrid}>
                    {TEXTURE_OPTIONS.map((t) => (
                      <Pressable
                        key={t}
                        style={[styles.textureOption, soilTexture === t && styles.textureOptionActive]}
                        onPress={() => setSoilTexture(t)}
                      >
                        <Text style={[styles.textureOptionText, soilTexture === t && styles.textureOptionTextActive]}>
                          {t}
                        </Text>
                      </Pressable>
                    ))}
                  </View>

                  {/* Organic matter */}
                  <Text style={styles.soilFormLabel}>Materia organiczna (opcjonalnie)</Text>
                  <TextInput
                    style={styles.soilInput}
                    placeholder="% masy gleby, np. 2.5"
                    placeholderTextColor={Colors.textTertiary}
                    value={soilOmInput}
                    onChangeText={setSoilOmInput}
                    keyboardType="decimal-pad"
                  />

                  <Pressable style={styles.soilSaveBtn} onPress={saveUserSoil}>
                    <Ionicons name="save-outline" size={16} color={Colors.textInverse} />
                    <Text style={styles.soilSaveBtnText}>Zapisz moje dane gleby</Text>
                  </Pressable>
                </View>
              )}
            </View>
          </>
        )}

        {/* Set location CTA if missing */}
        {!hasCoords && (
          <Pressable style={styles.setLocationCard} onPress={() => router.push('/pick-location')}>
            <Ionicons name="map-outline" size={28} color={Colors.wine} />
            <Text style={styles.setLocationTitle}>Ustaw lokalizację winnicy</Text>
            <Text style={styles.setLocationText}>
              Oznacz swoją winnicę na mapie, aby uzyskać dane pogodowe na żywo, ryzyko chorób i dane glebowe z pomiarów satelitarnych.
            </Text>
            <View style={styles.setLocationBtn}>
              <Text style={styles.setLocationBtnText}>Otwórz mapę</Text>
            </View>
          </Pressable>
        )}

        {hasCoords && (
          <Pressable style={styles.changeLocationRow} onPress={() => router.push('/pick-location')}>
            <Ionicons name="location-outline" size={14} color={Colors.wine} />
            <Text style={styles.changeLocationText}>
              {vineyard?.coords
                ? `${vineyard.coords.lat.toFixed(4)}°N, ${vineyard.coords.lon.toFixed(4)}°E — kliknij, aby zmienić`
                : 'Ustaw lokalizację'}
            </Text>
          </Pressable>
        )}

        {/* Polecane odmiany */}
        {hasCoords && (
          <>
            <Text style={styles.sectionTitle}>Polecane odmiany</Text>
            {(() => {
              const lat  = vineyard?.coords?.lat ?? 52;
              const elev = soil.elevationM ?? 150;
              const gdd  = gddEstimate(lat, elev);
              const soilProfile: MergedSoilProfile | undefined = userSoil?.ph || soil.ph != null ? {
                effectiveSource:   userSoil?.ph ? (userSoil.source === 'lab_test' ? 'lab_test' : 'user_estimate') : 'soilgrids_250m',
                confidence:        userSoil?.ph ? (userSoil.source === 'lab_test' ? 'high' : 'medium') : 'low',
                confidenceNumeric: userSoil?.ph ? (userSoil.source === 'lab_test' ? 1.0 : 0.75) : 0.45,
                phH2O:             userSoil?.ph ? parseFloat(userSoil.ph) : (soil.ph ?? undefined),
                clayPct:           soil.clay ?? undefined,
                sandPct:           soil.sand ?? undefined,
                textureClass:      userSoil?.textureLabel || interpretSoilTexture(soil.clay, soil.sand, soil.silt) || undefined,
                sourceLabel:       userSoil?.ph ? (userSoil.source === 'lab_test' ? 'Badanie laboratoryjne' : 'Pomiary użytkownika') : 'SoilGrids 250m',
                explanationPL:     '',
                limitationsPL:     userSoil?.ph ? [] : ['Szacunek modelu 250m, nie pomiar laboratoryjny'],
              } : undefined;
              const a8Result = recommendVarieties({
                countryCode: 'PL',
                lat,
                lon:              vineyard?.coords?.lon ?? 19,
                elevationM:       elev,
                gddEstimate:      gdd,
                soilProfile,
                existingVarietyIds: vineyard?.varieties ?? [],
                userGoals:        { wineColor: 'any', diseaseResistancePriority: 'medium' },
              });
              const recs = adaptA8Recs(a8Result.recommendations, gdd);
              if (recs.length === 0) return (
                <View style={styles.card}>
                  <Text style={styles.recEmpty}>
                    Uzupełnij dane gleby i lokalizacji, aby zobaczyć rekomendacje odmian dla Twojej winnicy.
                  </Text>
                </View>
              );
              return (
                <View style={styles.card}>
                  {/* GDD context header */}
                  {recs.length > 0 && (
                    <View style={styles.gddHeader}>
                      <Ionicons name="thermometer-outline" size={12} color={Colors.textTertiary} />
                      <Text style={styles.gddHeaderText}>
                        Szacowane GDD dla Twojej lokalizacji: ~{recs[0].gddEst} (baza 10°C, kwiecień–październik)
                      </Text>
                    </View>
                  )}

                  {recs.map((rec, i) => (
                    <View key={rec.variety.name}
                      style={[styles.recRow, i < recs.length - 1 && styles.recRowBorder]}>
                      <View style={styles.recLeft}>
                        <View style={styles.recNameRow}>
                          <Text style={styles.recName}>{rec.variety.name}</Text>
                          {rec.variety.isPIWI && (
                            <View style={styles.piwiBadge}>
                              <Text style={styles.piwiBadgeText}>PIWI</Text>
                            </View>
                          )}
                          <View style={[styles.typeBadge,
                            { backgroundColor: rec.variety.type === 'red' ? Colors.dangerLight : Colors.sageLight }]}>
                            <Text style={[styles.typeBadgeText,
                              { color: rec.variety.type === 'red' ? Colors.danger : Colors.sage }]}>
                              {rec.variety.type === 'red' ? 'czerwona' : 'biała'}
                            </Text>
                          </View>
                          <Text style={styles.gddNeeded}>
                            GDD {rec.gddNeeded[0]}–{rec.gddNeeded[1]}
                          </Text>
                        </View>

                        {/* Positive reasons */}
                        {rec.reasons.map((r, j) => (
                          <View key={j} style={styles.recReasonRow}>
                            <Text style={[styles.recReasonDot, { color: Colors.sage }]}>✓</Text>
                            <Text style={styles.recReason}>{r}</Text>
                          </View>
                        ))}

                        {/* Warnings */}
                        {rec.warnings.map((w, j) => (
                          <View key={`w${j}`} style={styles.recReasonRow}>
                            <Text style={[styles.recReasonDot, { color: Colors.amber }]}>!</Text>
                            <Text style={[styles.recReason, { color: Colors.amber }]}>{w}</Text>
                          </View>
                        ))}

                        {/* Wine potential */}
                        {rec.winePotential && (
                          <Text style={styles.winePotential}>{rec.winePotential}</Text>
                        )}
                      </View>
                      <View style={[styles.fitBadge, { backgroundColor: rec.fitColor + '22', borderColor: rec.fitColor + '44' }]}>
                        <Text style={[styles.fitLabel, { color: rec.fitColor }]}>{rec.fitLabel}</Text>
                      </View>
                    </View>
                  ))}
                  <View style={styles.recSource}>
                    <Text style={styles.recSourceText}>
                      Na podstawie: lokalizacji ({vineyard?.coords?.lat.toFixed(1)}°N), gleby, klimatu. Zawsze testuj odmianę lokalnie.
                    </Text>
                  </View>
                </View>
              );
            })()}
          </>
        )}

        <View style={{ height: 16 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  scroll: { paddingHorizontal: 20, paddingBottom: 8 },

  header: { paddingTop: 16, marginBottom: 20 },
  screenTitle: { fontSize: 26, fontWeight: '700', color: Colors.textPrimary, letterSpacing: -0.5 },
  screenSubtitle: { fontSize: 14, color: Colors.textSecondary, marginTop: 4 },

  sectionTitle: {
    fontSize: 13, fontWeight: '600', color: Colors.textTertiary,
    letterSpacing: 0.6, textTransform: 'uppercase', marginBottom: 10,
  },

  card: {
    backgroundColor: Colors.surface, borderRadius: 14, padding: 16, marginBottom: 24,
    shadowColor: Colors.shadow, shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1, shadowRadius: 8, elevation: 2,
  },

  locationBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: Colors.amberLight, borderRadius: 12, padding: 14, marginBottom: 20,
    borderWidth: 1, borderColor: Colors.amberBorder,
  },
  locationBannerText: { flex: 1, fontSize: 13, color: Colors.amber, fontWeight: '500' },

  errorBanner: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 8,
    backgroundColor: Colors.dangerLight, borderRadius: 12, padding: 14, marginBottom: 16,
    borderWidth: 1, borderColor: Colors.dangerBorder,
  },
  errorText: { flex: 1, fontSize: 13, color: Colors.danger, lineHeight: 19 },

  alertCard: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 10,
    backgroundColor: Colors.amberLight, borderRadius: 12, padding: 14, marginBottom: 16,
    borderWidth: 1, borderColor: Colors.amberBorder,
  },
  alertText: { flex: 1, fontSize: 14, color: Colors.amber, lineHeight: 20, fontWeight: '500' },

  currentWeather: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'flex-start', marginBottom: 12, paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: Colors.border,
  },
  currentTemp: { fontSize: 36, fontWeight: '700', color: Colors.textPrimary, letterSpacing: -1 },
  currentDesc: { fontSize: 14, color: Colors.textSecondary, marginTop: 2, textTransform: 'capitalize' },
  currentStats: { gap: 5, alignItems: 'flex-end' },
  statRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  statText: { fontSize: 13, color: Colors.textSecondary },

  forecastScroll: { marginHorizontal: -4 },
  forecastContainer: { gap: 8, paddingHorizontal: 4 },
  forecastCard: {
    alignItems: 'center', backgroundColor: Colors.surfaceWarm,
    borderRadius: 10, paddingVertical: 12, paddingHorizontal: 10,
    minWidth: 60, gap: 3,
  },
  forecastDay: { fontSize: 11, fontWeight: '600', color: Colors.textTertiary },
  forecastIcon: { fontSize: 22 },
  forecastHigh: { fontSize: 15, fontWeight: '700', color: Colors.textPrimary },
  forecastLow: { fontSize: 12, color: Colors.textTertiary },
  forecastRain: { fontSize: 11, color: '#4A6E8A' },

  diseaseDetail: { marginBottom: 18 },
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
    borderRadius: 3, overflow: 'hidden', marginBottom: 8,
  },
  diseaseBarFill: { height: 6, borderRadius: 3 },
  diseaseDetailDesc: { fontSize: 13, color: Colors.textSecondary, lineHeight: 19 },

  disclaimerRow: {
    flexDirection: 'row', gap: 6, marginTop: 4,
    paddingTop: 14, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Colors.border,
  },
  disclaimerText: { flex: 1, fontSize: 12, color: Colors.textTertiary, lineHeight: 18 },

  dataRow: {
    flexDirection: 'row', justifyContent: 'space-between',
    paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.borderLight,
  },
  dataLabel: { fontSize: 13, color: Colors.textSecondary },
  dataValue: { fontSize: 13, fontWeight: '600', color: Colors.textPrimary },

  soilLoading: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 },
  soilLoadingText: { fontSize: 13, color: Colors.textTertiary, flex: 1 },
  soilError: { fontSize: 13, color: Colors.textTertiary },
  soilNote: {
    marginTop: 12, paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Colors.borderLight,
  },
  soilNoteLabel: { fontSize: 11, fontWeight: '600', color: Colors.textTertiary, letterSpacing: 0.5, textTransform: 'uppercase', marginBottom: 6 },
  soilNoteText: { fontSize: 13, color: Colors.textSecondary, lineHeight: 19 },
  soilSource: { marginTop: 12, paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Colors.border },
  soilSourceText: { fontSize: 11, color: Colors.textTertiary, textAlign: 'center' },

  // User soil data
  sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  userSoilBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: Colors.sageLight, borderRadius: 12, paddingHorizontal: 8, paddingVertical: 3 },
  userSoilBadgeText: { fontSize: 11, fontWeight: '600', color: Colors.sage },
  userSoilSection: { marginBottom: 8 },
  userSoilHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 },
  userSoilHeaderText: { fontSize: 13, fontWeight: '600', color: Colors.sage, flex: 1 },
  accuracyBadge: { backgroundColor: Colors.sageLight, borderRadius: 8, paddingHorizontal: 7, paddingVertical: 2 },
  accuracyBadgeText: { fontSize: 10, fontWeight: '600', color: Colors.sage },
  userSoilFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6 },
  userSoilDate: { fontSize: 11, color: Colors.textTertiary },
  clearSoilBtn: { fontSize: 12, color: Colors.danger, fontWeight: '600' },
  soilDivider: { height: StyleSheet.hairlineWidth, backgroundColor: Colors.border, marginVertical: 10 },
  soilGridsLabel: { fontSize: 11, color: Colors.textTertiary, marginBottom: 6, fontStyle: 'italic' },

  // Add soil button
  addSoilBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Colors.border, marginTop: 4 },
  addSoilBtnText: { fontSize: 14, color: Colors.wine, fontWeight: '600', flex: 1 },
  higherAccBadge: { backgroundColor: Colors.sageLight, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3 },
  higherAccText: { fontSize: 10, fontWeight: '700', color: Colors.sage },

  // Soil form
  soilForm: { paddingTop: 12, gap: 6 },
  soilFormTitle: { fontSize: 15, fontWeight: '700', color: Colors.textPrimary, marginBottom: 2 },
  soilFormHint: { fontSize: 12, color: Colors.textSecondary, lineHeight: 17, marginBottom: 8 },
  soilFormLabel: { fontSize: 12, fontWeight: '600', color: Colors.textSecondary, marginTop: 8 },
  soilInput: {
    backgroundColor: Colors.surfaceWarm, borderRadius: 10,
    paddingHorizontal: 12, paddingVertical: 10, fontSize: 15,
    color: Colors.textPrimary, borderWidth: StyleSheet.hairlineWidth, borderColor: Colors.border,
  },
  sourceRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
  sourceOption: { flex: 1, paddingVertical: 10, borderRadius: 10, alignItems: 'center', borderWidth: 1.5, borderColor: Colors.border, backgroundColor: Colors.surfaceWarm },
  sourceOptionActive: { borderColor: Colors.wine, backgroundColor: Colors.wineBorder + '22' },
  sourceOptionText: { fontSize: 13, color: Colors.textSecondary, fontWeight: '500' },
  sourceOptionTextActive: { color: Colors.wine, fontWeight: '700' },
  textureGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  textureOption: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20, borderWidth: 1.5, borderColor: Colors.border, backgroundColor: Colors.surfaceWarm },
  textureOptionActive: { borderColor: Colors.wine, backgroundColor: Colors.wineBorder + '22' },
  textureOptionText: { fontSize: 12, color: Colors.textSecondary, fontWeight: '500' },
  textureOptionTextActive: { color: Colors.wine, fontWeight: '700' },
  soilSaveBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: Colors.wine, borderRadius: 12, paddingVertical: 14, marginTop: 12 },
  soilSaveBtnText: { fontSize: 14, fontWeight: '700', color: Colors.textInverse },

  setLocationCard: {
    backgroundColor: Colors.surface, borderRadius: 14, padding: 24,
    alignItems: 'center', gap: 10, marginBottom: 24,
    shadowColor: Colors.shadow, shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1, shadowRadius: 8, elevation: 2,
  },
  setLocationTitle: { fontSize: 17, fontWeight: '700', color: Colors.textPrimary },
  setLocationText: { fontSize: 14, color: Colors.textSecondary, textAlign: 'center', lineHeight: 21 },
  setLocationBtn: {
    backgroundColor: Colors.wine, borderRadius: 12,
    paddingHorizontal: 24, paddingVertical: 12, marginTop: 4,
  },
  setLocationBtnText: { fontSize: 14, fontWeight: '600', color: Colors.textInverse },

  recEmpty:    { fontSize: 13, color: Colors.textTertiary, lineHeight: 20 },
  gddHeader: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: Colors.surfaceWarm, borderRadius: 8,
    padding: 10, marginBottom: 12,
  },
  gddHeaderText: { flex: 1, fontSize: 11, color: Colors.textTertiary, lineHeight: 16 },
  gddNeeded: { fontSize: 9, color: Colors.textTertiary, fontWeight: '500' },
  winePotential: {
    fontSize: 11, color: Colors.textTertiary, fontStyle: 'italic',
    marginTop: 4, lineHeight: 16,
  },
  recRow:      { paddingVertical: 14, gap: 8 },
  recRowBorder:{ borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: Colors.borderLight },
  recLeft:     { flex: 1, gap: 4 },
  recNameRow:  { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  recName:     { fontSize: 15, fontWeight: '700', color: Colors.textPrimary },
  piwiBadge: {
    backgroundColor: Colors.sageLight, borderRadius: 4,
    paddingHorizontal: 5, paddingVertical: 1,
  },
  piwiBadgeText: { fontSize: 9, fontWeight: '700', color: Colors.sage, letterSpacing: 0.5 },
  typeBadge: {
    borderRadius: 4, paddingHorizontal: 6, paddingVertical: 1,
  },
  typeBadgeText: { fontSize: 9, fontWeight: '600' },
  recReasonRow:  { flexDirection: 'row', gap: 5 },
  recReasonDot:  { fontSize: 12, color: Colors.textTertiary, lineHeight: 18 },
  recReason:     { flex: 1, fontSize: 12, color: Colors.textSecondary, lineHeight: 18 },
  fitBadge: {
    borderRadius: 8, paddingHorizontal: 9, paddingVertical: 5,
    borderWidth: 1, alignSelf: 'flex-start', marginTop: 2,
  },
  fitLabel:  { fontSize: 11, fontWeight: '700' },
  recSource: {
    marginTop: 12, paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Colors.border,
  },
  recSourceText: { fontSize: 11, color: Colors.textTertiary, lineHeight: 17 },

  changeLocationRow: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    justifyContent: 'center', paddingVertical: 8, marginBottom: 8,
  },
  changeLocationText: { fontSize: 12, color: Colors.wine },
});
