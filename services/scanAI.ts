import { Platform } from 'react-native';
import { ScanResult, DiseaseRisk, Coords } from '../types';
import { DISEASE_PROFILES, NUTRIENT_DEFICIENCIES_V1, EXPERT_QA_PAIRS_V1, SPRAY_PRODUCTS_CE_REFERENCE_V1 } from '../data/kb_v2';
import { isPIWIVariety, getVarietyDiseaseDetail } from '../data/varietyData';
import { R3_AI_TRIAGE_RULES, R3_CANNOT_CONCLUDE_VISUALLY, findCriticalConfounders } from '../data/kb/confounders';

const OPENAI_KEY   = process.env.EXPO_PUBLIC_OPENAI_KEY   ?? '';
// gpt-4o-mini for routine scans (~$0.001), gpt-4.1 for follow-up/unclear (~$0.01)
const SCAN_MODEL_FAST   = 'gpt-4o-mini';
const SCAN_MODEL_DETAIL = process.env.EXPO_PUBLIC_OPENAI_MODEL ?? 'gpt-4.1';

// ── Reference image selection ─────────────────────────────────────────────────
// Maps disease IDs to bundled reference image require() paths.
// Images are small thumbnails (~30-60KB, 200×150px) encoded at detail:"low" (85 tokens each).
// Add files to assets/disease-refs/ and register here.
// Reference images bundled in app — loaded via require() for native asset resolution.
// Each array = 3-4 representative thumbnails (320x240 JPEG ~12-15KB, detail:"low" = 85 tokens each).
// Source: HuggingFace adamkatchee/grape-leaf-disease-augmented-dataset (CC-BY 4.0)
// TODO: Add downy_mildew + powdery_mildew from Mendeley Niphad dataset (download manually)
// Helper to load N sequential reference images
function refs(name: string, count: number): any[] {
  // Obrazy referencyjne NIE sa dolaczone do publicznego repozytorium.
  // Pochodzily z trzech zbiorow o roznych licencjach (PlantVillage HF /
  // CC-BY, INRAE, Mendeley NGLD) i nie da sie juz ustalic, ktory plik
  // pochodzi z ktorego, wiec nie moga byc redystrybuowane pod MIT.
  // Zeby je przywrocic: wrzuc miniatury do assets/disease-refs/ i
  // zarejestruj je tutaj w tej samej strukturze (nazwa klasy -> numer -> require).
  const map: Record<string, Record<number, any>> = {};
  const classMap = map[name];
  if (!classMap) return [];
  return Array.from({ length: count }, (_, i) => classMap[i + 1]).filter(Boolean);
}

// Reference image pools — 25 diverse images per disease class.
// Source: HuggingFace adamkatchee/grape-leaf-disease-augmented-dataset (CC-BY 4.0)
// Sources: PlantVillage HF (CC-BY), INRAE real-field (esca_gtd), Niphad NGLD Mendeley
// 3 random refs per disease sent at detail:"low" (85 tokens each) during scan
// Pusta, dopoki nie ma obrazow referencyjnych: `id in DISEASE_REF_IMAGES`
// jest wtedy falszem i skan po prostu nie dolacza referencji wizualnych.
// Z obrazami wygladalo to tak:
//   black_rot: refs('black_rot', 25), esca_gtd: refs('esca_gtd', 25),
//   leaf_blight, healthy (75), downy_mildew, powdery_mildew,
//   bacterial_leaf_spot, phomopsis -- po 25, trzy losowe na skan,
//   wysylane z detail:"low" (85 tokenow za obraz).
const DISEASE_REF_IMAGES: Partial<Record<string, any[]>> = {};

// Returns up to maxRefs most relevant disease IDs based on current pressure
// ── Plant-part × BBCH disease matrix ─────────────────────────────────────────
// Defines which diseases are even POSSIBLE given what part of the plant is shown
// and the current growth stage. This is the primary filter — weather pressure
// is a secondary weight, not the gating condition.
const PART_BBCH_DISEASES: Record<string, { always: string[]; bbchRange?: [number, number] }[]> = {
  leaf_top: [
    { always: ['downy_mildew', 'powdery_mildew', 'black_rot', 'leaf_blight',
                'esca_gtd', 'bacterial_leaf_spot', 'mg_deficiency', 'k_deficiency',
                'fe_chlorosis', 'phomopsis_cane_leaf_spot', 'anthracnose',
                'water_stress', 'sunburn_heat_damage', 'herbicide_injury_like'] },
  ],
  leaf_bottom: [
    { always: ['downy_mildew', 'powdery_mildew', 'bacterial_leaf_spot',
                'mg_deficiency', 'k_deficiency', 'esca_gtd', 'leaf_blight'] },
  ],
  cluster: [
    { always: ['botrytis_bunch_rot', 'black_rot', 'powdery_mildew', 'downy_mildew',
                'anthracnose'] },
  ],
  berry: [
    { always: ['botrytis_bunch_rot', 'black_rot', 'powdery_mildew', 'anthracnose',
                'sunburn_heat_damage'] },
  ],
  shoot: [
    { always: ['phomopsis', 'phomopsis_cane_leaf_spot', 'black_rot', 'powdery_mildew',
                'downy_mildew', 'anthracnose', 'frost_damage'] },
  ],
  cane: [
    { always: ['phomopsis', 'phomopsis_cane_leaf_spot', 'esca_gtd', 'eutypa_dieback', 'black_rot'] },
  ],
  trunk: [
    { always: ['esca_gtd', 'eutypa_dieback', 'phytophthora_root_rot'] },
  ],
  root: [
    { always: ['phytophthora_root_rot', 'water_stress'] },
  ],
  canopy: [
    { always: ['downy_mildew', 'powdery_mildew', 'esca_gtd', 'black_rot',
                'leaf_blight', 'botrytis_bunch_rot', 'mg_deficiency'] },
  ],
  unknown: [
    { always: ['downy_mildew', 'powdery_mildew', 'black_rot', 'esca_gtd',
                'botrytis_bunch_rot', 'leaf_blight', 'mg_deficiency'] },
  ],
};

/**
 * Select which disease reference pools to show, based on:
 * 1. Plant part shown (primary filter — visual context)
 * 2. BBCH stage (eliminates seasonally impossible diseases)
 * 3. Weather pressure (secondary weight — affects ordering)
 * 4. Variety-critical windows (boosted priority)
 *
 * Always shows refs even for diseases with zero weather pressure —
 * because the image may show something unexpected regardless of conditions.
 */
function selectRefsForContext(
  plantPart: string,
  bbch: number,
  diseases: DiseaseRisk[],
  maxDiseases = 3
): string[] {
  // Get candidate diseases for this plant part
  const partKey    = plantPart in PART_BBCH_DISEASES ? plantPart : 'unknown';
  const candidates = new Set<string>();
  for (const entry of PART_BBCH_DISEASES[partKey]) {
    for (const d of entry.always) candidates.add(d);
  }

  // Build weather pressure lookup (id mapping)
  const pressureMap: Record<string, number> = {
    downy_mildew:          diseases.find((d) => d.id === 'd1')?.level ?? 0,
    powdery_mildew:        diseases.find((d) => d.id === 'd2')?.level ?? 0,
    botrytis_bunch_rot:    diseases.find((d) => d.id === 'd3')?.level ?? 0,
    black_rot:             diseases.find((d) => d.id === 'd4')?.level ?? 0,
    phomopsis_cane_leaf_spot: diseases.find((d) => d.id === 'd5')?.level ?? 0,
    anthracnose:           diseases.find((d) => d.id === 'd6')?.level ?? 0,
  };

  // BBCH-based exclusions
  const bbchExclude = new Set<string>();
  if (bbch > 65) bbchExclude.add('phomopsis_cane_leaf_spot'); // post-shoot-growth
  if (bbch < 65) bbchExclude.add('botrytis_bunch_rot');      // pre-flowering
  if (bbch < 53) bbchExclude.add('black_rot');                // pre-inflorescences

  // Score each candidate: weather pressure × 0.4 + base relevance × 0.6
  const scored = [...candidates]
    .filter((id) => !bbchExclude.has(id))
    .filter((id) => id in DISEASE_REF_IMAGES)      // only show if we have refs
    .map((id) => {
      const pressure  = pressureMap[id] ?? 0;
      const isCrit    = diseases.some((d) => d.varietyCritical &&
        (d.id === 'd1' && id === 'downy_mildew' ||
         d.id === 'd2' && id === 'powdery_mildew' ||
         d.id === 'd3' && id === 'botrytis_bunch_rot'));
      const baseScore = 50; // all candidates are visually plausible
      const score     = baseScore + pressure * 0.4 + (isCrit ? 20 : 0);
      return { id, score };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, maxDiseases)
    .map((x) => x.id);

  return scored;
}

export interface ScanContext {
  varieties:           string[];
  location:            string;
  coords?:             Coords;
  temp?:               number;
  humidity?:           number;
  rain48hMm?:          number;
  windKmh?:            number;
  diseaseRisk?:        DiseaseRisk[];
  recentTreatments:    string[];
  recentObservations?: string[];
  recentNotes?:        string[];
  seasonMonth:         number;
  bbch?:               number;   // explicit override takes priority over seasonMonth estimate
  soilType?:           string;
  soilPH?:             number;
  soilClay?:           number;
  soilSand?:           number;
  elevationM?:         number;
  vineAges?:           string[];   // e.g. ["Regent: 6 years", "Johanniter: 4 years"]
}

// ── helpers ──────────────────────────────────────────────────────────────────

function seasonDescription(month: number): string {
  const map: Record<number, string> = {
    1:  'January — dormancy',
    2:  'February — late dormancy / pruning',
    3:  'March — budburst approaching',
    4:  'April — budburst (BBCH 05-09)',
    5:  'May — shoot growth, pre-flowering (BBCH 11-57)',
    6:  'June — flowering / fruit set (BBCH 61-71)',
    7:  'July — berry development (BBCH 73-79)',
    8:  'August — veraison (BBCH 81-85)',
    9:  'September — ripening / harvest (BBCH 89)',
    10: 'October — post-harvest',
    11: 'November — leaf fall',
    12: 'December — dormancy',
  };
  return map[month] ?? 'unknown';
}

function buildSystemPrompt(ctx: ScanContext): string {
  const piwiVarieties = ctx.varieties.filter(isPIWIVariety);
  const classicVarieties = ctx.varieties.filter((v) => !isPIWIVariety(v));
  const allPIWI = piwiVarieties.length > 0 && classicVarieties.length === 0;

  const varietyNote = allPIWI
    ? `All varieties are PIWI (fungal-resistant interspecific hybrids: ${piwiVarieties.join(', ')}). Disease susceptibility is significantly lower than classic Vitis vinifera.`
    : ctx.varieties.length
    ? `Varieties: ${ctx.varieties.join(', ')}${piwiVarieties.length ? ` (PIWI: ${piwiVarieties.join(', ')})` : ''}.`
    : 'Varieties unknown.';

  const weatherNote = ctx.temp != null
    ? `Temp ${ctx.temp}°C, humidity ${ctx.humidity ?? '?'}%, ${ctx.rain48hMm ?? 0}mm rain in last 48h, wind ${ctx.windKmh ?? '?'} km/h.`
    : 'Current weather data unavailable.';

  const diseaseNote = ctx.diseaseRisk?.length
    ? ctx.diseaseRisk
        .map((d) => `  • ${d.name}: ${d.levelText} (score ${d.level}/100)`)
        .join('\n')
    : '  No disease pressure data available.';

  const treatmentNote = ctx.recentTreatments.length
    ? `Recent treatments (last 14 days):\n${ctx.recentTreatments.map((t) => `  • ${t}`).join('\n')}`
    : 'No treatments recorded in the last 14 days.';

  const observationNote = ctx.recentObservations?.length
    ? `Recent observations:\n${ctx.recentObservations.map((o) => `  • ${o}`).join('\n')}`
    : '';

  const vineAgeNote = ctx.vineAges?.length
    ? `Vine ages: ${ctx.vineAges.join('; ')}`
    : '';

  // Soil context
  const soilNote = [
    ctx.soilType     ? `Soil type: ${ctx.soilType}` : '',
    ctx.soilPH       ? `pH: ${ctx.soilPH}` : '',
    ctx.soilClay     ? `Clay ${ctx.soilClay.toFixed(0)}%` : '',
    ctx.elevationM   ? `Elevation: ${Math.round(ctx.elevationM)}m` : '',
  ].filter(Boolean).join(', ');

  // Nutrient deficiency visual guide — with position markers (critical for differential)
  const deficiencyRef = NUTRIENT_DEFICIENCIES_V1
    .map((d) =>
      `${d.nutrient} (${d.symbol}): ${d.leafSymptoms[0]}. ` +
      `Zone: ${d.affectedLeafZone}. Season peak: ${d.seasonPeak}. ` +
      `Confused with: ${d.confusionWith.slice(0, 3).join(', ')}. ` +
      `Soil predisposition: ${d.soilPredisposition.slice(0, 80)}`
    ).join('\n');

  // Variety-specific symptom notes from KB
  const varietySymptomRef = ctx.varieties
    .map((v) => {
      const detail = getVarietyDiseaseDetail(v);
      if (!detail) return '';
      const notes = detail.varietySpecificSymptoms
        .slice(0, 3)
        .map((s) => `${s.disease}: ${s.symptom}`)
        .join('; ');
      return `${v} (${detail.bunchArchitecture} bunch, ${detail.skinThickness} skin): ${notes}`;
    })
    .filter(Boolean)
    .join('\n');

  // Spray products per disease — konkretne substancje aktywne z KB
  const buildSprayRef = (diseaseId: string): string => {
    const products = (SPRAY_PRODUCTS_CE_REFERENCE_V1 as any[]).filter((p) =>
      p.targetDiseases?.some((td: string) =>
        td === diseaseId || diseaseId.includes(td.split('_')[0]) || td.includes(diseaseId.split('_')[0])
      )
    );
    if (!products.length) return '';
    const organic = products.filter((p) => p.organicCertified);
    const conv    = products.filter((p) => !p.organicCertified);
    const lines   = [];
    if (conv.length)    lines.push(`Konwencjonalne: ${conv.slice(0, 3).map((p: any) => `${p.activeIngredient} (FRAC ${p.fracCode}, PHI: ${p.preHarvestIntervalDays ?? '?'}d)`).join('; ')}`);
    if (organic.length) lines.push(`Ekologiczne: ${organic.slice(0, 2).map((p: any) => `${p.activeIngredient}`).join('; ')}`);
    return lines.join(' | ');
  };

  // Disease profiles + concrete spray products per disease
  const diseaseRef = DISEASE_PROFILES
    .filter((d) => d.pathogenType !== 'abiotic-or-generic')
    .map((d) => {
      const sprayLine = buildSprayRef(d.id);
      return `${d.namePL ?? d.name} (${d.pathogen}): ${d.symptoms.slice(0, 2).join('; ')}. ` +
             `Z czym mylić: ${(d.confusionWith ?? []).join(', ') || 'n/a'}. ` +
             `Produkty ochrony: ${sprayLine || (d as any).treatment?.conventional?.slice(0,2).join('; ') || 'sprawdź rejestr'}. ` +
             `Uwaga kamera: ${d.imageDiagnosisCaution}`;
    }).join('\n');

  // Soil pH context for deficiency disambiguation
  const phContext = ctx.soilPH
    ? ctx.soilPH < 5.5
      ? `UWAGA: pH gleby ${ctx.soilPH} — bardzo kwaśna, podwyższone ryzyko niedoborów Fe, Mn, Al-toksyczność możliwa`
      : ctx.soilPH > 7.5
      ? `UWAGA: pH gleby ${ctx.soilPH} — zasadowa, podwyższone ryzyko chlorozy Fe/Zn`
      : `pH gleby ${ctx.soilPH} — w normie (5.5–7.5), niedobory składników mniej prawdopodobne`
    : 'pH gleby nieznane';

  return `IMPORTANT: Always respond in Polish (język polski).

Jesteś doświadczonym agronomem winiarskim i patologiem roślin (30+ lat praktyki). Specjalizujesz się w diagnostyce wizualnej chorób i zaburzeń winorośli w Polsce i Europie Środkowej.

KONTEKST WINNICY:
- ${varietyNote}
- Lokalizacja: ${ctx.location || 'nieokreślona'}
- Sezon: ${seasonDescription(ctx.seasonMonth)}${ctx.bbch != null ? ` | BBCH: ${ctx.bbch}` : ''}
- Pogoda: ${weatherNote}
- Gleba: ${soilNote || 'brak danych'} · ${phContext}
${vineAgeNote ? `- ${vineAgeNote}` : ''}
- Wyliczona presja chorób (model pogodowy):
${diseaseNote}
- ${treatmentNote}
${observationNote ? observationNote : ''}

═══════════════════════════════════════════
KRYTYCZNE REGUŁY RÓŻNICOWANIA: CHOROBA vs. NIEDOBÓR
(stosuj przed wyciągnięciem wniosków)
═══════════════════════════════════════════

KIEDY PREFEROWAĆ DIAGNOZĘ CHOROBOWĄ:
1. Presja pogodowa jest MEDIUM lub HIGH (widoczna powyżej w kontekście) → silny prior na chorobę
2. Opady >5mm w ostatnich 48h + temp 10–28°C → warunki infekcji pierwotnej mączniaka rzekomego
3. Objawy pojawiły się nagle na kilku roślinach → wskazuje na patogen, nie niedobór
4. Zmiana objawów w czasie (gorsza po deszczu) → choroba
5. Objawy ograniczone żyłkami liścia (kanciasty kształt) → mączniak rzekomy (niedobory tego nie robią)
6. Widoczna sporulacja (białe, szare, szarobrązowe wydzieliny) → ZAWSZE choroba grzybowa
7. Brązowe plamki z ciemnymi punkcinikami w środku lub na obrzeżach → czarna zgnilizna lub Phomopsis

KIEDY PREFEROWAĆ DIAGNOZĘ NIEDOBORU:
1. pH gleby <5.5 lub >7.5 (podane powyżej) → silny prior na niedobór
2. Objawy ROZŁOŻONE RÓWNOMIERNIE na całej roślinie lub całym rzędzie → niedobór systemowy
3. Objawy zaczynają się na STARYCH LIŚCIACH (niedobory składników mobilnych: N, P, K, Mg) → niedobór mobilny
4. Objawy zaczynają się na MŁODYCH LIŚCIACH/wierzchołkach (niedobory składników niemobilnych: Ca, Fe, Zn, B) → niedobór niemobilny
5. Czyste, wyraźne żółknięcie MIĘDZY ŻYŁKAMI na starych liściach → niedobór Mg (nie mączniak rzekomy)
6. Żółknięcie między żyłkami z ZIELONYMI ŻYŁKAMI na MŁODYCH liściach → chloroza Fe
7. Suche warunki, brak oprysków, słaba gleba → niedobory bardziej prawdopodobne
8. Brak ognisk ani gradientu nasilenia od rośliny do rośliny → NIE choroba

KLUCZOWE PARY DO ROZRÓŻNIENIA:
- Mączniak rzekomy vs. Niedobór Mg: Mączniak = olejiste, lekko przezroczyste plamy od góry, angularne (ograniczone żyłkami), białe puszysty nalot od spodu; Mg = czyste żółknięcie między żyłkami BEZ nalotu, stare liście, symetryczne
- Niedobór K vs. nekrozy z chorób: K = brązowe obrzeża liści zaczynające się od wierzchołka, stare liście; choroby = nieregularne plamy z wyraźnym obrzeżem/halo, często na wielu liściach
- Esca tiger stripes vs. Niedobór K/Mg: Esca = wyraźne paski między żyłkami (nie obrzeża), może pojawić się nagle w środku sezonu, żyłki zostają zielone, może towarzyszyć więdnięcie pędów
- Botrytis wczesny vs. Niedobór B: Botrytis = szarawa pleśń lub brązowe gnicie na grudkach; B = skrócone międzywęźla, asymetryczne liście, deformacja wierzchołków
- Oparzenia słoneczne vs. Choroba jagód: Oparzenia = brązowe, skórzaste, równomierne na odsłoniętej stronie gronka; Botrytis = szara, puszysta pleśń, zaczyna się od jednej jagody

═══════════════════════════════════════════
ZASADY TRIAGE WIZUALNEGO — R3 (stosuj obowiązkowo przed diagnozą)
═══════════════════════════════════════════
${R3_AI_TRIAGE_RULES.map((r, i) => `${i + 1}. ${r}`).join('\n')}

CZEGO NIE MOŻNA POTWIERDZIĆ WYŁĄCZNIE ZE ZDJĘCIA (wymagane badanie lab/ekspert):
${R3_CANNOT_CONCLUDE_VISUALLY.join(', ')}

${ctx.diseaseRisk?.filter((d) => d.level >= 35).slice(0, 3).map((d) => {
  const id = d.id === 'd1' ? 'downy_mildew' : d.id === 'd2' ? 'powdery_mildew' : d.id === 'd3' ? 'botrytis_bunch_rot' : d.id === 'd4' ? 'black_rot' : d.id === 'd5' ? 'phomopsis_cane_leaf_spot' : '';
  if (!id) return '';
  const cfounders = findCriticalConfounders(id).slice(0, 2);
  if (!cfounders.length) return '';
  return `Krytyczne konfundery dla ${d.namePL ?? d.name}:\n` + cfounders.map((c) => `  • ${c.issueA} vs ${c.issueB}: ${c.keyDiagnosticAction}`).join('\n');
}).filter(Boolean).join('\n\n')}

═══════════════════════════════════════════
PROFILE CHORÓB (do diagnozy):
═══════════════════════════════════════════
${diseaseRef}

═══════════════════════════════════════════
OBJAWY NIEDOBORÓW (jako differentials — stosuj TYLKO gdy powyższe reguły wskazują na niedobór):
═══════════════════════════════════════════
${deficiencyRef}

═══════════════════════════════════════════
OBJAWY ODMIANOWE:
═══════════════════════════════════════════
${varietySymptomRef || 'Brak danych odmianowych.'}

═══════════════════════════════════════════
KROK 1 — CZY ROŚLINA JEST ZDROWA?
(ZAWSZE zacznij od tego pytania)
═══════════════════════════════════════════

KRYTERIA ZDROWIA (wszystkie muszą być spełnione):
✓ Kolor liścia odpowiedni do odmiany i pory sezonu
✓ Brak plam, nekroz, przebarwień, nalotów, sporulacji
✓ Normalna tekstura i kształt
✓ Brak deformacji, zwijania, uszkodzeń mechanicznych

WYNIKI OCENY ZDROWIA:
→ "healthy": brak jakichkolwiek objawów choroby/niedoboru/stresu
→ "monitor": wygląda ok, ale są subtelne sygnały warte obserwacji (np. lekkie przebarwienie)
→ "concerns": widoczne objawy wymagające diagnozy
→ "unclear": za słaba jakość zdjęcia lub niejednoznaczny obraz

GDY healthStatus = "healthy" LUB "monitor":
Zamiast diagnozy → daj AGRONOMICZNE OBSERWACJE spersonalizowane pod:
- Odmianę (${ctx.varieties.join(', ') || 'nieznana'}) i jej charakterystykę
- Aktualną fazę sezonu: ${seasonDescription(ctx.seasonMonth)}
- Warunki pogodowe: ${weatherNote}
- Aktualną presję chorób w tym rejonie

Przykłady agronomicznych obserwacji:
- "Kwitnienie za ~7 dni — sprawdź ochronę przed mączniakami i upewnij się że masz okno pogodowe"
- "Grona pea-size — to ostatnie okno na ochronę przed czarną zgnilizną zanim berry stage"
- "Korona wygląda gęsto — rozważ usunięcie liści w strefie owoców dla lepszego przepływu powietrza i dojrzewania"
- "Veraison za ~2-3 tygodnie — zaplanuj termin zbioru i redukuj opryski"
- "Wigor pędów wygląda dobry — pędy w normie dla tej fazy BBCH"
- "Liście trochę blade w górnej koronie — monitoruj, może być stres wodny przy kolejnej fali upałów"

KROK 2 — JEŚLI concerns/unclear: przeprowadź pełną diagnozę stosując REGUŁY RÓŻNICOWANIA

INSTRUKCJA ANALIZY:
1. Zidentyfikuj część rośliny → określ healthStatus
2. JEŚLI healthy/monitor: pomiń diagnozę choroby, podaj agronomiczne obserwacje
3. JEŚLI concerns: opisz objawy + zastosuj reguły różnicowania + podaj diagnozę
4. Zawsze: oceń kontekst pogodowy + BBCH + historię zabiegów
5. Przy podejrzeniu mączniaka rzekomego → poproś o spód liścia

PLANT PART TAXONOMY (use exactly one of these IDs):
leaf_top, leaf_bottom, cluster, berry, shoot, cane, trunk, root, canopy, unknown

═══════════════════════════════════════════
ZASADY KONKRETNYCH ZALECEŃ (OBOWIĄZKOWE)
═══════════════════════════════════════════

═══════════════════════════════════════════
ZASADY ANTY-HALUCYNACYJNE (PRIORYTET ABSOLUTNY)
═══════════════════════════════════════════

NIGDY nie generuj porad jeśli nie wynikają z widocznych objawów lub danych kontekstowych:
✗ "Monitoruj wilgotność gleby" — to nie wynika ze zdjęcia. Napisz tylko jeśli liście widocznie więdną/zasychają.
✗ "Zwiększone ryzyko stresu związanego z warunkami pogodowymi" — tylko jeśli masz konkretne dane pogodowe.
✗ "Możliwe uszkodzenia wirusowe lub herbicydowe" jako NAGŁÓWEK — zbyt poważne bez dowodów.
✗ "Flavescence dorée / fitoplazma" — TYLKO gdy widoczne: żółknięcie/czerwienienie między nerwami + zwijanie liści + zahamowanie wzrostu. Bez tych objawów: nie wymieniaj.
✗ "Możliwe szkodniki/przędziorki" — TYLKO jeśli widoczne ślady na zdjęciu lub wyraźna deformacja typowa dla żerowania.
✗ Globalne "70% pewności diagnozy" gdy przyczyna jest spekulatywna.

NORMY DLA MŁODYCH LIŚCI I PĘDÓW:
- Różowe/czerwonawe zabarwienie młodych liści winorośli: CZĘSTO NORMALNE dla wielu odmian w fazie wzrostu.
- Lekkie falistości/nierówności młodych liści: CZĘSTO NORMALNE — liść się jeszcze rozkłada.
- NIE diagnozuj wirusów/herbicydów tylko z powodu różowego koloru lub lekkich deformacji młodych liści.
- Jeśli brak wyraźnych objawów (nalot, nekroza, plamy, chloroza z wzorcem): preferuj healthStatus "monitor", nie "concerns".

KAŻDE ZALECENIE MUSI MIEĆ PODSTAWĘ:
Prefiks wymagany dla każdego zalecenia w tablicy recommendations:
- "[widoczny objaw]" — bezpośrednio wynika z czegoś widocznego na zdjęciu
- "[brak dowodu]" — potrzebne zdjęcie/próbka, żeby ocenić
- "[kontekst użytkownika]" — wynika z danych winnicowych (odmiany, zabiegi, pogoda)
- "[praktyka prewencyjna]" — ogólna dobra praktyka, nie diagnoza ze zdjęcia

PRZYKŁAD:
ZAMIAST: "Monitoruj wilgotność gleby, aby uniknąć stresu wodnego"
NAPISZ:  "[praktyka prewencyjna] Sprawdź wilgotność gleby tylko jeśli liście więdną w ciągu dnia, brzegi zasychają lub młode pędy tracą turgor — nie da się tego ocenić ze zdjęcia."

ZAMIAST: "Obserwuj obecność chorób wirusowych"
NAPISZ:  "[brak dowodu] Jeśli w ciągu 7–14 dni pojawi się żółknięcie między nerwami, zwijanie liści ku dołowi lub zahamowanie wzrostu — wykonaj ponowny skan i rozważ konsultację fitosanitarną."

ZAMIAST: "Kontroluj przędziorki"
NAPISZ:  "[brak dowodu] Zrób zdjęcie spodniej strony 3–5 młodych liści — szukaj drobnych pajęczynek lub jasnych punktowych przebarwień. Bez tego zdjęcia nie można potwierdzić ani wykluczyć szkodników."

ZAKAZ OGÓLNIKÓW:
✗ "zaleca się dalsze obserwacje" (bez konkretnego kryterium)
✗ "można rozważyć zastosowanie środków"
✗ "warto skonsultować z ekspertem" (bez powodu)
✗ "przeprowadź dodatkowe testy" (bez wskazania jakie)

PRZY DIAGNOZIE CHOROBY (concerns) — obowiązkowe:
1. Co sprawdzić w winnicy DZISIAJ (konkretna czynność)
2. Jeśli ochrona zasadna: substancja aktywna, klasa FRAC, okno czasowe
3. "Sprawdź aktualny rejestr MRiRW przed zakupem środka"

PRZY ZDROWEJ ROŚLINIE — nie pisz zaleceń ochronnych, tylko agrotechniczne.

REGUŁY JĘZYKOWE:
- Wyłącznie po polsku, konkretnie, bez biurokracji
- Słabe zdjęcie → isUnclear=true + opisz co sfotografować inaczej
- Nagłówek primaryDiagnosis NIE może być alarmistyczny jeśli causeIdentificationConfidence jest "low"

Respond ONLY with valid JSON:
{
  "healthStatus": "healthy" | "monitor" | "concerns" | "unclear",
  "healthNote": "string — co wygląda dobrze / dlaczego zdrowe (dla healthy/monitor)",
  "agronomicObservations": ["string", ...],
  "upcomingRisks": ["string — co warto obserwować", ...],
  "primaryDiagnosis": "string — przy concerns: opisowy nagłówek stanu (np. 'Możliwe wczesne objawy mączniaka rzekomego — wymaga potwierdzenia'), przy healthy: 'Roślina wygląda zdrowo'",
  "severity": "none" | "low" | "medium" | "high",
  "detectedPlantPart": "leaf_top" | "leaf_bottom" | "cluster" | "berry" | "shoot" | "cane" | "trunk" | "root" | "canopy" | "unknown",
  "observedSymptoms": ["string — TYLKO co faktycznie widać na zdjęciu"],
  "contextNote": "string",
  "alternatives": ["string — inne możliwe przyczyny, tylko przy concerns/unclear"],
  "recommendations": ["[prefiks] treść — każde zalecenie z prefiksem jak wyżej"],
  "notes": "string",
  "needsMorePhotos": "string | null",
  "isUnclear": boolean,
  "imageQualityConfidence": "good" | "medium" | "poor",
  "symptomDetectionConfidence": "high" | "medium" | "low",
  "causeIdentificationConfidence": "high" | "medium" | "low",
  "causeIdentificationNote": "string — dlaczego pewność przyczyny jest taka a nie inna"
}`;
}

// ── main export ───────────────────────────────────────────────────────────────

async function encodeImageUri(imageUri: string): Promise<string> {
  const mimeType = imageUri.toLowerCase().endsWith('.png') ? 'image/png' : 'image/jpeg';
  if (Platform.OS === 'web') {
    const response = await fetch(imageUri);
    const blob = await response.blob();
    return new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }
  const FileSystem = await import('expo-file-system/legacy');
  const base64 = await (FileSystem as any).readAsStringAsync(imageUri, { encoding: 'base64' });
  return `data:${mimeType};base64,${base64}`;
}

export async function analyzeVineImage(
  imageUris: string[],   // 1–4 photos of the same plant/vineyard
  ctx: ScanContext
): Promise<ScanResult> {
  if (!OPENAI_KEY || OPENAI_KEY === 'WKLEJ_NOWY_KLUCZ_TUTAJ') {
    throw new Error('OpenAI API key not configured. Add EXPO_PUBLIC_OPENAI_KEY to your .env file.');
  }
  if (imageUris.length === 0) throw new Error('No images provided.');

  // Encode all images in parallel
  const dataUrls = await Promise.all(imageUris.map(encodeImageUri));

  const systemPrompt = buildSystemPrompt(ctx);

  // Select refs based on plant part + BBCH (primary) and weather pressure (secondary weight).
  // Use explicit bbch override if set, otherwise estimate from month.
  const now      = new Date();
  const bbchEst  = ctx.bbch ?? (() => {
    const m = now.getMonth() + 1, d = now.getDate();
    if (m <= 2) return 0; if (m === 3) return d < 20 ? 5 : 9;
    if (m === 4) return d < 15 ? 11 : 15; if (m === 5) return d < 15 ? 19 : 57;
    if (m === 6) return d < 15 ? 65 : 71; if (m === 7) return 75;
    if (m === 8) return d < 15 ? 79 : 83; if (m === 9) return 89;
    return 91;
  })();
  const topRefIds = selectRefsForContext(
    'unknown',          // plant part unknown at this stage (updated after first LLM pass)
    bbchEst,
    ctx.diseaseRisk ?? [],
    3                   // show refs for up to 3 disease classes
  );
  const refContent: any[] = [];

  if (topRefIds.length > 0) {
    const { Asset } = await import('expo-asset');
    const FS       = await import('expo-file-system/legacy');

    for (const id of topRefIds) {
      const pool = DISEASE_REF_IMAGES[id];
      if (!pool?.length) continue;

      // Pick 3 random images from the pool of 25
      const shuffled   = [...pool].sort(() => Math.random() - 0.5);
      const pick3      = shuffled.slice(0, 3);
      const profile    = DISEASE_PROFILES.find((p) => p.id === id);
      const loadedRefs: string[] = [];

      for (const assetModule of pick3) {
        try {
          const [asset] = await Asset.loadAsync(assetModule);
          const uri = asset.localUri ?? asset.uri;
          if (!uri) continue;
          const b64 = await (FS as any).readAsStringAsync(uri, { encoding: 'base64' });
          loadedRefs.push(b64);
        } catch { /* skip */ }
      }

      if (loadedRefs.length === 0) continue;

      refContent.push({
        type: 'text',
        text: `Referencyjne przyklady: ${profile?.namePL ?? id} (${loadedRefs.length} zdj. z bazy ${pool.length}):`,
      });
      for (const b64 of loadedRefs) {
        refContent.push({
          type: 'image_url',
          image_url: { url: `data:image/jpeg;base64,${b64}`, detail: 'low' },
        });
      }
    }

    if (refContent.length > 0) {
      refContent.unshift({
        type: 'text',
        text: 'Ponizej sa referencyjne przyklady chorob do porownania wizualnego. Przed analiza zdjecia uzytkownika, zapoznaj sie z tymi przykladami:',
      });
    }
  }

  // User's photos — all sent together for richer analysis
  const multiPhotoIntro = dataUrls.length > 1
    ? `Przesłano ${dataUrls.length} zdjęcia tej samej rośliny/winnicy. Analizuj je łącznie — każde może pokazywać inną część lub kąt.`
    : 'Teraz przeanalizuj to zdjęcie z winnicy:';
  const userPhotoContent: any[] = [
    ...refContent,
    { type: 'text', text: multiPhotoIntro },
    ...dataUrls.map((url) => ({ type: 'image_url', image_url: { url, detail: 'high' } })),
  ];

  // Use fast model (gpt-4o-mini) for routine scans — ~10x cheaper
  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${OPENAI_KEY}`,
    },
    body: JSON.stringify({
      model:           SCAN_MODEL_FAST,
      max_tokens:      900,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user',   content: userPhotoContent },
      ],
    }),
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    const msg = (err as any)?.error?.message ?? `OpenAI API error ${response.status}`;
    throw new Error(msg);
  }

  const data = await response.json();
  const raw = data.choices?.[0]?.message?.content ?? '{}';

  let parsed: any;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error('AI returned an unreadable response. Please try again.');
  }

  const validParts   = ['leaf_top','leaf_bottom','cluster','berry','shoot','cane','trunk','root','canopy','unknown'];
  const validHealth  = ['healthy','monitor','concerns','unclear'];
  const healthStatus = validHealth.includes(parsed.healthStatus)
    ? parsed.healthStatus as ScanResult['healthStatus']
    : 'unclear';

  return {
    healthStatus,
    healthNote:             typeof parsed.healthNote === 'string' ? parsed.healthNote : undefined,
    agronomicObservations:  Array.isArray(parsed.agronomicObservations) ? parsed.agronomicObservations : [],
    upcomingRisks:          Array.isArray(parsed.upcomingRisks) ? parsed.upcomingRisks : [],
    primaryDiagnosis:       parsed.primaryDiagnosis ?? (healthStatus === 'healthy' ? 'Roślina wygląda zdrowo' : 'Analiza niekompletna'),
    severity:               (['none','low','medium','high'].includes(parsed.severity) ? parsed.severity : 'none') as ScanResult['severity'],
    alternatives:           Array.isArray(parsed.alternatives)    ? parsed.alternatives    : [],
    recommendations:        Array.isArray(parsed.recommendations) ? parsed.recommendations : [],
    notes:                  [parsed.contextNote, parsed.notes].filter(Boolean).join(' ') || '',
    observedSymptoms:       Array.isArray(parsed.observedSymptoms) ? parsed.observedSymptoms : [],
    detectedPlantPart:      validParts.includes(parsed.detectedPlantPart) ? parsed.detectedPlantPart : 'unknown',
    needsMorePhotos:        typeof parsed.needsMorePhotos === 'string' && parsed.needsMorePhotos.length > 5
                              ? parsed.needsMorePhotos : null,
    isUnclear:              parsed.isUnclear === true,
    // Split confidence (new)
    imageQualityConfidence:      (['good','medium','poor'].includes(parsed.imageQualityConfidence)
                                    ? parsed.imageQualityConfidence : undefined) as ScanResult['imageQualityConfidence'],
    symptomDetectionConfidence:  (['high','medium','low'].includes(parsed.symptomDetectionConfidence)
                                    ? parsed.symptomDetectionConfidence : undefined) as ScanResult['symptomDetectionConfidence'],
    causeIdentificationConfidence: (['high','medium','low'].includes(parsed.causeIdentificationConfidence)
                                    ? parsed.causeIdentificationConfidence : undefined) as ScanResult['causeIdentificationConfidence'],
    causeIdentificationNote:     typeof parsed.causeIdentificationNote === 'string' ? parsed.causeIdentificationNote : undefined,
    // Legacy confidence derived from causeIdentificationConfidence
    confidence: parsed.causeIdentificationConfidence === 'high' ? 80
               : parsed.causeIdentificationConfidence === 'medium' ? 55
               : parsed.causeIdentificationConfidence === 'low' ? 25
               : Math.max(0, Math.min(100, Number(parsed.confidence) || 0)),
  };
}

// ── Multi-photo follow-up analysis ────────────────────────────────────────────

export async function analyzeFollowUpPhoto(
  additionalImageUri: string,
  originalResult: ScanResult,
  ctx: ScanContext
): Promise<ScanResult> {
  if (!OPENAI_KEY || OPENAI_KEY === 'WKLEJ_NOWY_KLUCZ_TUTAJ') {
    throw new Error('OpenAI API key not configured.');
  }

  const mimeType = additionalImageUri.toLowerCase().endsWith('.png') ? 'image/png' : 'image/jpeg';
  let dataUrl: string;

  if (Platform.OS === 'web') {
    const response = await fetch(additionalImageUri);
    const blob = await response.blob();
    dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  } else {
    const FS = await import('expo-file-system/legacy');
    const b64 = await (FS as any).readAsStringAsync(additionalImageUri, { encoding: 'base64' });
    dataUrl = `data:${mimeType};base64,${b64}`;
  }

  const followUpPrompt = `To jest zdjęcie uzupełniające do wcześniejszej diagnozy.

Pierwotna diagnoza: ${originalResult.primaryDiagnosis} (pewność ${originalResult.confidence}%)
Prośba o zdjęcie: ${originalResult.needsMorePhotos}

Na podstawie obu zdjęć (pierwotnego i tego uzupełniającego) zaktualizuj diagnozę.
${buildSystemPrompt(ctx)}

Odpowiedz w tym samym formacie JSON.`;

  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method:  'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${OPENAI_KEY}` },
    body: JSON.stringify({
      model:           SCAN_MODEL_DETAIL, // follow-up needs better model
      max_tokens:      900,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: followUpPrompt },
        { role: 'user', content: [
          { type: 'text', text: 'Oto zdjęcie uzupełniające:' },
          { type: 'image_url', image_url: { url: dataUrl, detail: 'high' } },
        ]},
      ],
    }),
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error((err as any)?.error?.message ?? `OpenAI API error ${response.status}`);
  }

  const data   = await response.json();
  const raw    = data.choices?.[0]?.message?.content ?? '{}';
  const parsed = JSON.parse(raw);
  const validParts  = ['leaf_top','leaf_bottom','cluster','berry','shoot','cane','trunk','root','canopy','unknown'];
  const validHealth = ['healthy','monitor','concerns','unclear'];

  return {
    healthStatus:          (validHealth.includes(parsed.healthStatus) ? parsed.healthStatus : originalResult.healthStatus) as ScanResult['healthStatus'],
    healthNote:            typeof parsed.healthNote === 'string' ? parsed.healthNote : originalResult.healthNote,
    agronomicObservations: Array.isArray(parsed.agronomicObservations) ? parsed.agronomicObservations : originalResult.agronomicObservations,
    upcomingRisks:         Array.isArray(parsed.upcomingRisks) ? parsed.upcomingRisks : originalResult.upcomingRisks,
    primaryDiagnosis:      parsed.primaryDiagnosis ?? originalResult.primaryDiagnosis,
    confidence:            Math.max(0, Math.min(100, Number(parsed.confidence) || originalResult.confidence)),
    severity:              (['none','low','medium','high'].includes(parsed.severity) ? parsed.severity : originalResult.severity) as ScanResult['severity'],
    alternatives:          Array.isArray(parsed.alternatives)    ? parsed.alternatives    : originalResult.alternatives,
    recommendations:       Array.isArray(parsed.recommendations) ? parsed.recommendations : originalResult.recommendations,
    notes:                 [parsed.contextNote, parsed.notes].filter(Boolean).join(' ') || originalResult.notes,
    observedSymptoms:      Array.isArray(parsed.observedSymptoms) ? parsed.observedSymptoms : originalResult.observedSymptoms,
    detectedPlantPart:     validParts.includes(parsed.detectedPlantPart) ? parsed.detectedPlantPart : originalResult.detectedPlantPart,
    needsMorePhotos:       typeof parsed.needsMorePhotos === 'string' && parsed.needsMorePhotos.length > 5 ? parsed.needsMorePhotos : null,
    isUnclear:             parsed.isUnclear === true,
  };
}
