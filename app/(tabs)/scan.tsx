import { useState, useRef, useCallback, useEffect } from 'react';
import { Animated } from 'react-native';
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  Image,
  ScrollView,
  ActivityIndicator,
  Alert,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Colors } from '../../constants/colors';
import { SCAN_RESULTS } from '../../data/mock';
import { ScanResult, SeverityLevel, LogEntry, VineyardProfile } from '../../types';
import { analyzeVineImage, analyzeFollowUpPhoto, ScanContext } from '../../services/scanAI';
import { sendAskMessage } from '../../services/askAI';
import { getRecentEntriesForContext, addLogEntry } from '../../hooks/useLog';
import { HealthStatus } from '../../types';
import * as Haptics from 'expo-haptics';

type ScanState = 'camera' | 'selecting' | 'analyzing' | 'result' | 'error';

const MAX_PHOTOS = 4;
const PHOTO_TIPS = [
  'Spód liścia — szukaj sporulacji lub szkodników',
  'Szersze ujęcie krzewu — zasięg objawów',
  'Grono lub pęd — dodatkowe części rośliny',
];

const SEVERITY_CONFIG: Record<SeverityLevel, { label: string; color: string; bg: string }> = {
  none:   { label: 'Zdrowe',             color: Colors.sage,   bg: Colors.sageLight   },
  low:    { label: 'Niskie ryzyko',      color: Colors.amber,  bg: Colors.amberLight  },
  medium: { label: 'Średnie ryzyko',     color: Colors.amber,  bg: Colors.amberLight  },
  high:   { label: 'Wysokie ryzyko',     color: Colors.danger, bg: Colors.dangerLight },
};

const HEALTH_CONFIG: Record<HealthStatus, { icon: string; color: string; bg: string; label: string }> = {
  healthy:  { icon: 'checkmark-circle', color: Colors.sage,   bg: Colors.sageLight,   label: 'Wygląda zdrowo' },
  monitor:  { icon: 'eye-outline',      color: Colors.amber,  bg: Colors.amberLight,  label: 'Warto obserwować' },
  concerns: { icon: 'warning-outline',  color: Colors.danger, bg: Colors.dangerLight, label: 'Wymaga uwagi' },
  unclear:  { icon: 'help-circle-outline', color: Colors.textTertiary, bg: Colors.surfaceWarm, label: 'Niejednoznaczne' },
};

function ConfidenceBar({ value, color }: { value: number; color: string }) {
  const anim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(anim, { toValue: value, duration: 700, useNativeDriver: false }).start();
  }, [value]);
  const width = anim.interpolate({ inputRange: [0, 100], outputRange: ['0%', '100%'] });
  return (
    <View style={styles.confidenceTrack}>
      <Animated.View style={[styles.confidenceFill, { width, backgroundColor: color }]} />
    </View>
  );
}

const PLANT_PART_LABELS: Record<string, string> = {
  leaf_top:   'Liść (góra)',
  leaf_bottom:'Liść (spód)',
  cluster:    'Gronko',
  berry:      'Jagoda',
  shoot:      'Pęd',
  cane:       'Łoza',
  trunk:      'Pień',
  root:       'Korzeń',
  canopy:     'Korona',
  unknown:    'Nieznana część',
};

function ResultSheet({
  result,
  imageUri,
  onScanAgain,
  onSaveToLog,
  onAddPhoto,
  resultSaved,
}: {
  result: ScanResult;
  imageUri: string;
  onScanAgain: () => void;
  onSaveToLog: () => void;
  onAddPhoto: () => void;
  resultSaved: boolean;
}) {
  const severity = SEVERITY_CONFIG[result.severity];
  const health   = HEALTH_CONFIG[result.healthStatus ?? 'unclear'];
  const isHealthy = result.healthStatus === 'healthy' || result.healthStatus === 'monitor';

  return (
    <ScrollView style={styles.resultScroll} showsVerticalScrollIndicator={false}>
      <Image source={{ uri: imageUri }} style={styles.resultImage} resizeMode="cover" />

      <View style={styles.resultContent}>
        {/* Plant part badge */}
        {result.detectedPlantPart && result.detectedPlantPart !== 'unknown' && (
          <View style={styles.plantPartBadge}>
            <Ionicons name="leaf-outline" size={12} color={Colors.textTertiary} />
            <Text style={styles.plantPartText}>
              {PLANT_PART_LABELS[result.detectedPlantPart] ?? result.detectedPlantPart}
            </Text>
          </View>
        )}

        {/* Unclear warning */}
        {result.isUnclear && (
          <View style={styles.unclearBox}>
            <Ionicons name="eye-off-outline" size={16} color={Colors.amber} />
            <Text style={styles.unclearText}>
              Jakość zdjęcia utrudnia diagnozę. Spróbuj bliżej, w lepszym świetle lub z wyraźniejszym ostrzeniem.
            </Text>
          </View>
        )}

        {/* ── HEALTH STATUS CARD ── */}
        <View style={[styles.healthCard, { backgroundColor: health.bg }]}>
          <View style={styles.healthCardTop}>
            <Ionicons name={health.icon as any} size={26} color={health.color} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.healthLabel, { color: health.color }]}>{health.label}</Text>
              {result.healthNote ? (
                <Text style={[styles.healthNote, { color: health.color }]}>{result.healthNote}</Text>
              ) : null}
            </View>
          </View>
        </View>

        {/* ── HEALTHY / MONITOR → Agronomic view ── */}
        {isHealthy && (
          <>
            {result.agronomicObservations && result.agronomicObservations.length > 0 && (
              <View style={styles.section}>
                <Text style={styles.fieldLabel}>Obserwacje agronomiczne</Text>
                {result.agronomicObservations.map((obs, i) => (
                  <View key={i} style={styles.listRow}>
                    <Text style={[styles.listBullet, { color: Colors.sage }]}>✓</Text>
                    <Text style={styles.listText}>{obs}</Text>
                  </View>
                ))}
              </View>
            )}

            {result.upcomingRisks && result.upcomingRisks.length > 0 && (
              <View style={styles.section}>
                <Text style={styles.fieldLabel}>Co warto monitorować</Text>
                {result.upcomingRisks.map((risk, i) => (
                  <View key={i} style={styles.listRow}>
                    <Text style={[styles.listBullet, { color: Colors.amber }]}>→</Text>
                    <Text style={styles.listText}>{risk}</Text>
                  </View>
                ))}
              </View>
            )}

            {result.recommendations && result.recommendations.length > 0 && (
              <View style={styles.section}>
                <Text style={styles.fieldLabel}>Opcjonalne działania</Text>
                {result.recommendations.map((rec, i) => (
                  <View key={i} style={styles.listRow}>
                    <Text style={[styles.listBullet, { color: Colors.wine }]}>{i + 1}.</Text>
                    <Text style={styles.listText}>{rec}</Text>
                  </View>
                ))}
              </View>
            )}
          </>
        )}

        {/* ── CONCERNS / UNCLEAR → Full disease diagnosis ── */}
        {!isHealthy && (
          <>
            {/* Diagnosis */}
            <View style={[styles.diagnosisHeader, { backgroundColor: severity.bg }]}>
              <Text style={[styles.diagnosisTitle, { color: severity.color }]}>
                {result.primaryDiagnosis}
              </Text>
              <View style={styles.severityBadge}>
                <View style={[styles.severityDot, { backgroundColor: severity.color }]} />
                <Text style={[styles.severityLabel, { color: severity.color }]}>
                  {severity.label}
                </Text>
              </View>
            </View>

            {/* Split confidence */}
            {(result.imageQualityConfidence || result.symptomDetectionConfidence || result.causeIdentificationConfidence) && (
              <View style={styles.section}>
                <Text style={styles.fieldLabel}>Pewność oceny</Text>
                <View style={styles.confidencePills}>
                  {result.imageQualityConfidence && (
                    <View style={[styles.confPill, { backgroundColor: result.imageQualityConfidence === 'good' ? Colors.sageLight : result.imageQualityConfidence === 'medium' ? Colors.amberLight : Colors.dangerLight }]}>
                      <Text style={[styles.confPillLabel, { color: result.imageQualityConfidence === 'good' ? Colors.sage : result.imageQualityConfidence === 'medium' ? Colors.amber : Colors.danger }]}>
                        Zdjęcie: {result.imageQualityConfidence === 'good' ? 'dobre' : result.imageQualityConfidence === 'medium' ? 'średnie' : 'słabe'}
                      </Text>
                    </View>
                  )}
                  {result.symptomDetectionConfidence && (
                    <View style={[styles.confPill, { backgroundColor: result.symptomDetectionConfidence === 'high' ? Colors.sageLight : result.symptomDetectionConfidence === 'medium' ? Colors.amberLight : Colors.dangerLight }]}>
                      <Text style={[styles.confPillLabel, { color: result.symptomDetectionConfidence === 'high' ? Colors.sage : result.symptomDetectionConfidence === 'medium' ? Colors.amber : Colors.danger }]}>
                        Objawy: {result.symptomDetectionConfidence === 'high' ? 'wyraźne' : result.symptomDetectionConfidence === 'medium' ? 'subtelne' : 'niejednoznaczne'}
                      </Text>
                    </View>
                  )}
                  {result.causeIdentificationConfidence && (
                    <View style={[styles.confPill, { backgroundColor: result.causeIdentificationConfidence === 'high' ? Colors.sageLight : result.causeIdentificationConfidence === 'medium' ? Colors.amberLight : Colors.dangerLight }]}>
                      <Text style={[styles.confPillLabel, { color: result.causeIdentificationConfidence === 'high' ? Colors.sage : result.causeIdentificationConfidence === 'medium' ? Colors.amber : Colors.danger }]}>
                        Przyczyna: {result.causeIdentificationConfidence === 'high' ? 'wyraźna' : result.causeIdentificationConfidence === 'medium' ? 'możliwa' : 'spekulatywna'}
                      </Text>
                    </View>
                  )}
                </View>
                {result.causeIdentificationNote ? (
                  <Text style={styles.confNote}>{result.causeIdentificationNote}</Text>
                ) : null}
              </View>
            )}

            {/* Observed symptoms */}
            {result.observedSymptoms && result.observedSymptoms.length > 0 && (
              <View style={styles.section}>
                <Text style={styles.fieldLabel}>Zaobserwowane objawy</Text>
                {result.observedSymptoms.map((s, i) => (
                  <View key={i} style={styles.listRow}>
                    <Text style={styles.listBullet}>·</Text>
                    <Text style={styles.listText}>{s}</Text>
                  </View>
                ))}
              </View>
            )}

            {/* Alternatives */}
            {result.alternatives.length > 0 && (
              <View style={styles.section}>
                <Text style={styles.fieldLabel}>Alternatywne wyjaśnienia</Text>
                {result.alternatives.map((alt, i) => (
                  <View key={i} style={styles.listRow}>
                    <Text style={styles.listBullet}>·</Text>
                    <Text style={styles.listText}>{alt}</Text>
                  </View>
                ))}
              </View>
            )}

            {/* Recommendations */}
            {result.recommendations.length > 0 && (
              <View style={styles.section}>
                <Text style={styles.fieldLabel}>Zalecane kolejne kroki</Text>
                {result.recommendations.map((rec, i) => (
                  <View key={i} style={styles.listRow}>
                    <Text style={[styles.listBullet, { color: Colors.wine }]}>{i + 1}.</Text>
                    <Text style={styles.listText}>{rec}</Text>
                  </View>
                ))}
              </View>
            )}

            {/* Upcoming risks */}
            {result.upcomingRisks && result.upcomingRisks.length > 0 && (
              <View style={styles.section}>
                <Text style={styles.fieldLabel}>Co obserwować dalej</Text>
                {result.upcomingRisks.map((r, i) => (
                  <View key={i} style={styles.listRow}>
                    <Text style={[styles.listBullet, { color: Colors.amber }]}>→</Text>
                    <Text style={styles.listText}>{r}</Text>
                  </View>
                ))}
              </View>
            )}
          </>
        )}

        {/* Notes */}
        {result.notes ? (
          <View style={styles.disclaimerBox}>
            <Ionicons name="information-circle-outline" size={15} color={Colors.textTertiary} />
            <Text style={styles.disclaimerText}>{result.notes}</Text>
          </View>
        ) : null}

        {/* Follow-up photo request */}
        {result.needsMorePhotos && (
          <Pressable style={styles.followUpBox} onPress={onAddPhoto}>
            <View style={styles.followUpLeft}>
              <Ionicons name="camera-outline" size={20} color={Colors.wine} />
              <View style={{ flex: 1 }}>
                <Text style={styles.followUpTitle}>Potrzebuję dodatkowego zdjęcia</Text>
                <Text style={styles.followUpText}>{result.needsMorePhotos}</Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={16} color={Colors.wine} />
          </Pressable>
        )}

        {/* Context disclaimer */}
        <View style={styles.contextDisclaimerBox}>
          <Ionicons name="location-outline" size={13} color={Colors.textTertiary} />
          <Text style={styles.contextDisclaimerText}>
            Analiza uwzględnia lokalizację, odmiany, glebę, pogodę i dziennik Twojej winnicy. Chcesz oceny ogólnej lub dla innej winnicy? Zaznacz to w pytaniu poniżej.
          </Text>
        </View>

        {/* Follow-up chat */}
        <FollowUpChat scanResult={result} />

        {/* Actions */}
        <View style={styles.resultActions}>
          <Pressable style={[styles.saveButton, resultSaved && styles.saveButtonDone]} onPress={onSaveToLog}>
            <Ionicons name={resultSaved ? 'checkmark-circle' : 'bookmark-outline'} size={16} color={resultSaved ? Colors.sage : Colors.wine} />
            <Text style={[styles.saveButtonText, resultSaved && { color: Colors.sage }]}>
              {resultSaved ? 'Zapisano' : 'Zapisz do dziennika'}
            </Text>
          </Pressable>
          <Pressable style={styles.scanAgainButton} onPress={onScanAgain}>
            <Ionicons name="camera-outline" size={16} color={Colors.textInverse} />
            <Text style={styles.scanAgainText}>Skanuj ponownie</Text>
          </Pressable>
        </View>

        <View style={{ height: 32 }} />
      </View>
    </ScrollView>
  );
}

// ── Follow-up chat after scan ─────────────────────────────────────────────────

function FollowUpChat({ scanResult }: { scanResult: ScanResult }) {
  const [question, setQuestion]   = useState('');
  const [answer,   setAnswer]     = useState<string | null>(null);
  const [loading,  setLoading]    = useState(false);

  const ask = async () => {
    const q = question.trim();
    if (!q) return;
    setLoading(true);
    setAnswer(null);
    try {
      const scanContext = `Wynik skanu: ${scanResult.primaryDiagnosis}. ` +
        `Status: ${scanResult.healthStatus}. ` +
        (scanResult.observedSymptoms?.length ? `Objawy: ${scanResult.observedSymptoms.join(', ')}. ` : '') +
        (scanResult.notes ? `Uwagi: ${scanResult.notes}` : '');
      const reply = await sendAskMessage(
        `${q}\n\n[Kontekst skanu: ${scanContext}]`,
        [], null, [], []
      );
      setAnswer(reply);
    } catch (e: any) {
      setAnswer('Błąd połączenia. Spróbuj ponownie.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.followUpChat}>
      <Text style={styles.followUpChatTitle}>Zapytaj o wynik</Text>
      <View style={styles.followUpChatRow}>
        <TextInput
          style={styles.followUpInput}
          placeholder="np. Czy to może być mączniak rzekomy?"
          placeholderTextColor={Colors.textTertiary}
          value={question}
          onChangeText={setQuestion}
          onSubmitEditing={ask}
          returnKeyType="send"
          editable={!loading}
        />
        <Pressable
          style={[styles.followUpSend, loading && { opacity: 0.5 }]}
          onPress={ask}
          disabled={loading || !question.trim()}
        >
          {loading
            ? <ActivityIndicator size="small" color={Colors.textInverse} />
            : <Ionicons name="send" size={16} color={Colors.textInverse} />}
        </Pressable>
      </View>
      {answer ? (
        <View style={styles.followUpAnswer}>
          <Text style={styles.followUpAnswerText}>{answer}</Text>
        </View>
      ) : null}
    </View>
  );
}

// ── build context from stored data ───────────────────────────────────────────

async function buildScanContext(): Promise<ScanContext> {
  const profileRaw = await AsyncStorage.getItem('vineyard_profile');
  const profile: VineyardProfile | null = profileRaw ? JSON.parse(profileRaw) : null;
  const bbchOverrideRaw = await AsyncStorage.getItem('bbch_override');
  const bbchOverride = bbchOverrideRaw ? parseInt(bbchOverrideRaw) : null;

  // Weather cache
  let weatherData: any = null;
  if (profile?.coords) {
    const lat = profile.coords.lat.toFixed(3);
    const lon = profile.coords.lon.toFixed(3);
    const raw = await AsyncStorage.getItem(`weather_cache_${lat}_${lon}`);
    if (raw) weatherData = JSON.parse(raw).data;
  }

  // Soil: prefer user measurements > SoilGrids cache
  let soilData: any = null;
  if (profile?.coords) {
    const lat = profile.coords.lat.toFixed(3);
    const lon = profile.coords.lon.toFixed(3);
    // User measurements (higher accuracy)
    const userRaw = await AsyncStorage.getItem(`user_soil_${lat}_${lon}`);
    if (userRaw) {
      const user = JSON.parse(userRaw);
      soilData = {
        ph:            user.ph ? parseFloat(user.ph) : null,
        textureClass:  user.textureLabel || null,
        organicMatterPct: user.organicMatter ? parseFloat(user.organicMatter) : null,
        _source:       user.source,
      };
    } else {
      // Fallback to SoilGrids cache
      const gridRaw = await AsyncStorage.getItem(`soil_cache_${lat}_${lon}`);
      if (gridRaw) soilData = JSON.parse(gridRaw).data ?? JSON.parse(gridRaw);
    }
  }

  // Log entries from unified log (real entries only, last 14 days)
  const logContext = await getRecentEntriesForContext(14);

  // Vine age per variety
  const now = new Date();
  const vineAges = (profile?.varietyPlantings ?? []).map((p) => {
    const age = now.getFullYear() - p.plantingYear + (p.ageAtPlantingYears ?? 1);
    return `${p.variety}: ${age} year${age !== 1 ? 's' : ''} old (planted ${p.plantingYear})`;
  });

  return {
    varieties:          profile?.varieties ?? [],
    location:           profile?.location ?? '',
    coords:             profile?.coords,
    temp:               weatherData?.current?.temp,
    humidity:           weatherData?.current?.humidity,
    rain48hMm:          weatherData?.forecast?.slice(0, 16).reduce((s: number, f: any) => s + (f.rain3h ?? 0), 0),
    windKmh:            weatherData?.current?.wind,
    diseaseRisk:        weatherData?.diseases ?? [],
    recentTreatments:   logContext.treatments,
    recentObservations: logContext.observations,
    recentNotes:        logContext.notes,
    seasonMonth:        now.getMonth() + 1,
    bbch:               bbchOverride ?? undefined,
    soilType:           profile?.soilType ?? soilData?.textureClass,
    soilPH:             profile?.soilPH    ?? soilData?.ph,
    soilClay:           soilData?.clay,
    soilSand:           soilData?.sand,
    elevationM:         soilData?.elevationM,
    vineAges:           vineAges.length > 0 ? vineAges : undefined,
  };
}

// ── main screen ───────────────────────────────────────────────────────────────

export default function ScanScreen() {
  const [permission, requestPermission] = useCameraPermissions();
  const [state, setState]               = useState<ScanState>('camera');
  const [imageUri, setImageUri]         = useState<string | null>(null);
  const [result, setResult]             = useState<ScanResult | null>(null);
  const [errorMsg, setErrorMsg]         = useState<string | null>(null);
  const [facing, setFacing]             = useState<'front' | 'back'>('back');
  const [analyzeProgress, setAnalyzeProgress] = useState('Analizuję winorośl…');
  const [scanCtx, setScanCtx]           = useState<ScanContext | null>(null);
  const [addingPhoto, setAddingPhoto]   = useState(false);
  const [resultSaved, setResultSaved]   = useState(false);
  const [pendingPhotos,  setPendingPhotos]  = useState<string[]>([]);
  const [scanPhotoCount, setScanPhotoCount] = useState(1);
  const cameraRef = useRef<CameraView>(null);

  // Refs for use in useFocusEffect cleanup (avoids stale closures)
  const resultRef   = useRef<ScanResult | null>(null);
  const imageUriRef = useRef<string | null>(null);
  const savedRef    = useRef(false);
  useEffect(() => { resultRef.current   = result;    }, [result]);
  useEffect(() => { imageUriRef.current = imageUri;  }, [imageUri]);
  useEffect(() => { savedRef.current    = resultSaved; }, [resultSaved]);

  const progressMessages = [
    'Analizuję winorośl…',
    'Sprawdzam objawy…',
    'Oceniam presję chorób…',
    'Przeszukuję bazę wiedzy…',
    'Przygotowuję diagnozę…',
  ];

  // Auto-save silently when user navigates away (tab switch) with unsaved result
  useFocusEffect(useCallback(() => {
    return () => {
      if (resultRef.current && imageUriRef.current && !savedRef.current) {
        const r = resultRef.current;
        const uri = imageUriRef.current;
        const partLabel = r.detectedPlantPart
          ? (PLANT_PART_LABELS[r.detectedPlantPart] ?? r.detectedPlantPart)
          : '';
        addLogEntry({
          id:       `scan_${Date.now()}`,
          type:     'observation',
          title:    r.primaryDiagnosis,
          notes:    [partLabel ? `Część rośliny: ${partLabel}` : '', r.notes]
                      .filter(Boolean).join(' ').trim(),
          date:     new Date().toISOString().split('T')[0],
          imageUri: uri,
          category: 'observation',
          isSample: false,
        }).catch(() => {/* silent */});
        savedRef.current = true;
      }
    };
  }, []));

  const runAnalysis = useCallback(async (uris: string[]) => {
    const primary = uris[0];
    setImageUri(primary);
    setScanPhotoCount(uris.length);
    setPendingPhotos([]);
    setResultSaved(false);
    setState('analyzing');

    let i = 0;
    const interval = setInterval(() => {
      i = (i + 1) % progressMessages.length;
      setAnalyzeProgress(progressMessages[i]);
    }, 1800);

    try {
      const ctx = await buildScanContext();
      setScanCtx(ctx);
      const aiResult = await analyzeVineImage(uris, ctx);
      setResult(aiResult);
      setState('result');
    } catch (e: any) {
      clearInterval(interval);
      const msg: string = e?.message ?? 'Analiza nie powiodła się';
      if (msg.includes('not configured')) {
        const mock = SCAN_RESULTS[Math.floor(Math.random() * SCAN_RESULTS.length)];
        setResult(mock);
        setState('result');
      } else {
        setErrorMsg(msg);
        setState('error');
      }
    } finally {
      clearInterval(interval);
    }
  }, []);

  // Follow-up photo when AI requests more info
  const handleAddFollowUpPhoto = useCallback(async () => {
    if (!result || !scanCtx) return;
    setAddingPhoto(true);
    try {
      const res = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.85 });
      if (res.canceled || !res.assets[0]) return;
      const uri = res.assets[0].uri;
      setState('analyzing');
      setAnalyzeProgress('Analizuję dodatkowe zdjęcie…');
      const updated = await analyzeFollowUpPhoto(uri, result, scanCtx);
      setResult(updated);
      setState('result');
    } catch (e: any) {
      setErrorMsg(e?.message ?? 'Nie udało się przetworzyć zdjęcia');
      setState('error');
    } finally {
      setAddingPhoto(false);
    }
  }, [result, scanCtx]);

  const handleCapture = async () => {
    if (!cameraRef.current) return;
    try {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
      const photo = await cameraRef.current.takePictureAsync({ quality: 0.8 });
      if (!photo?.uri) return;
      const next = [...pendingPhotos, photo.uri];
      setPendingPhotos(next);
      setState('selecting');
    } catch {
      Alert.alert('Błąd', 'Nie udało się zrobić zdjęcia. Spróbuj ponownie.');
    }
  };

  const handlePickFromLibrary = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.85,
      allowsMultipleSelection: true,
      selectionLimit: MAX_PHOTOS - pendingPhotos.length,
    });
    if (!res.canceled && res.assets.length > 0) {
      const uris = res.assets.map((a) => a.uri);
      const next = [...pendingPhotos, ...uris].slice(0, MAX_PHOTOS);
      setPendingPhotos(next);
      setState('selecting');
    }
  };

  const handleAddMoreCamera = async () => {
    if (!cameraRef.current || pendingPhotos.length >= MAX_PHOTOS) return;
    setState('camera');
  };

  const handleAddMoreGallery = async () => {
    if (pendingPhotos.length >= MAX_PHOTOS) return;
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.85,
      allowsMultipleSelection: true,
      selectionLimit: MAX_PHOTOS - pendingPhotos.length,
    });
    if (!res.canceled && res.assets.length > 0) {
      const uris = res.assets.map((a) => a.uri);
      setPendingPhotos((prev) => [...prev, ...uris].slice(0, MAX_PHOTOS));
    }
  };

  const handleScanAgain = () => {
    if (result && imageUri && !resultSaved) {
      Alert.alert(
        'Niezapisany wynik',
        'Wynik tego skanu nie został zapisany do dziennika. Zapisać przed nowym skanem?',
        [
          { text: 'Zapisz', onPress: () => { handleSaveToLog().then(() => { setImageUri(null); setResult(null); setErrorMsg(null); setResultSaved(false); setState('camera'); }); } },
          { text: 'Pomiń', style: 'destructive', onPress: () => { setImageUri(null); setResult(null); setErrorMsg(null); setResultSaved(false); setPendingPhotos([]); setState('camera'); } },
          { text: 'Anuluj', style: 'cancel' },
        ]
      );
      return;
    }
    setImageUri(null);
    setResult(null);
    setErrorMsg(null);
    setResultSaved(false);
    setPendingPhotos([]);
    setState('camera');
  };

  const handleSaveToLog = useCallback(async () => {
    if (!result || !imageUri) return;
    try {
      const partLabel = result.detectedPlantPart
        ? (PLANT_PART_LABELS[result.detectedPlantPart] ?? result.detectedPlantPart)
        : '';
      const entry: LogEntry = {
        id:        `scan_${Date.now()}`,
        type:      'observation',
        title:     result.primaryDiagnosis,
        notes:     [
          partLabel ? `Część rośliny: ${partLabel}` : '',
          `Pewność: ${result.confidence}%.`,
          result.notes,
        ].filter(Boolean).join(' ').trim(),
        date:      new Date().toISOString().split('T')[0],
        imageUri,
        category:  'observation',
        isSample:  false,
      };
      await addLogEntry(entry);
      setResultSaved(true);
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert('Zapisano', 'Wynik skanu dodany do dziennika sezonu.');
    } catch {
      Alert.alert('Błąd', 'Nie udało się zapisać do dziennika.');
    }
  }, [result, imageUri]);

  // ── permission loading ──
  if (!permission) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.centered}><ActivityIndicator color={Colors.wine} /></View>
      </SafeAreaView>
    );
  }

  // ── permission denied ──
  if (!permission.granted) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.permissionView}>
          <Ionicons name="camera-outline" size={56} color={Colors.textTertiary} />
          <Text style={styles.permissionTitle}>Wymagany dostęp do aparatu</Text>
          <Text style={styles.permissionText}>
            Vineo potrzebuje dostępu do aparatu, aby skanować winorośl i analizować potencjalne problemy.
          </Text>
          <Pressable style={styles.permissionButton} onPress={requestPermission}>
            <Text style={styles.permissionButtonText}>Zezwól</Text>
          </Pressable>
          <Pressable style={styles.libraryLink} onPress={handlePickFromLibrary}>
            <Text style={styles.libraryLinkText}>Wybierz zdjęcie z galerii</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  // ── selecting (multi-photo queue) ──
  if (state === 'selecting') {
    const tip = PHOTO_TIPS[Math.min(pendingPhotos.length - 1, PHOTO_TIPS.length - 1)];
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.selectingHeader}>
          <Pressable onPress={() => { setPendingPhotos([]); setState('camera'); }}>
            <Ionicons name="arrow-back" size={22} color={Colors.textPrimary} />
          </Pressable>
          <Text style={styles.selectingTitle}>
            {pendingPhotos.length}/{MAX_PHOTOS} zdjęć
          </Text>
          <View style={{ width: 28 }} />
        </View>

        {/* Thumbnails */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.thumbRow} contentContainerStyle={styles.thumbRowContent}>
          {pendingPhotos.map((uri, i) => (
            <View key={i} style={styles.thumbWrap}>
              <Image source={{ uri }} style={styles.thumb} resizeMode="cover" />
              <Pressable style={styles.thumbRemove} onPress={() => setPendingPhotos((p) => p.filter((_, j) => j !== i))}>
                <Ionicons name="close-circle" size={20} color={Colors.danger} />
              </Pressable>
              {i === 0 && (
                <View style={styles.thumbBadge}>
                  <Text style={styles.thumbBadgeText}>Główne</Text>
                </View>
              )}
            </View>
          ))}
          {pendingPhotos.length < MAX_PHOTOS && (
            <Pressable style={styles.thumbAdd} onPress={handleAddMoreGallery}>
              <Ionicons name="add" size={28} color={Colors.textTertiary} />
            </Pressable>
          )}
        </ScrollView>

        {/* Tip for next photo */}
        {pendingPhotos.length < MAX_PHOTOS && (
          <View style={styles.selectingTip}>
            <Ionicons name="bulb-outline" size={15} color={Colors.amber} />
            <Text style={styles.selectingTipText}>
              Kolejne zdjęcie: <Text style={{ fontWeight: '600' }}>{tip}</Text>
            </Text>
          </View>
        )}

        {/* Buttons */}
        <View style={styles.selectingActions}>
          {pendingPhotos.length < MAX_PHOTOS && (
            <Pressable style={styles.addPhotoBtn} onPress={handleAddMoreCamera}>
              <Ionicons name="camera-outline" size={18} color={Colors.wine} />
              <Text style={styles.addPhotoBtnText}>Zrób kolejne</Text>
            </Pressable>
          )}
          <Pressable
            style={styles.analyzeBtn}
            onPress={() => runAnalysis(pendingPhotos)}
          >
            <Ionicons name="scan-outline" size={18} color={Colors.textInverse} />
            <Text style={styles.analyzeBtnText}>
              Analizuj {pendingPhotos.length > 1 ? `${pendingPhotos.length} zdjęcia` : 'zdjęcie'}
            </Text>
          </Pressable>
        </View>

        <Text style={styles.selectingHint}>
          Więcej zdjęć = lepsza analiza. Możesz przesłać do {MAX_PHOTOS} naraz.
        </Text>
      </SafeAreaView>
    );
  }

  // ── analysing ──
  if (state === 'analyzing') {
    const blurUri = imageUri ?? pendingPhotos[0];
    return (
      <SafeAreaView style={styles.container}>
        {blurUri && (
          <Image
            source={{ uri: blurUri }}
            style={StyleSheet.absoluteFill}
            resizeMode="cover"
            blurRadius={12}
          />
        )}
        <View style={[StyleSheet.absoluteFill, styles.analyzingOverlay]}>
          <View style={styles.analyzingCard}>
            <ActivityIndicator size="large" color={Colors.wine} style={{ marginBottom: 16 }} />
            <Text style={styles.analyzingTitle}>{analyzeProgress}</Text>
            <Text style={styles.analyzingText}>
              {scanPhotoCount > 1
                ? `Analizuję ${scanPhotoCount} zdjęcia razem — więcej informacji`
                : 'Sprawdzam warunki pogodowe, podatność odmian i lokalny kontekst'}
            </Text>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  // ── error ──
  if (state === 'error') {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: Colors.background }]}>
        <View style={styles.errorView}>
          <Ionicons name="alert-circle-outline" size={52} color={Colors.danger} />
          <Text style={styles.errorTitle}>Analiza nie powiodła się</Text>
          <Text style={styles.errorText}>{errorMsg}</Text>
          <Pressable style={styles.retryButton} onPress={handleScanAgain}>
            <Text style={styles.retryButtonText}>Spróbuj ponownie</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  // ── result ──
  if (state === 'result' && result && imageUri) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: Colors.background }]}>
        <View style={styles.resultHeader}>
          <Pressable style={styles.backBtn} onPress={handleScanAgain}>
            <Ionicons name="arrow-back" size={20} color={Colors.textPrimary} />
          </Pressable>
          <Text style={styles.resultHeaderTitle}>Wynik skanu</Text>
          <View style={{ width: 36 }} />
        </View>
        <ResultSheet
          result={result}
          imageUri={imageUri}
          onScanAgain={handleScanAgain}
          onSaveToLog={handleSaveToLog}
          onAddPhoto={handleAddFollowUpPhoto}
          resultSaved={resultSaved}
        />
      </SafeAreaView>
    );
  }

  // ── camera ──
  return (
    <View style={styles.cameraContainer}>
      <CameraView ref={cameraRef} style={StyleSheet.absoluteFill} facing={facing} />

      <SafeAreaView style={styles.cameraTopBar}>
        <Text style={styles.cameraTitle}>Skanuj winorośl</Text>
        <Pressable
          style={styles.flipBtn}
          onPress={() => setFacing(facing === 'back' ? 'front' : 'back')}
        >
          <Ionicons name="camera-reverse-outline" size={24} color={Colors.textInverse} />
        </Pressable>
      </SafeAreaView>

      <View style={styles.cameraHint}>
        <Text style={styles.cameraHintText}>
          Uchwyć liść, pęd lub gronko — zachowaj ostrość
        </Text>
      </View>

      <View style={styles.cameraControls}>
        <Pressable style={styles.libraryButton} onPress={handlePickFromLibrary}>
          <Ionicons name="images-outline" size={26} color={Colors.textInverse} />
          <Text style={styles.libraryButtonText}>Galeria</Text>
        </Pressable>
        <Pressable style={styles.captureButton} onPress={handleCapture}>
          <View style={styles.captureInner} />
        </Pressable>
        <View style={{ width: 70 }} />
      </View>
    </View>
  );
}

// ── styles ────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container:  { flex: 1, backgroundColor: Colors.background },
  centered:   { flex: 1, alignItems: 'center', justifyContent: 'center' },

  permissionView: {
    flex: 1, alignItems: 'center', justifyContent: 'center',
    paddingHorizontal: 40, gap: 16,
  },
  permissionTitle: { fontSize: 20, fontWeight: '700', color: Colors.textPrimary, textAlign: 'center' },
  permissionText:  { fontSize: 14, color: Colors.textSecondary, textAlign: 'center', lineHeight: 21 },
  permissionButton: {
    backgroundColor: Colors.wine, borderRadius: 12,
    paddingHorizontal: 32, paddingVertical: 14, marginTop: 8,
  },
  permissionButtonText: { color: Colors.textInverse, fontSize: 15, fontWeight: '600' },
  libraryLink:     { paddingVertical: 8 },
  libraryLinkText: { color: Colors.wine, fontSize: 14 },

  cameraContainer: { flex: 1, backgroundColor: '#000' },
  cameraTopBar: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', paddingHorizontal: 20, paddingTop: 8,
  },
  cameraTitle: { fontSize: 17, fontWeight: '600', color: Colors.textInverse },
  flipBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  cameraHint: {
    position: 'absolute', bottom: 180, left: 0, right: 0, alignItems: 'center',
  },
  cameraHintText: {
    color: 'rgba(255,255,255,0.75)', fontSize: 13,
    backgroundColor: 'rgba(0,0,0,0.35)',
    paddingHorizontal: 16, paddingVertical: 6, borderRadius: 20, overflow: 'hidden',
  },
  cameraControls: {
    position: 'absolute', bottom: 60, left: 0, right: 0,
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', paddingHorizontal: 40,
  },
  libraryButton: { alignItems: 'center', gap: 4, width: 70 },
  libraryButtonText: { color: Colors.textInverse, fontSize: 11 },
  captureButton: {
    width: 76, height: 76, borderRadius: 38,
    backgroundColor: 'rgba(255,255,255,0.3)',
    borderWidth: 3, borderColor: '#fff',
    alignItems: 'center', justifyContent: 'center',
  },
  captureInner: { width: 56, height: 56, borderRadius: 28, backgroundColor: '#fff' },

  analyzingOverlay: {
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  analyzingCard: {
    backgroundColor: Colors.surface, borderRadius: 20,
    padding: 32, alignItems: 'center', marginHorizontal: 40,
  },
  analyzingTitle: { fontSize: 18, fontWeight: '700', color: Colors.textPrimary, marginBottom: 8 },
  analyzingText: { fontSize: 14, color: Colors.textSecondary, textAlign: 'center', lineHeight: 20 },

  errorView: {
    flex: 1, alignItems: 'center', justifyContent: 'center',
    paddingHorizontal: 40, gap: 14,
  },
  errorTitle: { fontSize: 20, fontWeight: '700', color: Colors.textPrimary },
  errorText:  { fontSize: 14, color: Colors.textSecondary, textAlign: 'center', lineHeight: 21 },
  retryButton: {
    backgroundColor: Colors.wine, borderRadius: 12,
    paddingHorizontal: 28, paddingVertical: 13, marginTop: 8,
  },
  retryButtonText: { color: Colors.textInverse, fontSize: 15, fontWeight: '600' },

  resultHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  backBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  resultHeaderTitle: { fontSize: 16, fontWeight: '600', color: Colors.textPrimary },
  resultScroll: { flex: 1 },
  resultImage:  { width: '100%', height: 240 },
  resultContent: { padding: 20 },

  healthCard: {
    borderRadius: 14, padding: 16, marginBottom: 16,
  },
  healthCardTop: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 12,
  },
  healthLabel: { fontSize: 17, fontWeight: '700', marginBottom: 4 },
  healthNote:  { fontSize: 13, lineHeight: 18, opacity: 0.9 },

  plantPartBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    backgroundColor: Colors.surfaceWarm, borderRadius: 8,
    paddingHorizontal: 10, paddingVertical: 5,
    alignSelf: 'flex-start', marginBottom: 10,
  },
  plantPartText: { fontSize: 11, color: Colors.textTertiary, fontWeight: '500' },

  unclearBox: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 10,
    backgroundColor: Colors.amberLight, borderRadius: 12, padding: 14, marginBottom: 14,
    borderWidth: 1, borderColor: Colors.amberBorder,
  },
  unclearText: { flex: 1, fontSize: 13, color: Colors.amber, lineHeight: 19 },

  followUpBox: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: Colors.wineFaded, borderRadius: 14, padding: 14, marginBottom: 16,
    borderWidth: 1.5, borderColor: Colors.wineBorder,
    gap: 12,
  },
  followUpLeft:  { flex: 1, flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  followUpTitle: { fontSize: 13, fontWeight: '700', color: Colors.wine, marginBottom: 3 },
  followUpText:  { fontSize: 13, color: Colors.wine, lineHeight: 18, opacity: 0.85 },

  diagnosisHeader: { borderRadius: 14, padding: 16, marginBottom: 20 },
  diagnosisTitle:  { fontSize: 16, fontWeight: '700', lineHeight: 22, marginBottom: 10 },
  severityBadge:   { flexDirection: 'row', alignItems: 'center', gap: 6 },
  severityDot:     { width: 7, height: 7, borderRadius: 3.5 },
  severityLabel:   { fontSize: 12, fontWeight: '600', letterSpacing: 0.3 },

  section: { marginBottom: 20 },
  fieldLabel: {
    fontSize: 11, fontWeight: '600', color: Colors.textTertiary,
    letterSpacing: 0.6, textTransform: 'uppercase', marginBottom: 10,
  },
  confidenceRow: {
    flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8,
  },
  confidenceValue: { fontSize: 13, fontWeight: '700' },
  confidenceTrack: {
    height: 6, backgroundColor: Colors.borderLight, borderRadius: 3, overflow: 'hidden',
  },
  confidenceFill: { height: 6, borderRadius: 3 },

  listRow:   { flexDirection: 'row', gap: 8, marginBottom: 8 },
  listBullet: { fontSize: 14, color: Colors.textTertiary, width: 16, lineHeight: 21 },
  listText:   { flex: 1, fontSize: 14, color: Colors.textPrimary, lineHeight: 21 },

  disclaimerBox: {
    flexDirection: 'row', gap: 8, backgroundColor: Colors.surfaceWarm,
    borderRadius: 10, padding: 14, marginBottom: 24,
  },
  disclaimerText: { flex: 1, fontSize: 12, color: Colors.textSecondary, lineHeight: 18 },

  resultActions: { flexDirection: 'row', gap: 12 },
  saveButton: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    borderRadius: 12, borderWidth: 1.5, borderColor: Colors.wineBorder, paddingVertical: 14,
  },
  saveButtonText:   { fontSize: 14, fontWeight: '600', color: Colors.wine },
  saveButtonDone:   { borderColor: Colors.sage },
  scanAgainButton: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    borderRadius: 12, backgroundColor: Colors.wine, paddingVertical: 14,
  },
  scanAgainText: { fontSize: 14, fontWeight: '600', color: Colors.textInverse },

  // Split confidence pills
  confidencePills: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  confPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  confPillLabel: { fontSize: 12, fontWeight: '600' },
  confNote: { fontSize: 12, color: Colors.textSecondary, marginTop: 6, lineHeight: 17, fontStyle: 'italic' },

  // Context disclaimer
  contextDisclaimerBox: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 6,
    backgroundColor: Colors.surfaceWarm, borderRadius: 8,
    padding: 10, marginTop: 12,
  },
  contextDisclaimerText: { flex: 1, fontSize: 11, color: Colors.textTertiary, lineHeight: 16 },

  // Follow-up chat
  followUpChat: {
    marginTop: 16, borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border, paddingTop: 16,
  },
  followUpChatTitle: { fontSize: 13, fontWeight: '600', color: Colors.textSecondary, marginBottom: 8 },
  followUpChatRow: { flexDirection: 'row', gap: 8 },
  followUpInput: {
    flex: 1, backgroundColor: Colors.surfaceWarm, borderRadius: 10,
    paddingHorizontal: 12, paddingVertical: 10,
    fontSize: 14, color: Colors.textPrimary,
    borderWidth: StyleSheet.hairlineWidth, borderColor: Colors.border,
  },
  followUpSend: {
    width: 42, height: 42, borderRadius: 10,
    backgroundColor: Colors.wine, alignItems: 'center', justifyContent: 'center',
  },
  followUpAnswer: {
    marginTop: 10, backgroundColor: Colors.surfaceWarm,
    borderRadius: 10, padding: 12,
    borderLeftWidth: 3, borderLeftColor: Colors.wine,
  },
  followUpAnswerText: { fontSize: 13, color: Colors.textPrimary, lineHeight: 19 },

  // Multi-photo selecting screen
  selectingHeader:  { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 16, paddingBottom: 12 },
  selectingTitle:   { fontSize: 17, fontWeight: '700', color: Colors.textPrimary },
  thumbRow:         { flexGrow: 0, paddingVertical: 12 },
  thumbRowContent:  { paddingHorizontal: 20, gap: 10, flexDirection: 'row' },
  thumbWrap:        { width: 110, height: 110, borderRadius: 12, overflow: 'hidden', position: 'relative' },
  thumb:            { width: '100%', height: '100%' },
  thumbRemove:      { position: 'absolute', top: 4, right: 4 },
  thumbBadge:       { position: 'absolute', bottom: 4, left: 4, backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
  thumbBadgeText:   { fontSize: 10, color: '#fff', fontWeight: '600' },
  thumbAdd:         { width: 110, height: 110, borderRadius: 12, borderWidth: 2, borderColor: Colors.border, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.surfaceWarm },
  selectingTip:     { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginHorizontal: 20, marginTop: 8, backgroundColor: Colors.amberLight, borderRadius: 10, padding: 12 },
  selectingTipText: { flex: 1, fontSize: 13, color: Colors.amber, lineHeight: 18 },
  selectingActions: { flexDirection: 'row', gap: 10, marginHorizontal: 20, marginTop: 20 },
  addPhotoBtn:      { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 14, borderRadius: 12, borderWidth: 1.5, borderColor: Colors.wine },
  addPhotoBtnText:  { fontSize: 14, fontWeight: '600', color: Colors.wine },
  analyzeBtn:       { flex: 2, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 14, borderRadius: 12, backgroundColor: Colors.wine },
  analyzeBtnText:   { fontSize: 14, fontWeight: '700', color: Colors.textInverse },
  selectingHint:    { fontSize: 12, color: Colors.textTertiary, textAlign: 'center', marginTop: 16, marginHorizontal: 20 },
});
