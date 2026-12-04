/**
 * VINEO — Normalize scan result (A6)
 * Parses raw AI JSON into typed ScanTriageResult with guardrail checks.
 */

import {
  ScanTriageResult,
  ScanPlantPart,
  LikelyExplanation,
  RequiredFollowUpPhoto,
} from '../../types/scan';
import { checkGuardrails, cannotConcludeVisuallyPL } from './scanGuardrails';

const VALID_PLANT_PARTS: ScanPlantPart[] = [
  'leaf_top', 'leaf_bottom', 'cluster', 'shoot', 'cane', 'trunk', 'whole_canopy', 'unknown',
];

const VALID_HEALTH_STATUS = ['no_obvious_problem', 'concern', 'unclear', 'urgent'] as const;
const VALID_WARNING_LEVEL  = ['observe', 'monitor_48h', 'act_soon', 'expert_required'] as const;

export function normalizeScanResult(
  raw:        unknown,
  contextKeys: string[]
): ScanTriageResult {
  const p = (raw ?? {}) as Record<string, unknown>;

  // Safety: check for forbidden language
  const allText = JSON.stringify(p);
  const { violations } = checkGuardrails(allText);
  if (violations.length > 0) {
    console.warn('Scan guardrail violation:', violations);
  }

  const healthStatus = VALID_HEALTH_STATUS.includes(p.healthStatus as any)
    ? (p.healthStatus as ScanTriageResult['healthStatus'])
    : 'unclear';

  const detectedPlantPart = VALID_PLANT_PARTS.includes(p.detectedPlantPart as any)
    ? (p.detectedPlantPart as ScanPlantPart)
    : 'unknown';

  const likelyExplanations: LikelyExplanation[] = Array.isArray(p.likelyExplanations)
    ? (p.likelyExplanations as any[]).map((e) => ({
        issueId:             String(e.issueId ?? ''),
        labelPL:             String(e.labelPL ?? ''),
        confidence:          ['low', 'medium', 'high'].includes(e.confidence) ? e.confidence : 'low',
        whyItFitsPL:         Array.isArray(e.whyItFitsPL) ? e.whyItFitsPL.map(String) : [],
        whyUncertainPL:      Array.isArray(e.whyUncertainPL) ? e.whyUncertainPL.map(String) : [],
        whatWouldConfirmPL:  Array.isArray(e.whatWouldConfirmPL) ? e.whatWouldConfirmPL.map(String) : [],
      }))
    : [];

  const requiredFollowUpPhotos: RequiredFollowUpPhoto[] = Array.isArray(p.requiredFollowUpPhotos)
    ? (p.requiredFollowUpPhotos as any[]).map((f) => ({
        plantPart: VALID_PLANT_PARTS.includes(f.plantPart) ? f.plantPart : 'unknown',
        reasonPL:  String(f.reasonPL ?? ''),
      }))
    : [];

  const warningLevel = VALID_WARNING_LEVEL.includes(p.warningLevel as any)
    ? (p.warningLevel as ScanTriageResult['warningLevel'])
    : 'observe';

  // Build cannotConcludeVisually from detected issues
  const issueIds = likelyExplanations.map((e) => e.issueId);
  const cannotConclude = [
    ...cannotConcludeVisuallyPL(issueIds),
    ...(Array.isArray(p.cannotConcludeVisuallyPL) ? p.cannotConcludeVisuallyPL.map(String) : []),
  ];

  return {
    healthStatus,
    detectedPlantPart,
    whatIsVisiblePL:          Array.isArray(p.whatIsVisiblePL)    ? p.whatIsVisiblePL.map(String) : [],
    likelyExplanations,
    manualChecksPL:           Array.isArray(p.manualChecksPL)     ? p.manualChecksPL.map(String)  : [],
    requiredFollowUpPhotos,
    nextActionsPL:            Array.isArray(p.nextActionsPL)      ? p.nextActionsPL.map(String)   : [],
    warningLevel,
    cannotConcludeVisuallyPL: [...new Set(cannotConclude)],
    confidence:               ['low', 'medium', 'high'].includes(p.confidence as string)
                                ? (p.confidence as 'low' | 'medium' | 'high') : 'low',
    contextUsed:              contextKeys,
    sourceIds:                Array.isArray(p.sourceIds) ? p.sourceIds.map(String) : [],
  };
}
