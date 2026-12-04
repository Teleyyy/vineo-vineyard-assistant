/**
 * VINEO — Source Registry (A1)
 * Canonical list of all knowledge sources used in the app.
 * Every KB rule, threshold and model references source IDs from this registry.
 */

export type SourceType =
  | "academic"
  | "extension"
  | "regulatory"
  | "official_database"
  | "industry"
  | "handbook"
  | "app_estimate";

export type SourceReliability = "high" | "medium" | "low";

export interface SourceRecord {
  id: string;
  title: string;
  institution: string;
  countryOrRegion: string;
  sourceType: SourceType;
  reliability: SourceReliability;
  url?: string;
  lastChecked: string;
  notes?: string;
}

export const SOURCE_REGISTRY: SourceRecord[] = [

  // ── Weather & soil data ────────────────────────────────────────────────────
  {
    id: "SoilGrids_ISRIC",
    title: "SoilGrids 2.0 — Global gridded soil information",
    institution: "ISRIC World Soil Information / FAO",
    countryOrRegion: "Global",
    sourceType: "official_database",
    reliability: "medium",
    url: "https://soilgrids.org",
    lastChecked: "2026-05",
    notes: "250 m resolution modelled predictions. Not a field measurement. pH, clay, sand, silt, OC predictions with uncertainty intervals.",
  },
  {
    id: "OpenWeatherMap",
    title: "OpenWeatherMap API",
    institution: "OpenWeather Ltd",
    countryOrRegion: "Global",
    sourceType: "industry",
    reliability: "medium",
    url: "https://openweathermap.org",
    lastChecked: "2026-05",
    notes: "NWP-model-based forecast. Not a physical station. Free tier: 1M calls/month.",
  },
  // --- obciete do publicznego repozytorium ---
  // Pelna baza liczy 24 wpisow; tu zostaly 2 pierwsze, zeby pokazac
  // ksztalt danych. Typy powyzej opisuja komplet.
];

/** Quick lookup by source ID */
const _sourceMap = new Map(SOURCE_REGISTRY.map((s) => [s.id, s]));
export function getSource(id: string): SourceRecord | undefined {
  return _sourceMap.get(id);
}
