/**
 * VINEO — Scan prompt builder (A6)
 * Builds the full GPT system prompt for visual triage using:
 *   R2 (visual diagnosis matrix) + R3 (confounders) + guardrails + context.
 */

import {
  findVisualDiagnosisMatrixEntries,
  R2_VISUAL_TRIAGE_GUARDRAILS,
  PlantPart,
} from '../../../data/kb/visualDiagnosisMatrix';
import {
  findCriticalConfounders,
  R3_AI_TRIAGE_RULES,
  R3_CANNOT_CONCLUDE_VISUALLY,
} from '../../../data/kb/confounders';
import { SCAN_TRIAGE_INSTRUCTIONS_PL, ScanPlantPart } from '../../types/scan';
import { BuiltScanContext }            from '../../domain/scan/buildScanContext';

const PLANT_PART_LABELS_PL: Record<PlantPart, string> = {
  leaf_top:       'liść (strona górna)',
  leaf_bottom:    'liść (strona dolna)',
  cluster:        'grono / jagody',
  shoot:          'pęd zielony',
  cane:           'latorośl / zdrewniały pęd',
  trunk:          'pień / konar',
  whole_canopy:   'cały krzew',
};

/** Output JSON schema description — keeps the response predictable */
const JSON_SCHEMA = `
Odpowiedz WYŁĄCZNIE w formacie JSON z polami:
{
  "healthStatus": "no_obvious_problem" | "concern" | "unclear" | "urgent",
  "detectedPlantPart": "leaf_top" | "leaf_bottom" | "cluster" | "shoot" | "cane" | "trunk" | "whole_canopy" | "unknown",
  "whatIsVisiblePL": string[],            // krótkie obserwacje wizualne
  "likelyExplanations": [
    {
      "issueId": string,
      "labelPL": string,
      "confidence": "low" | "medium" | "high",
      "whyItFitsPL": string[],
      "whyUncertainPL": string[],
      "whatWouldConfirmPL": string[]
    }
  ],
  "manualChecksPL": string[],             // co sprawdzić ręcznie w terenie
  "requiredFollowUpPhotos": [
    { "plantPart": string, "reasonPL": string }
  ],
  "nextActionsPL": string[],              // rekomendowane następne kroki
  "warningLevel": "observe" | "monitor_48h" | "act_soon" | "expert_required",
  "cannotConcludeVisuallyPL": string[],   // co wymaga laboratorium / eksperta
  "confidence": "low" | "medium" | "high",
  "sourceIds": string[]
}
`.trim();

/**
 * Builds the full system prompt for a scan.
 * plantPart is optional — when unknown, matrix lookup is skipped and AI
 * is asked to detect the part first.
 */
const R2_PLANT_PARTS = new Set<string>([
  'leaf_top', 'leaf_bottom', 'cluster', 'shoot', 'cane', 'trunk', 'whole_canopy',
]);

export function buildScanSystemPrompt(
  context:   BuiltScanContext,
  plantPart: ScanPlantPart | null,
  bbch:      number
): string {
  const parts: string[] = [];

  // ── Core triage identity ──────────────────────────────────────────────────
  parts.push(SCAN_TRIAGE_INSTRUCTIONS_PL);

  // ── Vineyard context ──────────────────────────────────────────────────────
  if (context.contextText) {
    parts.push('=== KONTEKST WINNICY ===\n' + context.contextText);
  }

  // ── Visual diagnosis matrix (R2) ──────────────────────────────────────────
  // R2 PlantPart does not include 'unknown', so guard before cast
  const r2PlantPart: PlantPart | null = plantPart && R2_PLANT_PARTS.has(plantPart)
    ? (plantPart as PlantPart)
    : null;

  if (r2PlantPart) {
    const matrixEntries = findVisualDiagnosisMatrixEntries({ plantPart: r2PlantPart, bbch });
    if (matrixEntries.length > 0) {
      const entry = matrixEntries[0];   // most specific match
      const labelPL = PLANT_PART_LABELS_PL[r2PlantPart] ?? r2PlantPart;

      const likelyList  = entry.likelyIssues.join(', ')  || '(brak dopasowań)';
      const rarertList  = entry.lessLikely.join(', ')    || '(brak)';
      const impossibleL = entry.impossibleOrVeryRare.join(', ') || '(brak)';

      parts.push(
        `=== MACIERZ DIAGNOSTYCZNA (R2) — ${labelPL.toUpperCase()}, BBCH ${bbch} ===\n` +
        `Prawdopodobne: ${likelyList}\n` +
        `Mniej prawdopodobne: ${rarertList}\n` +
        `Niemożliwe/rzadkie w tym oknie: ${impossibleL}\n` +
        (entry.appInstruction ? `Wskazówka diagnostyczna: ${entry.appInstruction}` : '')
      );

      // Follow-up photo hint from matrix
      if (entry.requiredFollowUp) {
        const partPL = PLANT_PART_LABELS_PL[entry.requiredFollowUp.plantPart] ?? entry.requiredFollowUp.plantPart;
        parts.push(`Wymagane kolejne zdjęcie: ${partPL} — ${entry.requiredFollowUp.reason}`);
      }

      // Top confounders (R3) for the most likely issues
      const topIssues = entry.likelyIssues.slice(0, 4);
      const confounders = topIssues.flatMap((id) => findCriticalConfounders(id));
      if (confounders.length) {
        const confLines = confounders.slice(0, 6).map((c) =>
          `  • ${c.issueA} vs ${c.issueB}: ${c.keyDiagnosticAction}` +
          (c.appWarning ? ` [OSTRZEŻENIE: ${c.appWarning}]` : '')
        );
        parts.push('=== POTENCJALNE MYLĄCE OBJAWY (R3) ===\n' + confLines.join('\n'));
      }
    }
  } else {
    parts.push(
      '=== UWAGA: CZĘŚĆ ROŚLINY NIEZNANA ===\n' +
      'Zidentyfikuj część rośliny (liść/pęd/grono/pień) zanim zaproponujesz objaśnienie. ' +
      'Jeśli nie możesz ocenić — ustaw detectedPlantPart na "unknown" i confidence na "low".'
    );
  }

  // ── Critical disease pressure ─────────────────────────────────────────────
  if (context.criticalDiseases.length) {
    parts.push(
      '=== WYSOKA PRESJA CHORÓB W WINNICY ===\n' +
      'Przy analizie tej winnicy daj priorytet następującym chorobom: ' +
      context.criticalDiseases.join(', ')
    );
  }

  // ── AI triage rules (R3) ─────────────────────────────────────────────────
  parts.push(
    '=== ZASADY TRIAGE (R3) ===\n' +
    R3_AI_TRIAGE_RULES.map((r, i) => `${i + 1}. ${r}`).join('\n')
  );

  // ── Guardrails: what cannot be confirmed visually ─────────────────────────
  parts.push(
    '=== CZEGO NIE MOŻNA POTWIERDZIĆ WYŁĄCZNIE ZE ZDJĘCIA ===\n' +
    R3_CANNOT_CONCLUDE_VISUALLY.join(', ') + '\n' +
    R2_VISUAL_TRIAGE_GUARDRAILS.preferredUserFacingTermsPL.labNeeded
  );

  // ── Forbidden phrases ─────────────────────────────────────────────────────
  parts.push(
    '=== ZAKAZANE SFORMUŁOWANIA ===\n' +
    'Nigdy nie używaj: "diagnoza potwierdzona", "na pewno", "zastosuj środek", ' +
    '"potwierdzone zakażenie", "certyfikowana diagnoza".\n' +
    R2_VISUAL_TRIAGE_GUARDRAILS.appCopyRulePL
  );

  // ── Output schema ─────────────────────────────────────────────────────────
  parts.push('=== FORMAT ODPOWIEDZI ===\n' + JSON_SCHEMA);

  return parts.join('\n\n');
}

/** Builds a terse user message for the scan call (image is sent separately) */
export function buildScanUserMessage(
  plantPartHint: string | null
): string {
  if (plantPartHint && plantPartHint !== 'unknown') {
    return `Proszę zanalizuj przesłane zdjęcie (część rośliny: ${plantPartHint}). Odpowiedz w formacie JSON.`;
  }
  return 'Proszę zanalizuj przesłane zdjęcie winnicy. Zidentyfikuj część rośliny i odpowiedz w formacie JSON.';
}
