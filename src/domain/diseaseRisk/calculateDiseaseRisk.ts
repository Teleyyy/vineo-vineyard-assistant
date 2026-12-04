/**
 * VINEO — Disease risk engine V1 (A4)
 *
 * Score = base + weather + BBCH window + variety modifier + soil modifier - treatment modifier
 * Range: 0–100 ordinal risk index (NOT probability).
 *
 * Sources: R1 diseaseModels, R6 country packs, R4 varieties.
 */

import { DiseaseRiskInput, DiseaseRisk, DiseaseId, ALL_DISEASE_IDS } from '../../types/disease';
import { RiskReasons, RecommendedChecks, DataLimitations } from './diseaseRiskReasons';

// ── BBCH windows per disease ──────────────────────────────────────────────────
const BBCH_WINDOWS: Record<DiseaseId, [number, number]> = {
  downy_mildew:   [13, 79],
  powdery_mildew: [53, 89],
  botrytis:       [61, 89],
  black_rot:      [53, 75],
  phomopsis:      [5,  57],
  anthracnose:    [9,  71],
  sour_rot:       [77, 89],
  frost:          [3,  55],
  water_stress:   [53, 89],
  sunburn:        [71, 89],
};

// ── Polish names ──────────────────────────────────────────────────────────────
const DISEASE_NAME_PL: Record<DiseaseId, string> = {
  downy_mildew:   'Mączniak rzekomy',
  powdery_mildew: 'Mączniak właściwy',
  botrytis:       'Szara pleśń',
  black_rot:      'Czarna zgnilizna',
  phomopsis:      'Zgorzel pędów',
  anthracnose:    'Antraknoza',
  sour_rot:       'Kwaśna zgnilizna',
  frost:          'Uszkodzenia mrozowe',
  water_stress:   'Stres wodny',
  sunburn:        'Oparzenia słoneczne',
};

// ── Variety susceptibility defaults (1=resistant, 9=susceptible) ──────────────
const DEFAULT_SUSCEPTIBILITY: Record<DiseaseId, number> = {
  downy_mildew: 6, powdery_mildew: 6, botrytis: 5, black_rot: 6,
  phomopsis: 5, anthracnose: 5, sour_rot: 5,
  frost: 5, water_stress: 4, sunburn: 4,
};

// ── Days since last treatment for a target disease ────────────────────────────
function daysSinceTreatment(
  log: DiseaseRiskInput['recentLog'],
  diseaseId: string
): number | null {
  if (!log?.length) return null;
  const keywords: Record<string, string[]> = {
    downy_mildew:   ['miedź','miedzi','copper','bordeaux','cuprofix','funguran','mandipropamid'],
    powdery_mildew: ['siarka','sulfur','sulphur','tebukonazol'],
    botrytis:       ['fenhexamid','switch','teldor','botrytis','szara'],
    black_rot:      ['mancozeb','captan','folpet','czarna'],
    phomopsis:      ['miedź','miedzi','captan'],
  };
  const kws = keywords[diseaseId] ?? [];
  const lower = (log ?? []).map((e) => e.comment?.toLowerCase() ?? '');
  const found = (log ?? [])
    .filter((_, i) => kws.some((k) => lower[i].includes(k)))
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())[0];
  if (!found) return null;
  return Math.floor((Date.now() - new Date(found.date).getTime()) / 86400000);
}

// ── Variety susceptibility modifier ──────────────────────────────────────────
function varietyModifier(
  input: DiseaseRiskInput,
  diseaseId: DiseaseId
): { delta: number; reasons: string[] } {
  if (!input.varieties.length) return { delta: 0, reasons: [] };
  const reasons: string[] = [];
  let total = 0;

  for (const v of input.varieties) {
    const sus = v.susceptibility?.[diseaseId] ?? DEFAULT_SUSCEPTIBILITY[diseaseId];
    const piwi = v.isPIWI ?? false;
    if (piwi && sus <= 4) {
      total -= 15;
      reasons.push(RiskReasons.resistantVariety(v.name));
    } else if (sus >= 7) {
      total += 10;
      reasons.push(RiskReasons.susceptibleVariety(v.name));
    }
  }
  return { delta: Math.round(total / input.varieties.length), reasons };
}

// ── Single disease calculator ─────────────────────────────────────────────────
function scoreDisease(
  id:    DiseaseId,
  input: DiseaseRiskInput
): DiseaseRisk {
  const { bbch, month } = input;
  const w    = input.weatherStation;
  const temp = w.current.tempC;
  const rh   = w.current.relativeHumidityPct ?? 50;
  const rain48 = w.hourlyForecast.slice(0, 16).reduce((s, h) => s + (h.rainMm ?? 0), 0);
  const lw   = w.derived.estimatedLeafWetnessHours;

  let score        = 0;
  const reasons:  string[] = [];
  const checks:   string[] = [];
  const limits:   string[] = [DataLimitations.noSensor(), DataLimitations.noCanopyData()];

  // BBCH window
  const [bbchMin, bbchMax] = BBCH_WINDOWS[id];
  const inWindow = bbch >= bbchMin && bbch <= bbchMax;
  if (!inWindow) {
    return {
      diseaseId: id, namePL: DISEASE_NAME_PL[id],
      score: 0, level: 'low', confidence: 'extension_rule',
      reasonsPL:           [RiskReasons.outsideBBCH(bbch)],
      recommendedChecksPL: [],
      dataLimitationsPL:   limits,
      sourceIds:           ['VINEO_AppEstimate'],
    };
  }

  // Base score per disease using R1 model logic
  if (id === 'downy_mildew') {
    if (rain48 >= 10 && temp >= 10 && temp <= 30) { score += 40; reasons.push(RiskReasons.rain(rain48)); }
    else if (rain48 >= 5 && temp >= 10)            { score += 20; reasons.push(RiskReasons.rain(rain48)); }
    if (rh >= 90)  { score += 20; reasons.push(RiskReasons.highRH(rh)); }
    else if (rh >= 70) score += 8;
    if (lw >= 4)   { score += 15; reasons.push(RiskReasons.leafWetness(lw)); }
    if (temp >= 10 && temp <= 28) { score += 10; reasons.push(RiskReasons.optimalTemp(temp)); }
    checks.push(RecommendedChecks.leafUnderside(), RecommendedChecks.leafSurface());
  }

  else if (id === 'powdery_mildew') {
    if (temp >= 18 && temp <= 30 && rh < 70) { score += 35; reasons.push(RiskReasons.hotDry()); }
    if (rain48 < 2) score += 25;
    if (temp >= 20) score += 10;
    checks.push(RecommendedChecks.leafSurface(), RecommendedChecks.clusters());
  }

  else if (id === 'botrytis') {
    if (rh >= 85) { score += 30; reasons.push(RiskReasons.highRH(rh)); }
    if (rain48 >= 5) { score += 20; reasons.push(RiskReasons.rain(rain48)); }
    if (lw >= 8) { score += 15; reasons.push(RiskReasons.leafWetness(lw)); }
    if (temp >= 15 && temp <= 25) { score += 10; reasons.push(RiskReasons.optimalTemp(temp)); }
    checks.push(RecommendedChecks.clusters(), RecommendedChecks.fruitZone());
  }

  else if (id === 'black_rot') {
    if (rain48 >= 8 && temp >= 16) { score += 40; reasons.push(RiskReasons.rain(rain48)); }
    else if (rain48 >= 3)          score += 20;
    if (rh >= 80) score += 15;
    checks.push(RecommendedChecks.leafSurface(), RecommendedChecks.mummies());
  }

  else if (id === 'phomopsis') {
    if (month > 6) return { diseaseId: id, namePL: DISEASE_NAME_PL[id], score: 0, level: 'low', confidence: 'extension_rule', reasonsPL: ['Poza sezonem (po kwitnieniu)'], recommendedChecksPL: [], dataLimitationsPL: limits, sourceIds: ['VINEO_AppEstimate'] };
    if (rain48 >= 5 && temp >= 5 && temp <= 25) { score += 40; reasons.push(RiskReasons.rain(rain48)); }
    if (rh >= 85) score += 15;
    checks.push(RecommendedChecks.basalShoots());
  }

  else if (id === 'anthracnose') {
    if (month < 4 || month > 7) return { diseaseId: id, namePL: DISEASE_NAME_PL[id], score: 0, level: 'low', confidence: 'extension_rule', reasonsPL: ['Poza sezonem'], recommendedChecksPL: [], dataLimitationsPL: limits, sourceIds: ['VINEO_AppEstimate'] };
    if (rain48 >= 10) { score += 35; reasons.push(RiskReasons.rain(rain48)); }
    if (lw >= 6) score += 15;
    checks.push(RecommendedChecks.basalShoots(), RecommendedChecks.leafSurface());
  }

  else if (id === 'sour_rot') {
    if (month < 8) return { diseaseId: id, namePL: DISEASE_NAME_PL[id], score: 0, level: 'low', confidence: 'extension_rule', reasonsPL: ['Ryzyko od veraison'], recommendedChecksPL: [], dataLimitationsPL: limits, sourceIds: ['VINEO_AppEstimate'] };
    if (rh >= 85) { score += 30; reasons.push(RiskReasons.highRH(rh)); }
    if (rain48 >= 5) score += 20;
    if (temp >= 20 && temp <= 30) score += 15;
    checks.push(RecommendedChecks.clusters(), RecommendedChecks.fruitZone());
  }

  else if (id === 'frost') {
    const minT = w.hourlyForecast.slice(0, 24).reduce((m, h) => Math.min(m, h.tempC), 100);
    const threshold = bbch <= 9 ? -4 : bbch <= 15 ? -2.8 : -2;
    if (minT > 2) score = 0;
    else if (minT > threshold) { score = 40; reasons.push(`Min. temperatura ${minT.toFixed(1)}°C`); }
    else { score = 80; reasons.push(`Min. temperatura ${minT.toFixed(1)}°C — poniżej progu uszkodzeń`); }
    checks.push(RecommendedChecks.budTemperature());
  }

  else if (id === 'water_stress') {
    const avgT = w.hourlyForecast.slice(0, 16).reduce((s, h) => s + h.tempC, 0) / (w.hourlyForecast.slice(0, 16).length || 1);
    if (avgT > 28 && rain48 < 3)       { score = 55; reasons.push('Gorąco i brak opadów'); }
    else if (avgT > 23 && rain48 < 5)  { score = 35; reasons.push('Ciepło, małe opady'); }
    checks.push(RecommendedChecks.soilMoisture());
  }

  else if (id === 'sunburn') {
    const maxT = w.hourlyForecast.slice(0, 16).reduce((m, h) => Math.max(m, h.tempC), -100);
    if (maxT >= 40)      { score = 80; reasons.push(`Max. temperatura ${maxT.toFixed(0)}°C`); }
    else if (maxT >= 35) { score = 50; reasons.push(`Max. temperatura ${maxT.toFixed(0)}°C`); }
    checks.push(RecommendedChecks.clusters());
  }

  // Variety modifier
  const { delta, reasons: varReasons } = varietyModifier(input, id);
  score += delta;
  reasons.push(...varReasons);

  // Treatment modifier
  const daysSince = daysSinceTreatment(input.recentLog, id);
  if (daysSince !== null && daysSince <= 10) {
    const reduction = daysSince <= 5 ? 25 : 15;
    score -= reduction;
    reasons.push(RiskReasons.recentTreatment(daysSince, 'środek ochrony'));
    limits.push(DataLimitations.noTreatmentDetail());
  }

  score = Math.max(0, Math.min(100, Math.round(score)));
  const level: DiseaseRisk['level'] = score >= 65 ? 'high' : score >= 35 ? 'medium' : 'low';

  if (reasons.length === 0) reasons.push('Warunki poniżej progów infekcyjnych dla tej choroby');

  return {
    diseaseId:           id,
    namePL:              DISEASE_NAME_PL[id],
    score,
    level,
    confidence:          'extension_rule',
    reasonsPL:           reasons,
    recommendedChecksPL: checks,
    dataLimitationsPL:   limits,
    sourceIds:           ['Cornell_GrapeExt', 'UCIPM_Grape', 'InHort_PL_2026', 'VINEO_AppEstimate'],
  };
}

// ── Main export ───────────────────────────────────────────────────────────────

export function calculateDiseaseRisk(input: DiseaseRiskInput): DiseaseRisk[] {
  return ALL_DISEASE_IDS
    .map((id) => scoreDisease(id, input))
    .sort((a, b) => {
      if (b.level !== a.level) {
        const ord: Record<string, number> = { high: 3, medium: 2, low: 1 };
        return (ord[b.level] ?? 0) - (ord[a.level] ?? 0);
      }
      return b.score - a.score;
    });
}
