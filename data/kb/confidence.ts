/**
 * VINEO — Confidence layer (A1)
 * Standardised confidence types and Polish user-facing explanations.
 */

export type KnowledgeConfidence =
  | "validated_model"
  | "extension_rule"
  | "expert_synthesis"
  | "estimated"
  | "low_confidence";

export interface ConfidenceExplanation {
  confidence:          KnowledgeConfidence;
  labelPL:             string;
  shortExplanationPL:  string;
  userWarningPL?:      string;
}

export const CONFIDENCE_EXPLANATIONS: Record<KnowledgeConfidence, ConfidenceExplanation> = {
  validated_model: {
    confidence:         "validated_model",
    labelPL:            "Wysoka pewność modelu",
    shortExplanationPL: "Reguła opiera się na opisanym modelu lub szeroko stosowanym progu agrometeorologicznym.",
  },
  extension_rule: {
    confidence:         "extension_rule",
    labelPL:            "Reguła doradcza",
    shortExplanationPL: "Reguła pochodzi z poradników extension / agronomicznych i nadaje się do wsparcia decyzji, ale nie zastępuje lokalnej oceny.",
  },
  expert_synthesis: {
    confidence:         "expert_synthesis",
    labelPL:            "Synteza ekspercka",
    shortExplanationPL: "Wniosek łączy kilka źródeł i praktykę winiarską. Traktuj go jako wskazówkę, nie pomiar.",
  },
  estimated: {
    confidence:         "estimated",
    labelPL:            "Szacunek aplikacji",
    shortExplanationPL: "Aplikacja szacuje wynik na podstawie dostępnych danych. Dokładność może być ograniczona.",
  },
  low_confidence: {
    confidence:         "low_confidence",
    labelPL:            "Niska pewność",
    shortExplanationPL: "Dane są niepełne albo objawy mogą mieć wiele przyczyn. Wymagana jest dodatkowa obserwacja lub potwierdzenie.",
    userWarningPL:      "Nie podejmuj kosztownych ani nieodwracalnych działań wyłącznie na podstawie tego wyniku.",
  },
};

/** Return Polish confidence explanation. Always returns a value. */
export function explainConfidence(confidence: KnowledgeConfidence): ConfidenceExplanation {
  return CONFIDENCE_EXPLANATIONS[confidence] ?? CONFIDENCE_EXPLANATIONS.low_confidence;
}

/** Short Polish label for inline display */
export function confidenceLabelPL(confidence: KnowledgeConfidence): string {
  return explainConfidence(confidence).labelPL;
}
