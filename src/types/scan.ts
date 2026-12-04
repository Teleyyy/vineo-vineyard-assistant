/**
 * VINEO — Scan triage types (A6)
 */

export type ScanConfidence = "low" | "medium" | "high";

export type ScanPlantPart =
  | "leaf_top" | "leaf_bottom" | "cluster" | "shoot"
  | "cane"     | "trunk"       | "whole_canopy" | "unknown";

export interface LikelyExplanation {
  issueId:              string;
  labelPL:              string;
  confidence:           ScanConfidence;
  whyItFitsPL:          string[];
  whyUncertainPL:       string[];
  whatWouldConfirmPL:   string[];
}

export interface RequiredFollowUpPhoto {
  plantPart: ScanPlantPart;
  reasonPL:  string;
}

export interface ScanTriageResult {
  // Primary classification
  healthStatus:              "no_obvious_problem" | "concern" | "unclear" | "urgent";
  detectedPlantPart?:        ScanPlantPart;

  // What the AI saw
  whatIsVisiblePL:           string[];

  // Ranked explanations
  likelyExplanations:        LikelyExplanation[];

  // Actions
  manualChecksPL:            string[];
  requiredFollowUpPhotos:    RequiredFollowUpPhoto[];
  nextActionsPL:             string[];

  // Decision support metadata
  warningLevel:              "observe" | "monitor_48h" | "act_soon" | "expert_required";
  cannotConcludeVisuallyPL:  string[];   // things that need lab/expert
  confidence:                ScanConfidence;
  contextUsed:               string[];   // which context was injected
  sourceIds:                 string[];
}

// ── Language guardrails ────────────────────────────────────────────────────────

/** Phrases that must NEVER appear in scan output */
export const SCAN_FORBIDDEN_PHRASES = [
  "diagnoza potwierdzona",
  "na pewno",
  "zastosuj środek",
  "potwierdzone zakażenie",
  "certyfikowana diagnoza",
] as const;

/** Required uncertainty framing for AI prompt */
export const SCAN_TRIAGE_INSTRUCTIONS_PL = `
Jesteś asystentem triage wizualnego małej winnicy. Nie jesteś certyfikowanym laboratorium diagnostycznym.
Nigdy nie potwierdzaj choroby wyłącznie na podstawie zdjęcia.
Zawsze podawaj niepewność i konkretne czynności weryfikacyjne w terenie.
Jeśli objawy mogą być wirusem, fitoplazmą, chorobą drewna lub niedoborem składnika pokarmowego, powiedz wprost, że potwierdzenie wizualne jest niewystarczające.
Odpowiadaj po polsku.
`.trim();
