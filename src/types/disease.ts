/**
 * VINEO — Disease risk types (A4)
 */

import { KnowledgeConfidence } from '../../data/kb/confidence';
import { VirtualWeatherStation } from './weather';
import { MergedSoilProfile }      from './soil';

export type DiseaseId =
  | "downy_mildew"
  | "powdery_mildew"
  | "botrytis"
  | "black_rot"
  | "phomopsis"
  | "anthracnose"
  | "sour_rot"
  | "frost"
  | "water_stress"
  | "sunburn";

export const ALL_DISEASE_IDS: DiseaseId[] = [
  "downy_mildew", "powdery_mildew", "botrytis", "black_rot",
  "phomopsis", "anthracnose", "sour_rot", "frost", "water_stress", "sunburn",
];

export interface DiseaseRiskInput {
  bbch:          number;
  countryCode:   "PL" | "PT";
  month:         number;
  varieties: {
    id:              string;
    name:            string;
    susceptibility?: Record<string, number>;
    isPIWI?:         boolean;
  }[];
  weatherStation:  VirtualWeatherStation;
  soilProfile?:    MergedSoilProfile;
  recentLog?: {
    date:              string;
    type:              "observation" | "treatment" | "note";
    diseaseId?:        string;
    activeIngredient?: string;
    comment?:          string;
  }[];
}

export interface DiseaseRisk {
  diseaseId:           DiseaseId;
  namePL:              string;
  score:               number;          // 0–100 ordinal risk index (not probability)
  level:               "low" | "medium" | "high";
  confidence:          KnowledgeConfidence;
  reasonsPL:           string[];        // why this score
  recommendedChecksPL: string[];        // concrete inspection actions
  dataLimitationsPL:   string[];        // what the model cannot know
  sourceIds:           string[];
}
