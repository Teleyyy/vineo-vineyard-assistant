/**
 * VINEO — Soil types (A2)
 */

export type SoilDataSource = "soilgrids_250m" | "user_estimate" | "lab_test";
export type SoilConfidence  = "low" | "medium" | "high";

/** Confidence by source — lab_test > user_estimate > soilgrids_250m */
export const SOIL_SOURCE_CONFIDENCE: Record<SoilDataSource, SoilConfidence> = {
  lab_test:        "high",
  user_estimate:   "medium",
  soilgrids_250m:  "low",
};

export const SOIL_SOURCE_NUMERIC: Record<SoilDataSource, number> = {
  lab_test:        1.0,
  user_estimate:   0.75,
  soilgrids_250m:  0.45,
};

export interface SoilGridEstimate {
  source:                 "soilgrids_250m";
  phH2O?:                 number;
  clayPct?:               number;
  sandPct?:               number;
  siltPct?:               number;
  organicCarbonGKg?:      number;
  cecCmolKg?:             number;
  depthCm?:               [number, number];
  fetchedAt:              string;   // ISO date-time
}

export interface UserSoilInput {
  source:                 "user_estimate" | "lab_test";
  phH2O?:                 number;
  soilTextureUserLabel?:  string;
  organicMatterPct?:      number;
  clayPct?:               number;
  sandPct?:               number;
  siltPct?:               number;
  phosphorusMgKg?:        number;
  potassiumMgKg?:         number;
  magnesiumMgKg?:         number;
  calciumMgKg?:           number;
  labDate?:               string;   // ISO date
  notes?:                 string;
}

export interface MergedSoilProfile {
  effectiveSource:        SoilDataSource;
  confidence:             SoilConfidence;
  confidenceNumeric:      number;           // 0.0–1.0
  phH2O?:                 number;
  clayPct?:               number;
  sandPct?:               number;
  siltPct?:               number;
  organicCarbonGKg?:      number;
  organicMatterPct?:      number;
  textureClass?:          string;
  waterRetentionClass?:   "low" | "medium" | "high";
  droughtSensitivity?:    "low" | "medium" | "high";
  drainageRisk?:          "low" | "medium" | "high";
  // User-facing copy
  sourceLabel:            string;
  explanationPL:          string;
  limitationsPL:          string[];
}

// ── Standard user-facing copy ─────────────────────────────────────────────────

export const SOIL_COPY = {
  soilgrids_label:    "Szacunek SoilGrids 250 m",
  user_estimate_label:"Dane wpisane przez użytkownika",
  lab_test_label:     "Badanie laboratoryjne",

  soilgrids_long: [
    "Dane gleby pochodzą z modelu SoilGrids w rozdzielczości około 250 m.",
    "To nie jest badanie laboratoryjne Twojej działki ani konkretnego rzędu winorośli.",
    "Wartości takie jak pH, udział gliny/piasku/pyłu i węgiel organiczny mogą różnić się lokalnie,",
    "zwłaszcza po wapnowaniu, nawożeniu, zmianach użytkowania gleby lub na stokach.",
    "Jeśli wpiszesz własne wyniki badania gleby, VINEO potraktuje je jako dokładniejsze źródło niż dane mapowe.",
  ].join(" "),

  soilgrids_tooltip:
    "pH może różnić się lokalnie nawet w obrębie jednej winnicy. Wynik laboratoryjny ma wyższą wartość niż szacunek mapowy.",

  lab_test_info:
    "Używasz danych z badania laboratoryjnego. To jest najdokładniejsze dostępne źródło. Sprawdź datę badania — pH i skład gleby mogą się zmieniać.",
} as const;
