/**
 * VINEO — Variety recommendation engine (A8)
 * Ranks varieties for a site and user goals.
 */

import { R4_CORE_GRAPE_VARIETIES, CoreGrapeVariety } from '../../../data/kb/varieties/core';
import {
  VarietyRecommendationInput,
  VarietyRecommendation,
  VARIETY_RECOMMENDATION_DISCLAIMER_PL,
  VARIETY_RECOMMENDATION_FEATURE_LABEL_PL,
} from '../../types/varietyRecommendation';
import { scoreVariety } from './varietyScoring';

const TOP_N = 10;

function buildWhyRecommended(
  v:     CoreGrapeVariety,
  score: ReturnType<typeof scoreVariety>,
  input: VarietyRecommendationInput
): string[] {
  const reasons: string[] = [];
  const c = score.components;

  if (c.climateFit >= 80)
    reasons.push(`Dobre dopasowanie klimatyczne (GDD ${v.gddRequired.optimal}°C·d)`);
  if (c.ripeningSafety >= 80)
    reasons.push(`Bezpieczne dojrzewanie w klimacie PL/CE (${v.ripeningSafety_PL_CE})`);
  if (c.diseaseResistance >= 75)
    reasons.push(`Wysoka odporność na choroby${v.isPIWI ? ' (odmiana PIWI)' : ''}`);
  if (c.frostRisk < 30)
    reasons.push('Niskie ryzyko przymrozków wiosennych');
  if (c.soilFit >= 70)
    reasons.push('Dobre dopasowanie do lokalnej gleby');
  if (input.userGoals.earlyHarvest && ['very_early', 'early', 'mid_early'].includes(v.ripeningClass))
    reasons.push(`Wczesne dojrzewanie (${v.ripeningClass})`);
  if (input.userGoals.lowInputOrOrganic && v.isPIWI)
    reasons.push('Odpowiednia do uprawy niskonakładowej lub bio');

  return reasons.length ? reasons : [`Całkowity wynik: ${score.total}/100`];
}

function buildAssumptions(
  input: VarietyRecommendationInput,
  _v:    CoreGrapeVariety
): string[] {
  const ass: string[] = [];
  if (!input.gddEstimate)
    ass.push('GDD nieznane — klimat szacowany na podstawie lokalizacji lub brakujący.');
  if (!input.soilProfile)
    ass.push('Brak danych glebowych — ocena gleby pominięta.');
  if (!input.elevationM)
    ass.push('Wysokość n.p.m. nieznana.');
  return ass;
}

function buildWarnings(
  v:     CoreGrapeVariety,
  score: ReturnType<typeof scoreVariety>,
  input: VarietyRecommendationInput
): string[] {
  const w: string[] = [];
  if (score.components.frostRisk >= 70)
    w.push('Wysokie ryzyko przymrozków — rozważ lokalizację lub ochronę na wiosnę.');
  if (score.components.ripeningSafety < 40)
    w.push('Dojrzewanie może być niepewne w chłodnych sezonach.');
  if (score.components.diseaseResistance < 40 && input.userGoals.diseaseResistancePriority === 'high')
    w.push('Odmiana podatna na choroby — wymaga intensywnej ochrony.');
  if (v.category === 'classic_vinifera' && input.countryCode === 'PL')
    w.push('Odmiana klasyczna — może wymagać większej ochrony fungicydowej w warunkach PL.');
  if (!input.existingVarietyIds?.length)
    w.push('Dobór odmian nie uwzględnia już posadzonych — sprawdź zgodność i różnorodność.');
  return w;
}

function toConfidence(
  total: number,
  hasGdd: boolean,
  hasSoil: boolean
): 'low' | 'medium' | 'high' {
  const dataScore = (hasGdd ? 1 : 0) + (hasSoil ? 1 : 0);
  if (total >= 70 && dataScore >= 2) return 'high';
  if (total >= 50 && dataScore >= 1) return 'medium';
  return 'low';
}

export interface RecommendVarietiesResult {
  recommendations: VarietyRecommendation[];
  disclaimerPL:    string;
  featureLabelPL:  string;
}

export function recommendVarieties(
  input: VarietyRecommendationInput
): RecommendVarietiesResult {
  const { countryCode, existingVarietyIds = [], userGoals } = input;

  // Filter by country availability
  const candidates = (R4_CORE_GRAPE_VARIETIES as unknown as CoreGrapeVariety[]).filter((v) => {
    if (countryCode === 'PL' && !v.recommendedFor_PL_CE) return false;
    if (countryCode === 'PT' && !v.recommendedFor_PT)    return false;
    // Skip varieties already in the vineyard
    if (existingVarietyIds.includes(v.id)) return false;
    // Color filter (hard exclude)
    if (userGoals.wineColor && userGoals.wineColor !== 'any' && v.type !== userGoals.wineColor) {
      // Allow rose if red or white requested (marginal)
      if (v.type !== 'rose') return false;
    }
    return true;
  });

  // Score all candidates
  const scored = candidates.map((v) => ({
    variety: v,
    score:   scoreVariety(v, input),
  }));

  // Sort descending
  scored.sort((a, b) => b.score.total - a.score.total);

  const top = scored.slice(0, TOP_N);

  const recommendations: VarietyRecommendation[] = top.map(({ variety: v, score }) => ({
    varietyId:        v.id,
    varietyName:      v.name,
    totalScore:       score.total,
    scoreComponents:  score.components,
    confidence:       toConfidence(score.total, !!input.gddEstimate, !!input.soilProfile),
    whyRecommendedPL: buildWhyRecommended(v, score, input),
    assumptionsPL:    buildAssumptions(input, v),
    warningsPL:       buildWarnings(v, score, input),
    sourceIds:        v.sources,
  }));

  return {
    recommendations,
    disclaimerPL:   VARIETY_RECOMMENDATION_DISCLAIMER_PL,
    featureLabelPL: VARIETY_RECOMMENDATION_FEATURE_LABEL_PL,
  };
}
