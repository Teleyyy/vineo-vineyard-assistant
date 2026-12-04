/**
 * VINEO — Variety scoring (A8)
 * Scores a single variety against site conditions and user goals.
 */

import { CoreGrapeVariety }       from '../../../data/kb/varieties/core';
import {
  VarietyScoreComponents,
  VarietyRecommendationInput,
} from '../../types/varietyRecommendation';

// Susceptibility score 1-9 → disease resistance 0-100 (inverted)
function susceptToResistance(s: number): number {
  return Math.round(((9 - s) / 8) * 100);
}

// Average susceptibility across key diseases
function avgResistance(v: CoreGrapeVariety): number {
  const { downyMildew, powderyMildew, botrytis, blackRot } = v.susceptibility;
  const avg = (downyMildew + powderyMildew + botrytis + blackRot) / 4;
  return susceptToResistance(avg);
}

/** Soil fit: coarse match against preference strings */
function scoreSoilFit(
  v:    CoreGrapeVariety,
  soil: VarietyRecommendationInput['soilProfile']
): number {
  if (!soil || !v.soilPreference.length) return 50;   // neutral when no data

  const prefs  = v.soilPreference.map((s) => s.toLowerCase());
  const texture = (soil.textureClass ?? '').toLowerCase();
  const pH      = soil.phH2O;

  let score = 50;

  if (prefs.some((p) => p.includes('sandy') || p.includes('piaszcz'))) {
    if (texture.includes('sand') || texture.includes('loamy sand')) score += 20;
    else if (texture.includes('clay')) score -= 15;
  }
  if (prefs.some((p) => p.includes('loam') || p.includes('gliniasto'))) {
    if (texture.includes('loam')) score += 20;
  }
  if (prefs.some((p) => p.includes('well-drained') || p.includes('draining'))) {
    // Clay reduces drainage
    if ((soil.clayPct ?? 0) > 40) score -= 10;
  }
  if (pH != null) {
    if (prefs.some((p) => p.includes('calcar') || p.includes('wapie'))) {
      if (pH > 7.2) score += 15;
      else if (pH < 6.5) score -= 15;
    } else if (pH < 5.5 || pH > 8.0) {
      score -= 10;   // very acid or very alkaline is generally penalized
    }
  }

  return Math.max(0, Math.min(100, score));
}

/** Wine style fit */
function scoreStyleFit(
  v:     CoreGrapeVariety,
  goals: VarietyRecommendationInput['userGoals']
): number {
  let score = 50;

  // Color match
  if (goals.wineColor && goals.wineColor !== 'any') {
    if (v.type === goals.wineColor) score += 30;
    else if (v.type === 'rose' && (goals.wineColor === 'red' || goals.wineColor === 'white')) score += 5;
    else score -= 20;
  }

  // Style goal match
  if (goals.styleGoal?.length && v.wineStyle.length) {
    const vStyles = v.wineStyle.map((s) => s.toLowerCase());
    const matched = goals.styleGoal.filter((g) => vStyles.some((vs) => vs.includes(g.toLowerCase())));
    score += matched.length * 10;
  }

  return Math.max(0, Math.min(100, score));
}

/** GDD / climate fit */
function scoreClimateFit(v: CoreGrapeVariety, gdd?: number): number {
  if (!gdd) return 50;
  const { min, max, optimal } = v.gddRequired;
  if (gdd < min)       return Math.max(0, 30 - (min - gdd) / 20);
  if (gdd > max)       return Math.max(0, 30 - (gdd - max) / 20);
  const distFromOpt    = Math.abs(gdd - optimal);
  const range          = (max - min) / 2;
  return Math.round(100 - (distFromOpt / range) * 50);
}

/** Ripening safety score */
function scoreRipeningSafety(
  v:           CoreGrapeVariety,
  countryCode: 'PL' | 'PT'
): number {
  const safety = countryCode === 'PT' ? (v.ripeningSafety_PT ?? v.ripeningSafety_PL_CE) : v.ripeningSafety_PL_CE;
  return { very_safe: 100, safe: 80, marginal: 40, risky: 15 }[safety] ?? 50;
}

/** Frost risk penalty (lower = better) */
function scoreFrostRisk(v: CoreGrapeVariety): number {
  return { low: 10, medium: 50, high: 90 }[v.lateSpringFrostRisk] ?? 50;
}

export interface ScoringResult {
  components: VarietyScoreComponents;
  total:      number;
}

export function scoreVariety(
  v:     CoreGrapeVariety,
  input: VarietyRecommendationInput
): ScoringResult {
  const { userGoals, soilProfile, gddEstimate, countryCode } = input;

  const climateFit        = scoreClimateFit(v, gddEstimate);
  const ripeningSafety    = scoreRipeningSafety(v, countryCode);
  const frostRisk         = scoreFrostRisk(v);
  const diseaseResistance = avgResistance(v);
  const soilFit           = scoreSoilFit(v, soilProfile);
  const styleFit          = scoreStyleFit(v, userGoals);

  // Weight matrix
  let w = {
    climateFit:       0.25,
    ripeningSafety:   0.20,
    frostRisk:        0.15,  // inverted: frostRisk penalty
    diseaseResistance:0.20,
    soilFit:          0.10,
    styleFit:         0.10,
  };

  // Boost disease weight if user cares
  if (userGoals.diseaseResistancePriority === 'high') {
    w.diseaseResistance += 0.10;
    w.styleFit -= 0.05;
    w.soilFit  -= 0.05;
  }
  if (userGoals.frostSafetyPriority === 'high') {
    w.frostRisk       += 0.10;
    w.ripeningSafety  += 0.05;
    w.styleFit        -= 0.10;
    w.soilFit         -= 0.05;
  }
  if (userGoals.lowInputOrOrganic) {
    w.diseaseResistance += 0.05;
    w.climateFit        -= 0.05;
  }

  const total = Math.round(
    climateFit        * w.climateFit +
    ripeningSafety    * w.ripeningSafety +
    (100 - frostRisk) * w.frostRisk +       // invert: lower frost risk = higher score
    diseaseResistance * w.diseaseResistance +
    soilFit           * w.soilFit +
    styleFit          * w.styleFit
  );

  return {
    components: { climateFit, ripeningSafety, frostRisk, diseaseResistance, soilFit, styleFit },
    total: Math.max(0, Math.min(100, total)),
  };
}
