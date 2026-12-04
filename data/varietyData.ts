// Re-exports from the production KB v2 + helpers for app-internal use.
export type { GrapeVarietyProfile, VarietyCandidate, RiskScale1to9, VarietyDiseaseDetail } from './kb_v2';
export { CORE_GRAPE_VARIETIES, VARIETY_CANDIDATE_UNIVERSE, VARIETY_DISEASE_DETAILS_V1, VARIETY_GROUP_TASKS_V1 } from './kb_v2';

import { CORE_GRAPE_VARIETIES, VARIETY_DISEASE_DETAILS_V1 } from './kb_v2';
import type { RiskScale1to9, VarietyGroupTask } from './kb_v2';

type DiseaseKey = 'downyMildew' | 'powderyMildew' | 'botrytis' | 'blackRot';

export function getVarietySusceptibility(name: string, disease: DiseaseKey): RiskScale1to9 {
  const normalized = name.trim().toLowerCase();
  const found = CORE_GRAPE_VARIETIES.find(
    (v) =>
      v.name.toLowerCase() === normalized ||
      (v.synonyms ?? []).some((s) => s.toLowerCase() === normalized)
  );
  return (found?.susceptibility[disease] ?? 5) as RiskScale1to9;
}

export function getAverageSusceptibility(varieties: string[], disease: DiseaseKey): number {
  if (!varieties.length) return 5;
  const scores = varieties.map((v) => getVarietySusceptibility(v, disease));
  return scores.reduce((a, b) => a + b, 0) / scores.length;
}

export function isPIWIVariety(name: string): boolean {
  const found = CORE_GRAPE_VARIETIES.find(
    (v) => v.name.toLowerCase() === name.trim().toLowerCase()
  );
  return found?.isPIWI ?? false;
}

export function allVarietiesPIWI(varieties: string[]): boolean {
  if (!varieties.length) return false;
  return varieties.every((v) => isPIWIVariety(v));
}

// Variety group classification for VARIETY_GROUP_TASKS_V1
export type VarietyGroup = 'piwi-high-resistance' | 'piwi-moderate' | 'classic-susceptible' | 'compact-bunch' | 'loose-bunch';

export function classifyVarietyGroup(name: string): VarietyGroup {
  const detail = VARIETY_DISEASE_DETAILS_V1.find(
    (v) => v.variety.toLowerCase() === name.trim().toLowerCase()
  );
  const profile = CORE_GRAPE_VARIETIES.find(
    (v) => v.name.toLowerCase() === name.trim().toLowerCase()
  );

  const isPIWI = profile?.isPIWI ?? false;
  const bunch  = detail?.bunchArchitecture ?? profile?.bunchStructure ?? 'medium';

  if (isPIWI) {
    const sus = detail?.susceptibility;
    if (sus) {
      const avg = (sus.downyMildew + sus.powderyMildew + sus.botrytis + sus.blackRot) / 4;
      return avg <= 3.5 ? 'piwi-high-resistance' : 'piwi-moderate';
    }
    return 'piwi-moderate';
  }

  if (bunch === 'compact') return 'compact-bunch';
  if (bunch === 'loose')   return 'loose-bunch';
  return 'classic-susceptible';
}

export function getVarietyDiseaseDetail(name: string) {
  return VARIETY_DISEASE_DETAILS_V1.find(
    (v) => v.variety.toLowerCase() === name.trim().toLowerCase()
  );
}

// Sorted list for onboarding suggestions — core-pl first, then core-ce
export const ONBOARDING_VARIETY_SUGGESTIONS: string[] = CORE_GRAPE_VARIETIES
  .filter((v) => v.priority === 'core-pl' || v.priority === 'core-ce')
  .sort((a, b) => {
    if (a.priority === 'core-pl' && b.priority !== 'core-pl') return -1;
    if (b.priority === 'core-pl' && a.priority !== 'core-pl') return 1;
    return a.name.localeCompare(b.name);
  })
  .map((v) => v.name);
