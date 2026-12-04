export type RiskLevel     = 'low' | 'medium' | 'high';
export type SeverityLevel = 'none' | 'low' | 'medium' | 'high';
export type EntryType     = 'observation' | 'treatment' | 'note';
export type TaskCategory  = 'canopy' | 'spray' | 'soil' | 'harvest' | 'observation' | 'other';
export type TaskPriority  = 'urgent' | 'normal' | 'low';

export interface Coords {
  lat: number;
  lon: number;
}

export interface VarietyPlanting {
  variety: string;
  plantingYear: number;
  plantingMonth?: number;        // 1–12
  ageAtPlantingYears?: number;   // age of the vine/sapling when planted (typically 1 or 2)
}

export interface VineyardProfile {
  id: string;
  name: string;
  location: string;
  coords?: Coords;
  varieties: string[];
  varietyPlantings?: VarietyPlanting[];   // per-variety planting dates
  sizeHa: number;
  hasIrrigation: boolean;
  soilType: string;
  soilPH?: number;
  notes?: string;
  createdAt: string;
}

export interface LiveWeather {
  temp: number;
  feelsLike: number;
  humidity: number;
  wind: number;
  description: string;
  icon: string;
  cityName: string;
  pressure: number;
  rain1h: number;
  timestamp: number;
}

export interface LiveForecastItem {
  dt: number;
  dtTxt: string;
  temp: number;
  tempMin: number;
  tempMax: number;
  humidity: number;
  description: string;
  icon: string;
  rain3h: number;
  wind: number;
}

export interface SoilData {
  ph: number | null;
  clay: number | null;
  sand: number | null;
  silt: number | null;
  organicCarbon: number | null;
  elevationM: number | null;
  loading: boolean;
  error: string | null;
}

export interface ForecastDay {
  day: string;
  icon: string;
  high: number;
  low: number;
  rainPct: number;
  description: string;
}

export interface WeatherData {
  temp: number;
  feelsLike: number;
  humidity: number;
  wind: number;
  description: string;
  icon: string;
  alerts: string[];
  forecast: ForecastDay[];
}

export interface DiseaseRisk {
  id: string;
  name: string;
  namePL?: string;
  level: number;
  levelText: string;
  color: string;
  description: string;
  varietyCritical?: boolean;
  criticalNote?: string;
  bbchRelevant?: boolean;
  seasonFlag?: string;
}

export interface Task {
  id: string;
  title: string;
  note?: string;
  priority: TaskPriority;
  priorityColor: string;
  done: boolean;
  dueDate?: string;
  category: TaskCategory;
}

export interface LogEntry {
  id: string;
  type: EntryType;
  title: string;
  notes?: string;
  date: string;
  weather?: string;
  imageUri?: string;
  category?: string;
  variety?: string;       // which variety this entry relates to (optional)
  isSample?: boolean;     // true for bundled example entries
}

export type HealthStatus = 'healthy' | 'monitor' | 'concerns' | 'unclear';

export interface ScanResult {
  // ── Health assessment (primary) ──
  healthStatus:           HealthStatus;
  healthNote?:            string;
  agronomicObservations?: string[];
  upcomingRisks?:         string[];

  // ── Disease diagnosis (only when healthStatus !== 'healthy') ──
  primaryDiagnosis:   string;
  severity:           SeverityLevel;
  observedSymptoms?:  string[];
  alternatives:       string[];
  recommendations:    string[];
  notes:              string;

  // ── Split confidence (replaces single confidence number) ──
  imageQualityConfidence?:     'good' | 'medium' | 'poor';
  symptomDetectionConfidence?: 'high' | 'medium' | 'low';
  causeIdentificationConfidence?: 'high' | 'medium' | 'low';
  causeIdentificationNote?:    string;
  confidence:                  number;   // legacy fallback (derived from above)

  // ── Auto-detected metadata ──
  detectedPlantPart?: string;
  needsMorePhotos?:   string;
  isUnclear?:         boolean;
}

export interface TerroirProfile {
  soilType: string;
  texture: string;
  waterRetention: string;
  droughtSensitivity: string;
  phEstimate: string;
  slope: string;
  aspect: string;
  notes: string;
}
