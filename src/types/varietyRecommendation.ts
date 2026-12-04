/**
 * VINEO — Variety recommendation types (A8)
 */

import { MergedSoilProfile } from './soil';

export interface VarietyRecommendationInput {
  countryCode:       "PL" | "PT";
  lat?:              number;
  lon?:              number;
  elevationM?:       number;
  gddEstimate?:      number;
  huglinEstimate?:   number;
  soilProfile?:      MergedSoilProfile;
  diseaseSeasonality?: unknown;
  existingVarietyIds?: string[];
  userGoals: {
    wineColor?:                  "white" | "red" | "rose" | "any";
    styleGoal?:                  string[];
    lowInputOrOrganic?:          boolean;
    earlyHarvest?:               boolean;
    diseaseResistancePriority?:  "low" | "medium" | "high";
    frostSafetyPriority?:        "low" | "medium" | "high";
  };
}

export interface VarietyScoreComponents {
  climateFit:       number;   // 0–100
  ripeningSafety:   number;
  frostRisk:        number;   // lower = better (inverted for total)
  diseaseResistance:number;
  soilFit:          number;
  styleFit:         number;
}

export interface VarietyRecommendation {
  varietyId:        string;
  varietyName:      string;
  totalScore:       number;
  scoreComponents:  VarietyScoreComponents;
  confidence:       "low" | "medium" | "high";
  whyRecommendedPL: string[];
  assumptionsPL:    string[];
  warningsPL:       string[];
  sourceIds:        string[];
}

export const VARIETY_RECOMMENDATION_DISCLAIMER_PL =
  "To narzędzie pomaga planować nowe nasadzenia lub dosadzenia. " +
  "Nie oznacza, że obecne odmiany są błędne ani że należy usuwać istniejące krzewy. " +
  "Wynik opiera się na danych klimatycznych, glebowych i odmianowych, " +
  "ale nie zastępuje lokalnej konsultacji szkółkarskiej lub enologicznej.";

export const VARIETY_RECOMMENDATION_FEATURE_LABEL_PL = "Eksperymentalny dobór odmian";
