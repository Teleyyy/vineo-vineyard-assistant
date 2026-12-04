/**
 * VINEO — R1: Disease & Weather Models
 * Production-candidate research pack for V1 decision-support engine.
 *
 * Scope: Poland + Central Europe first; Portugal-compatible where model is climate-general.
 * IMPORTANT: These models are decision-support rules, not certified agronomic advice.
 * Local product labels, official plant protection registries, and professional judgement remain authoritative.
 */

export type ModelTargetType = 'disease' | 'abiotic_stress' | 'operation_window';

export type ModelConfidence =
  | 'validated_model'
  | 'extension_rule'
  | 'expert_synthesis'
  | 'estimated';

export type RiskLevel = 'none' | 'low' | 'medium' | 'high' | 'very_high';

export interface ModelThreshold {
  variable: string;
  operator: string;
  value: number | string | [number, number];
  unit?: string;
  interpretation: string;
  sourceIds: string[];
}

export interface RiskBand {
  level: RiskLevel;
  rule: string;
  interpretationPL: string;
}

export interface DiseaseWeatherModel {
  id: string;
  name: string;
  namePL: string;
  pathogenOrPhenomenon: string;
  targetType: ModelTargetType;
  inputVariables: string[];
  thresholds: ModelThreshold[];
  modelSource: string;
  confidence: ModelConfidence;
  limitations: string[];
  primaryInfectionRule?: string;
  secondaryInfectionRule?: string;
  riskScoringLogic: string;
  riskBands: RiskBand[];
  bbchRelevance: [number, number];
  appUse: string;
  userFacingCautionPL: string;
  sources: string[];
}

export interface SourceRecord {
  id: string;
  label: string;
  institution: string;
  type: 'extension' | 'academic' | 'industry_model' | 'government' | 'review';
  region: string;
  reliability: 'high' | 'medium';
  url: string;
  notes: string;
}

export const R1_SOURCE_REGISTRY: SourceRecord[] = [

  {
    id: 'WineAustralia_Downy2010',
    label: 'Wine Australia — Managing Downy Mildew',
    institution: 'Wine Australia / Magarey-style downy mildew extension guide',
    type: 'extension',
    region: 'Australia; biologically general for Plasmopara viticola',
    reliability: 'high',
    url: 'https://www.wineaustralia.com/getmedia/15d2440f-12bc-40a0-94c6-4379d929844f/201003-Managing-downy-mildew?ext=.pdf',
    notes: 'Primary 10:10:24 rule, oospore wetting >=16h at >=8C, optimum 20-24C, 45 C-degree-hours, secondary sporulation RH>=98%, temp>=13C, darkness>=4h.',
  },
  {
    id: 'METOS_GrapevineModels',
    label: 'METOS FieldClimate grapevine disease models',
    institution: 'Pessl Instruments / METOS',
    type: 'industry_model',
    region: 'Global viticulture decision-support',
    reliability: 'medium',
    url: 'https://metos.global/en/disease-models-grapevine/',
    notes: 'Public model description for downy mildew primary/secondary infection, sporangia development and secondary sporulation thresholds.',
  },
  // --- obciete do publicznego repozytorium ---
  // Pelna baza liczy 17 wpisow; tu zostaly 2 pierwsze, zeby pokazac
  // ksztalt danych. Typy powyzej opisuja komplet.
];

export const R1_DISEASE_WEATHER_MODELS: DiseaseWeatherModel[] = [

  {
    id: 'downy_mildew_primary',
    name: 'Downy mildew primary infection',
    namePL: 'Mączniak rzekomy — infekcja pierwotna',
    pathogenOrPhenomenon: 'Plasmopara viticola',
    targetType: 'disease',
    inputVariables: [
      'bbch',
      'rainMm24h',
      'meanTempC24h',
      'soilOrLitterWetnessHours',
      'leafWetnessHours',
      'foliageWetDegreeHoursC',
      'relativeHumidityPct',
      'greenTissuePresent',
    ],
    thresholds: [
      {
        variable: 'rainMm24h',
        operator: '>=',
        value: 10,
        unit: 'mm/24h',
        interpretation: '10:10:24 rule rainfall component; a practical trigger that conditions may suit primary infection.',
        sourceIds: ['WineAustralia_Downy2010'],
      },
      {
        variable: 'meanTempC24h',
        operator: '>=',
        value: 10,
        unit: '°C',
        interpretation: '10:10:24 rule temperature component.',
        sourceIds: ['WineAustralia_Downy2010'],
      },
      {
        variable: 'soilOrLitterWetnessHours',
        operator: '>=',
        value: 16,
        unit: 'hours',
        interpretation: 'Oospores in the upper 1-2 cm of soil/leaf litter need long wetting before primary infection processes begin.',
        sourceIds: ['WineAustralia_Downy2010'],
      },
      {
        variable: 'oosporeWettingTempC',
        operator: '>=',
        value: 8,
        unit: '°C',
        interpretation: 'Minimum temperature during oospore wetting phase.',
        sourceIds: ['WineAustralia_Downy2010'],
      },
      {
        variable: 'infectionDegreeHoursC',
        operator: '>=',
        value: 45,
        unit: '°C·h',
        interpretation: 'Wet foliage infection threshold after zoospores are splashed to leaves; computed as mean temperature C × wet hours.',
        sourceIds: ['WineAustralia_Downy2010'],
      },
      {
        variable: 'rainMmEvent',
        operator: '>=',
        value: 5,
        unit: 'mm',
        interpretation: 'METOS treats continuous 5 mm rain as strong rainfall capable of spreading zoospores.',
        sourceIds: ['METOS_GrapevineModels'],
      },
      {
        variable: 'postRainRHMinimumPct',
        operator: '>=',
        value: 70,
        unit: '% RH',
        interpretation: 'METOS primary model keeps sporangia development plausible when leaves remain wet or RH after rain does not drop below 70%.',
        sourceIds: ['METOS_GrapevineModels'],
      },
    ],
    modelSource: '10:10:24 rule + degree-hour infection refinement + METOS public primary infection description',
    confidence: 'extension_rule',
    limitations: [
      '10:10:24 is a practical trigger, not proof that infection occurred.',
      'Requires green tissue and viable overwintering inoculum; app cannot observe inoculum directly.',
      'Leaf wetness is usually estimated from RH/rain/dew unless the user has a physical sensor.',
      'Local canopy density and ground cover can materially change wetness duration.',
    ],
    primaryInfectionRule:
      'Primary risk is high when BBCH >= 9, green tissue is present, rain in 24h >= 10 mm, temperature during the period is >= 10°C, soil/litter has been wet >= 16h at >= 8°C, and wet foliage accumulates >= 45°C·h after splash. A lighter trigger may be set after >=5 mm rain if leaves remain wet or post-rain RH stays >=70%, but this should be labelled medium confidence.',
    secondaryInfectionRule:
      'Not applicable to primary model; once oilspots exist, use downy_mildew_secondary.',
    riskScoringLogic:
      'Start at 0. Add 25 if BBCH >= 9 and green tissue present; +20 if rain24h >=10mm and meanTemp >=10C; +20 if soil/litter wetness >=16h at >=8C; +25 if infectionDegreeHours >=45C·h; +10 if post-rain RH >=70%. Cap at 100. If no rain/free water, cap at 30.',
    riskBands: [
      { level: 'low', rule: 'score < 35', interpretationPL: 'Warunki nie tworzą pełnego okna infekcji pierwotnej, ale po deszczu nadal monitoruj dolne liście.' },
      { level: 'medium', rule: '35 <= score < 70', interpretationPL: 'Część warunków infekcji jest spełniona; sprawdź spód liści 5–10 dni później i uwzględnij podatność odmiany.' },
      { level: 'high', rule: 'score >= 70', interpretationPL: 'Warunki są zgodne z istotnym ryzykiem infekcji pierwotnej; aplikacja powinna zaproponować monitoring i sprawdzenie programu ochrony.' },
    ],
    bbchRelevance: [9, 79],
    appUse:
      'Use for early-season and post-rain alerts. Show as “warunki sprzyjają infekcji”, not “infekcja wystąpiła”. Trigger manual inspection tasks 5–17 days later.',
    userFacingCautionPL:
      'To jest model ryzyka oparty na pogodzie. Nie potwierdza obecności mączniaka; potwierdzenie wymaga obserwacji objawów na liściach/gronach.',
    sources: ['WineAustralia_Downy2010', 'METOS_GrapevineModels'],
  },
  {
    id: 'downy_mildew_secondary',
    name: 'Downy mildew secondary infection',
    namePL: 'Mączniak rzekomy — infekcje wtórne',
    pathogenOrPhenomenon: 'Plasmopara viticola',
    targetType: 'disease',
    inputVariables: [
      'oilspotsObserved',
      'bbch',
      'nightRelativeHumidityPct',
      'nightTempC',
      'darknessHours',
      'leafWetnessHoursPredawn',
      'rainOrSplashEvent',
      'temperatureHoursAccumulationC',
    ],
    thresholds: [
      {
        variable: 'nightRelativeHumidityPct',
        operator: '>=',
        value: 98,
        unit: '% RH',
        interpretation: 'Classic sporulation condition on oilspots during a warm humid night.',
        sourceIds: ['WineAustralia_Downy2010'],
      },
      {
        variable: 'nightTempC',
        operator: '>=',
        value: 13,
        unit: '°C',
        interpretation: 'Minimum temperature for sporulation in the extension rule.',
        sourceIds: ['WineAustralia_Downy2010'],
      },
      {
        variable: 'darknessHours',
        operator: '>=',
        value: 4,
        unit: 'hours',
        interpretation: 'Minimum dark period for sporulation on the underside of oilspots.',
        sourceIds: ['WineAustralia_Downy2010'],
      },
      {
        variable: 'relativeHumidityPct',
        operator: '>=',
        value: 95,
        unit: '% RH',
        interpretation: 'METOS secondary model checks temperature >12C and RH >95%.',
        sourceIds: ['METOS_GrapevineModels'],
      },
      {
        variable: 'tempC',
        operator: '>',
        value: 12,
        unit: '°C',
        interpretation: 'METOS secondary infection temperature check.',
        sourceIds: ['METOS_GrapevineModels'],
      },
      {
        variable: 'accumulatedTempHoursC',
        operator: '>',
        value: 50,
        unit: '°C·h',
        interpretation: 'METOS assumes sporulation is complete after accumulated hourly temperature >50C under suitable RH/temp conditions.',
        sourceIds: ['METOS_GrapevineModels'],
      },
      {
        variable: 'tempC',
        operator: '>',
        value: 29,
        unit: '°C',
        interpretation: 'METOS public description: no sporulation can take place above 29C.',
        sourceIds: ['METOS_GrapevineModels'],
      },
      {
        variable: 'relativeHumidityPct',
        operator: '<',
        value: 50,
        unit: '% RH',
        interpretation: 'METOS resets sporulation progress when RH falls below 50%.',
        sourceIds: ['METOS_GrapevineModels'],
      },
    ],
    modelSource: 'Downy mildew secondary sporulation rule + METOS secondary model public description',
    confidence: 'extension_rule',
    limitations: [
      'Requires existing oilspots; if no oilspots have been observed, output should be capped or flagged as potential-only.',
      'App cannot directly measure darkness under canopy, leaf wetness or oilspot sporulation without user input/sensor.',
      'RH from external forecast may not reflect dense canopy microclimate.',
      'Secondary cycles can be explosive; this model should err toward inspection rather than certainty.',
    ],
    primaryInfectionRule:
      'Use downy_mildew_primary for establishment of first oilspots.',
    secondaryInfectionRule:
      'Secondary risk is high when oilspots are present or suspected, there is a humid night with RH >=98%, temperature >=13°C and >=4h darkness, followed by wet foliage/free water sufficient to accumulate >=45°C·h for infection. A METOS-style proxy may use temp >12°C, RH >95%, accumulated temp-hours >50°C·h; reset progress when RH <50% or temp >29°C.',
    riskScoringLogic:
      'Start at 0. If oilspotsObserved true add 30; if oilspots unknown but prior primary model high in last 5-17 days add 15. Add 25 for RH>=98 and temp>=13 during darkness>=4h. Add 20 for temp>12 and RH>95 and accumulatedTempHours>50. Add 15 for wet leaves/rain/splash after sporulation. Subtract 25/reset sporulation component if RH<50 or temp>29 during the relevant window. Cap 0-100.',
    riskBands: [
      { level: 'low', rule: 'score < 30 or no oilspots/primary history', interpretationPL: 'Brak mocnych przesłanek do infekcji wtórnej; monitoruj miejsca wilgotne i zacienione.' },
      { level: 'medium', rule: '30 <= score < 70', interpretationPL: 'Warunki nocne są częściowo sprzyjające; sprawdź spód liści rano po wilgotnej nocy.' },
      { level: 'high', rule: 'score >= 70', interpretationPL: 'Warunki są zgodne z silnym ryzykiem infekcji wtórnej; szczególnie groźne przy istniejących oleistych plamach.' },
    ],
    bbchRelevance: [13, 89],
    appUse:
      'Use after first oilspots or after primary risk window. Generate “sprawdź spód liści rano” and “monitoruj sąsiednie krzewy” tasks.',
    userFacingCautionPL:
      'Model zakłada, że w winnicy są już aktywne ogniska choroby. Jeśli nie widzisz plam, traktuj wynik jako sygnał do kontroli, nie jako diagnozę.',
    sources: ['WineAustralia_Downy2010', 'METOS_GrapevineModels'],
  },
  // --- obciete do publicznego repozytorium ---
  // Pelna baza liczy 12 wpisow; tu zostaly 2 pierwsze, zeby pokazac
  // ksztalt danych. Typy powyzej opisuja komplet.
];

export const R1_IMPLEMENTATION_NOTES = {
  intendedUse:
    'These models should feed VINEO disease pressure, weekly tasks, scan priors and spray-window UI. They should not be displayed as exact probabilities.',
  scoreInterpretation:
    'A 0-100 score is an ordinal risk index, not probability of infection. Present reasons[] and uncertainty with every score.',
  requiredRuntimeInputs: [
    'BBCH stage, preferably user-confirmed',
    'Hourly/daily weather: temperature, rain, RH, wind; forecast + current',
    'Leaf wetness sensor if available; otherwise proxy from RH/rain/dew',
    'Varieties and susceptibility multiplier',
    'Recent treatment and observation log',
    'Soil texture / water stress modifiers where relevant',
  ],
  apiLimitationsPL:
    [
      'Prognoza API nie jest fizyczną stacją w winnicy.',
      'SoilGrids i dane pogodowe nie zastępują lokalnego pomiaru opadu, wilgotności liści ani badania gleby.',
      'Użytkownik powinien móc wpisać lokalny deszcz, mokre liście rano, przymrozek i własne pH gleby; dane ręczne powinny mieć większą wagę.',
    ],
  safetyLanguagePL:
    [
      '“Warunki sprzyjają” zamiast “choroba wystąpiła”.',
      '“Sprawdź / monitoruj / zrób zdjęcie spodu liścia” zamiast “zastosuj środek X”.',
      '“Etykieta i aktualny rejestr środka są źródłem prawdy” przy wszystkich funkcjach opryskowych.',
    ],
} as const;

export default R1_DISEASE_WEATHER_MODELS;
