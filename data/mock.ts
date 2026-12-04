import { VineyardProfile, WeatherData, DiseaseRisk, Task, LogEntry, ScanResult, TerroirProfile } from '../types';
import { Colors } from '../constants/colors';

export const MOCK_VINEYARD: VineyardProfile = {
  id: 'v1',
  name: 'Winnica Zachodnia',
  location: 'Zielona Góra, Lubuskie',
  varieties: ['Regent', 'Johanniter', 'Rondo'],
  sizeHa: 0.8,
  hasIrrigation: false,
  soilType: 'Clay-loam',
  soilPH: 6.4,
  notes: 'South-facing slope, good drainage on upper terraces',
  createdAt: '2024-03-15',
};

export const MOCK_WEATHER: WeatherData = {
  temp: 18,
  feelsLike: 16,
  humidity: 72,
  wind: 14,
  description: 'Partly Cloudy',
  icon: 'cloud',
  alerts: ['Rain expected Thursday evening — may delay spray schedule'],
  forecast: [
    { day: 'Today',  icon: 'cloud',       high: 18, low: 11, rainPct: 10, description: 'Partly cloudy' },
    { day: 'Thu',    icon: 'rainy',        high: 15, low: 10, rainPct: 80, description: 'Rain showers' },
    { day: 'Fri',    icon: 'rainy',        high: 14, low:  9, rainPct: 60, description: 'Overcast, showers' },
    { day: 'Sat',    icon: 'partly-sunny', high: 17, low: 10, rainPct: 20, description: 'Clearing' },
    { day: 'Sun',    icon: 'sunny',        high: 22, low: 12, rainPct:  5, description: 'Sunny' },
    { day: 'Mon',    icon: 'sunny',        high: 23, low: 13, rainPct:  5, description: 'Fine' },
    { day: 'Tue',    icon: 'cloud',        high: 20, low: 12, rainPct: 15, description: 'Partly cloudy' },
  ],
};

export const MOCK_DISEASES: DiseaseRisk[] = [
  {
    id: 'd1',
    name: 'Downy Mildew',
    level: 65,
    levelText: 'Medium',
    color: Colors.amber,
    description: "Elevated after last week's rain. Check lower leaves and underside for white sporulation.",
  },
  {
    id: 'd2',
    name: 'Powdery Mildew',
    level: 30,
    levelText: 'Low',
    color: Colors.sage,
    description: 'Conditions not particularly favourable. Continue regular monitoring.',
  },
  {
    id: 'd3',
    name: 'Botrytis',
    level: 20,
    levelText: 'Low',
    color: Colors.sage,
    description: 'Canopy airflow appears adequate. Risk increases at flowering.',
  },
  {
    id: 'd4',
    name: 'Black Rot',
    level: 15,
    levelText: 'Low',
    color: Colors.sage,
    description: 'No recent signs observed. Conditions currently unfavourable.',
  },
];

export const MOCK_TASKS: Task[] = [
  {
    id: 't1',
    title: 'Check lower canopy for downy mildew',
    note: 'Focus on shoots near soil level — look for oil-spot symptoms',
    priority: 'urgent',
    priorityColor: Colors.amber,
    done: false,
    category: 'observation',
  },
  {
    id: 't2',
    title: 'Review spray schedule',
    note: 'Rain forecast Thu–Fri — copper spray may wash off',
    priority: 'urgent',
    priorityColor: Colors.amber,
    done: false,
    category: 'spray',
  },
  {
    id: 't3',
    title: 'Canopy management — shoot positioning',
    note: 'Optimal timing: shoots at 40–50 cm',
    priority: 'normal',
    priorityColor: Colors.textTertiary,
    done: false,
    category: 'canopy',
  },
  {
    id: 't4',
    title: 'Soil moisture check',
    note: 'Dry spell forecast from Sunday — watch for water stress',
    priority: 'normal',
    priorityColor: Colors.textTertiary,
    done: false,
    category: 'soil',
  },
  {
    id: 't5',
    title: 'Apply preventive spray — Regent, Johanniter',
    priority: 'low',
    priorityColor: Colors.borderLight,
    done: true,
    category: 'spray',
  },
];

// Sample log entries — shown as examples until user adds their first real entry.
// All have isSample: true so they are excluded from AI prompts and removed
// automatically when the user creates their first real log entry.
export const SAMPLE_LOG: LogEntry[] = [
  {
    id: 'sample_l1',
    type: 'treatment',
    title: 'Oprysk miedzią (przykład)',
    notes: 'Mieszanina bordeaux 0,5%, pełne pokrycie korony. Suche warunki przed aplikacją.',
    date: '2026-05-24',
    weather: '17°C, sucho, lekki wiatr',
    category: 'spray',
    isSample: true,
  },
  {
    id: 'sample_l2',
    type: 'observation',
    title: 'Kontrola korony po deszczu (przykład)',
    notes: 'Brak widocznych objawów grzybowych na górnej koronie. Podejrzane plamy olejiste na 3 dolnych liściach w rzędzie 4 — monitoruję.',
    date: '2026-05-22',
    weather: '14°C, pochmurno',
    category: 'observation',
    isSample: true,
  },
  {
    id: 'sample_l3',
    type: 'treatment',
    title: 'Przerzedzanie pędów i usuwanie odrostów (przykład)',
    notes: 'Usunięto odrosty, zachowano 2–3 pędy na węzeł. Dobry wigor wzrostu.',
    date: '2026-05-18',
    weather: '20°C, słonecznie',
    category: 'canopy',
    isSample: true,
  },
  {
    id: 'sample_l4',
    type: 'observation',
    title: 'Pękanie pąków ukończone — BBCH 09 (przykład)',
    notes: 'Regent — silny, równomierny wzrost. Johanniter opóźniony o ok. 4 dni. Rondo zgodnie z harmonogramem.',
    date: '2026-04-28',
    weather: '16°C, częściowe zachmurzenie',
    category: 'observation',
    isSample: true,
  },
];

// Keep old name as alias for backwards compat with any remaining import
export const MOCK_LOG = SAMPLE_LOG;

export const SCAN_RESULTS: ScanResult[] = [
  {
    healthStatus: 'concerns',
    primaryDiagnosis: 'Likely Downy Mildew (Plasmopara viticola)',
    confidence: 65,
    severity: 'medium',
    alternatives: ['Magnesium deficiency', 'Weather-related leaf stress', 'Spray residue'],
    recommendations: [
      'Check underside of affected leaves for white sporulation',
      'Count affected leaves — assess spread across the vine',
      'Consider copper-based preventive spray if rain is not imminent',
      'Monitor neighbouring vines for similar symptoms',
    ],
    notes:
      'The oil-spot pattern is consistent with early-stage downy mildew. Confidence is moderate. Manual verification is strongly recommended before starting any treatment programme.',
  },
  {
    healthStatus: 'healthy',
    primaryDiagnosis: 'Vine Appears Healthy',
    confidence: 88,
    severity: 'none',
    alternatives: ['Minor weather spotting (not a disease)'],
    recommendations: [
      'Continue regular monitoring schedule',
      'No treatment required at this stage',
      'Maintain current preventive spray programme',
    ],
    notes:
      'No clear signs of disease or significant stress are visible in this image. Leaf colour and texture appear normal for this growth stage.',
  },
  {
    healthStatus: 'monitor',
    primaryDiagnosis: 'Possible Potassium Deficiency',
    confidence: 48,
    severity: 'low',
    alternatives: ['Drought stress', 'Natural leaf ageing', 'Soil pH imbalance', 'Spray burn'],
    recommendations: [
      'Check soil test results — K levels below 80 mg/kg are concerning',
      'Assess recent irrigation or rainfall — drought stress produces similar symptoms',
      'Consider foliar potassium application as a diagnostic test',
      'Consult an agronomist if symptoms spread to more than 10% of leaves',
    ],
    notes:
      'Marginal leaf scorch can have several causes. Confidence is low. A soil test and agronomist consultation are recommended before applying any corrective treatment.',
  },
];

export const TERROIR_PROFILE: TerroirProfile = {
  soilType: 'Clay-loam',
  texture: 'Medium-fine',
  waterRetention: 'Moderate to High',
  droughtSensitivity: 'Low to Medium',
  phEstimate: '6.4',
  slope: 'Moderate (~8°)',
  aspect: 'South-southeast',
  notes:
    'Good thermal mass and heat retention. Risk of waterlogging after heavy rain on lower sections. Upper terraces benefit from natural drainage.',
};
