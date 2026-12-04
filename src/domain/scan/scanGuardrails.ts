/**
 * VINEO — Scan guardrails (A6)
 * Enforces triage language rules. Never confirms diagnosis.
 */

import { SCAN_FORBIDDEN_PHRASES } from '../../types/scan';

/** Check if AI response contains forbidden confirmed-diagnosis language */
export function checkGuardrails(text: string): { passed: boolean; violations: string[] } {
  const lower      = text.toLowerCase();
  const violations = SCAN_FORBIDDEN_PHRASES.filter((phrase) => lower.includes(phrase));
  return { passed: violations.length === 0, violations };
}

/** Diseases that cannot be confirmed visually and require lab/expert */
export const REQUIRES_LAB_CONFIRMATION = [
  'flavescence_doree',
  'bois_noir',
  'grape_leafroll_virus',
  'fanleaf_virus',
  'esca_gtd',        // internal wood — camera sees only leaf symptoms
  'phytoplasma',
] as const;

export function cannotConcludeVisuallyPL(issueIds: string[]): string[] {
  const msgs: string[] = [];
  for (const id of issueIds) {
    if (id.includes('virus') || id.includes('phytoplasma') || id.includes('flavescence')) {
      msgs.push('Wirusy i fitoplazmy wymagają badania laboratoryjnego (PCR/ELISA) — wykluczenie wizualne jest niemożliwe.');
    }
    if (id.includes('esca') || id.includes('gtd') || id.includes('eutypa')) {
      msgs.push('Choroby pnia (Esca, Eutypa) są potwierdzone tylko przez przekrój drewna lub badanie laboratoryjne.');
    }
    if (id.includes('nutrient') || id.includes('deficiency')) {
      msgs.push('Niedobory składników pokarmowych wymagają badania gleby lub tkanek liścia do potwierdzenia przyczyny.');
    }
  }
  return [...new Set(msgs)];
}
