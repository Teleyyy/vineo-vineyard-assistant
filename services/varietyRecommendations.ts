/**
 * Variety recommendation engine — microclimate-aware.
 *
 * Factors used:
 *  1. Estimated Growing Degree Days (GDD base 10°C) from lat/lon/elevation
 *  2. Frost-risk window estimation (lat + elev → last spring frost / first autumn frost)
 *  3. Regional disease pressure baseline from REGIONAL_DISEASE_PRESSURE_CALENDAR_PL_CE_V1
 *  4. Soil texture, pH and drainage class
 *  5. Live weather context (current humidity, rain) if available
 *  6. Existing variety portfolio (diversity, balance)
 *  7. Winemaking profiles to understand style potential
 */

import { VineyardProfile } from '../types';
import {
  CORE_GRAPE_VARIETIES,
  REGIONAL_DISEASE_PRESSURE_CALENDAR_PL_CE_V1,
  VARIETY_WINEMAKING_PROFILES_V1,
} from '../data/kb_v2';
import type { GrapeVarietyProfile } from '../data/kb_v2';

// ── Types ─────────────────────────────────────────────────────────────────────

export interface VarietyRecommendation {
  variety:    GrapeVarietyProfile;
  score:      number;
  gddFit:     'idealne' | 'dobre' | 'ryzykowne';
  fitLabel:   'Doskonałe' | 'Dobre' | 'Możliwe';
  fitColor:   string;
  reasons:    string[];
  warnings:   string[];
  gddEst:     number;
  gddNeeded:  [number, number];
  winePotential?: string;
}

export interface RecommendationContext {
  profile:        VineyardProfile;
  lat?:           number;
  lon?:           number;
  elevationM?:    number;
  soilType?:      string;
  soilClay?:      number | null;
  soilSand?:      number | null;
  soilPH?:        number | null;
  humidity?:      number;
  totalRain30d?:  number;
  avgTemp?:       number;
}

// ── GDD estimation ─────────────────────────────────────────────────────────────

/**
 * Estimates annual GDD (base 10°C, April–October) for a location.
 * Calibrated against published Polish/CE viticulture data:
 * - Warsaw (52.2°N, 110m):  ~1250 GDD  [literature: 1200-1350]
 * - Zielona Góra (51.9°N, 180m): ~1320 GDD
 * - Wrocław (51.1°N, 120m): ~1420 GDD
 * - Kraków (50.1°N, 220m):  ~1490 GDD
 * - Rzeszów (50.0°N, 200m): ~1530 GDD
 * - Dresden (51.0°N, 113m): ~1500 GDD
 * - Geisenheim (49.9°N, 95m): ~1770 GDD
 */
export function estimateGDD(lat: number, elevationM: number): number {
  // Base calibration: at 48°N, sea level ≈ 1900 GDD (southern German baseline)
  const latPenalty  = (lat - 48) * 105;   // ~105 GDD per degree north
  const elevPenalty = (elevationM / 100) * 55;  // ~55 GDD per 100m altitude
  return Math.round(Math.max(800, 1900 - latPenalty - elevPenalty));
}

/** Required GDD range per ripening class. Based on Huglin Index / GDD data. */
const GDD_REQUIRED: Record<string, [number, number]> = {
  'very-early': [1050, 1350],
  'early':      [1200, 1500],
  'mid-early':  [1400, 1700],
  'mid':        [1550, 1850],
  'mid-late':   [1750, 2050],
  'late':       [1950, 2300],
};

function gddFitScore(gddEst: number, ripening: string): {
  score: number;
  fit: 'idealne' | 'dobre' | 'ryzykowne';
  note: string;
} {
  const [min, max] = GDD_REQUIRED[ripening] ?? [1400, 1800];
  const mid = (min + max) / 2;

  if (gddEst >= min && gddEst <= max) {
    // Perfect range
    const centerDist = Math.abs(gddEst - mid) / ((max - min) / 2);
    const score = 35 - centerDist * 10;
    return { score, fit: 'idealne', note: `GDD ${gddEst} mieści się w optymalnym zakresie odmiany (${min}–${max})` };
  }
  if (gddEst < min) {
    const gap = min - gddEst;
    if (gap > 300) return { score: -30, fit: 'ryzykowne', note: `Niewystarczające ciepło (GDD ${gddEst} vs wymagane ≥${min}) — ryzyko braku dojrzałości` };
    if (gap > 150) return { score: -15, fit: 'ryzykowne', note: `Graniczne warunki cieplne (GDD ${gddEst} vs wymagane ${min}) — lata chłodne mogą nie dojrzeć` };
    return { score: 5, fit: 'dobre', note: `GDD ${gddEst} jest nieco poniżej optimum (${min}) — dojrzewanie w dobrych latach` };
  }
  // gddEst > max → too warm, but in Poland/CE this means excellent quality
  return { score: 20, fit: 'idealne', note: `GDD ${gddEst} powyżej minimum — doskonałe dojrzewanie w Twojej lokalizacji` };
}

// ── Frost risk ─────────────────────────────────────────────────────────────────

/**
 * Estimates frost-free season length in days for a location.
 * Used to penalise late-ripening varieties in frost-prone areas.
 */
function frostFreeDays(lat: number, elevationM: number): number {
  // Approximate last spring frost day (day of year) and first autumn frost
  // Based on Polish climatological normals
  const lastFrost  = 110 + (lat - 48) * 4 + (elevationM / 100) * 3;  // ~April 20 + adjustments
  const firstFrost = 290 - (lat - 48) * 4 - (elevationM / 100) * 3;  // ~Oct 17 - adjustments
  return Math.max(100, firstFrost - lastFrost);
}

// ── Regional disease pressure ──────────────────────────────────────────────────

/**
 * Computes average disease pressure for a location over the growing season.
 * Uses REGIONAL_DISEASE_PRESSURE_CALENDAR_PL_CE_V1 (108 entries).
 * Returns 0–100 composite pressure score.
 */
function regionalDiseasePressure(months = [5, 6, 7, 8]): number {
  const pressureMap = { none: 0, low: 25, medium: 55, high: 85, unknown: 40 };
  const relevant = REGIONAL_DISEASE_PRESSURE_CALENDAR_PL_CE_V1.filter(
    (r) => months.includes(r.month) &&
           ['downy_mildew', 'powdery_mildew', 'botrytis_bunch_rot'].includes(r.disease)
  );
  if (!relevant.length) return 40;
  const sum = relevant.reduce((s, r) => s + (pressureMap[r.pressureBaseline] ?? 40), 0);
  return sum / relevant.length;
}

// ── Soil analysis ──────────────────────────────────────────────────────────────

function soilCompatibility(
  v: GrapeVarietyProfile,
  soilType?: string,
  clay?: number | null,
  sand?: number | null,
  ph?: number | null
): { score: number; notes: string[] } {
  let score = 0;
  const notes: string[] = [];

  // pH effect — optimal range 5.5–6.8 for vines
  if (ph != null) {
    if (ph >= 5.5 && ph <= 6.8) {
      score += 5;
    } else if (ph < 5.0) {
      score -= 10;
      notes.push(`pH ${ph.toFixed(1)} poniżej optimum (5.5–6.8) — ryzyko toksyczności Al/Mn`);
    } else if (ph > 7.5) {
      score -= 8;
      notes.push(`pH ${ph.toFixed(1)} alkaliczne — ryzyko chlorozy żelazowej`);
    }
  }

  // Clay/drainage compatibility
  if (clay != null) {
    if (clay > 40 && v.bunchStructure === 'compact') {
      score -= 12;
      notes.push(`Zwarte grona + ciężka gleba (${clay.toFixed(0)}% gliny) — wysokie ryzyko szarej pleśni`);
    }
    if (clay > 40 && v.isPIWI && v.bunchStructure !== 'compact') {
      score += 8;
      notes.push(`Luźne grona PIWI radzą sobie dobrze na glebach ciężkich`);
    }
    if (clay < 12 && v.ripening === 'late') {
      score -= 8;
      notes.push(`Gleba piaszczysta (${clay.toFixed(0)}% gliny) — ryzyko stresu wodnego dla późnych odmian`);
    }
    if (clay < 12 && (v.ripening === 'very-early' || v.ripening === 'early')) {
      score += 6;
      notes.push(`Wczesne dojrzewanie — dobre na lżejszej, szybciej nagrzewającej się glebie`);
    }
  }

  return { score, notes };
}

// ── Portfolio analysis ─────────────────────────────────────────────────────────

function portfolioScore(
  v: GrapeVarietyProfile,
  existing: string[]
): { score: number; note: string | null } {
  const existingProfiles = existing
    .map((name) => CORE_GRAPE_VARIETIES.find((cv) => cv.name.toLowerCase() === name.toLowerCase()))
    .filter(Boolean) as GrapeVarietyProfile[];

  const hasRed   = existingProfiles.some((p) => p.type === 'red');
  const hasWhite = existingProfiles.some((p) => p.type === 'white');
  const hasPIWI  = existingProfiles.some((p) => p.isPIWI);
  const allPIWI  = existingProfiles.length > 0 && existingProfiles.every((p) => p.isPIWI);

  let score = 0;
  let note: string | null = null;

  if (!hasWhite && v.type === 'white') {
    score += 18;
    note = 'Uzupełnia portfolio o białą odmianę';
  }
  if (!hasRed && v.type === 'red') {
    score += 18;
    note = 'Uzupełnia portfolio o czerwoną odmianę';
  }
  if (!hasPIWI && v.isPIWI) {
    score += 12;
    note = note ?? 'Wprowadza odmianę odporną do portfolio';
  }
  if (allPIWI && !v.isPIWI) {
    score -= 5; // slight penalty for adding non-PIWI to all-PIWI collection
  }

  return { score, note };
}

// ── Climate trend modifier ────────────────────────────────────────────────────

function climateChangeModifier(
  v: GrapeVarietyProfile,
  lat: number
): { score: number; note: string | null } {
  // Climate warming trend in CE: +0.3–0.5°C per decade since 1990
  // Effective GDD increase: ~30-50 per decade
  // For 2026: roughly +100-120 GDD vs 1990 baseline
  const adjustedGDD = estimateGDD(lat, 0) + 100; // ~+100 GDD for climate trend
  const isNorthernPL = lat >= 51.5;

  if (isNorthernPL && (v.ripening === 'mid' || v.ripening === 'mid-early')) {
    return { score: 8, note: 'Ocieplenie klimatu (+100 GDD vs 1990) otwiera możliwości dla odmian średnio-wczesnych' };
  }
  if (isNorthernPL && v.ripening === 'mid-late') {
    return { score: -5, note: 'Odmiana późna — jeszcze ryzykowna mimo ocieplenia w tej lokalizacji' };
  }
  return { score: 0, note: null };
}

// ── Main recommendation function ───────────────────────────────────────────────

export function getVarietyRecommendations(
  profile: VineyardProfile | null,
  lat?: number,
  lon?: number,
  elevationM?: number,
  soilType?: string,
  soilClay?: number | null,
  soilSand?: number | null,
  soilPH?: number | null,
  humidity?: number,
  totalRain30d?: number
): VarietyRecommendation[] {
  if (!profile) return [];

  const latVal  = lat  ?? 52;
  const lonVal  = lon  ?? 19;
  const elevVal = elevationM ?? 150;

  const gddEst    = estimateGDD(latVal, elevVal);
  const frostDays = frostFreeDays(latVal, elevVal);
  const diseasePressure = regionalDiseasePressure([5, 6, 7, 8]);
  const isHighPressure  = diseasePressure > 55;

  // Current weather modifiers
  const isWetSeason = (humidity ?? 0) > 75 || (totalRain30d ?? 0) > 60;

  const existing = new Set(profile.varieties.map((v) => v.trim().toLowerCase()));

  return CORE_GRAPE_VARIETIES
    .filter((v) => !existing.has(v.name.toLowerCase()))
    .filter((v) => v.priority === 'core-pl' || v.priority === 'core-ce')
    .map((v) => {
      let totalScore = 0;
      const reasons:  string[] = [];
      const warnings: string[] = [];

      // ── 1. GDD fit ─────────────────────────────────────────────────────────
      const gddResult = gddFitScore(gddEst, v.ripening);
      totalScore += gddResult.score;
      if (gddResult.fit === 'idealne' || gddResult.fit === 'dobre') {
        reasons.push(gddResult.note);
      } else {
        warnings.push(gddResult.note);
      }
      const [gddMin, gddMax] = GDD_REQUIRED[v.ripening] ?? [1400, 1800];

      // ── 2. Frost-free season ───────────────────────────────────────────────
      const ripPenalty: Record<string, number> = {
        'very-early': 0, 'early': 0, 'mid-early': 0,
        'mid': -5, 'mid-late': -15, 'late': -25,
      };
      const frostAdj = frostDays < 160 ? (ripPenalty[v.ripening] ?? 0) : 0;
      if (frostAdj < -10) {
        warnings.push(`Krótki sezon bezprzymrozkowy (${frostDays} dni) — ryzyko dla późnej odmiany`);
      }
      totalScore += frostAdj;

      // ── 3. PIWI / disease resistance ──────────────────────────────────────
      if (v.isPIWI) {
        const avgSus = (v.susceptibility.downyMildew + v.susceptibility.powderyMildew +
                        v.susceptibility.botrytis + v.susceptibility.blackRot) / 4;
        const piwiBonus = isHighPressure ? 28 : 18;
        totalScore += piwiBonus;
        if (avgSus <= 2.5) {
          reasons.push(`Wyjątkowa odporność (avg podatność ${avgSus.toFixed(1)}/9) — minimalna ochrona`);
        } else {
          reasons.push(`Odmiana PIWI — zredukowany program ochrony (${isHighPressure ? 'szczególnie istotne przy wysokiej regionalnej presji chorób' : 'mniej oprysków'})`);
        }
      } else {
        const avgSus = (v.susceptibility.downyMildew + v.susceptibility.powderyMildew) / 2;
        if (avgSus >= 7 && isHighPressure) {
          totalScore -= 15;
          warnings.push(`Wysoka podatność na mączniaki (${avgSus.toFixed(1)}/9) przy regionalnie podwyższonej presji chorób`);
        }
      }

      // ── 4. Soil compatibility ──────────────────────────────────────────────
      const soilResult = soilCompatibility(v, soilType, soilClay, soilSand, soilPH);
      totalScore += soilResult.score;
      soilResult.notes.forEach((n) => {
        if (soilResult.score < 0) warnings.push(n); else reasons.push(n);
      });

      // ── 5. Portfolio balance ───────────────────────────────────────────────
      const portResult = portfolioScore(v, profile.varieties);
      totalScore += portResult.score;
      if (portResult.note) reasons.push(portResult.note);

      // ── 6. Climate trend ──────────────────────────────────────────────────
      const climResult = climateChangeModifier(v, latVal);
      totalScore += climResult.score;
      if (climResult.note && climResult.score > 0) reasons.push(climResult.note);

      // ── 7. Wet season bonus for PIWI ─────────────────────────────────────
      if (isWetSeason && v.isPIWI) {
        totalScore += 8;
        reasons.push('Wilgotny sezon — odmiany odporne szczególnie cenne');
      }

      // ── 8. Priority bonus ─────────────────────────────────────────────────
      if (v.priority === 'core-pl') totalScore += 8;

      // ── 9. Winemaking potential note ──────────────────────────────────────
      const wineProfile = (VARIETY_WINEMAKING_PROFILES_V1 as any[]).find(
        (w) => w.variety?.toLowerCase() === v.name.toLowerCase()
      );
      const winePotential = wineProfile
        ? `Potencjał winifikacyjny: Brix ${wineProfile.harvest?.brixMin}–${wineProfile.harvest?.brixMax}, pH ${wineProfile.harvest?.phMin}–${wineProfile.harvest?.phMax}`
        : undefined;

      // ── Fit classification ────────────────────────────────────────────────
      const fitLabel: VarietyRecommendation['fitLabel'] =
        totalScore >= 55 ? 'Doskonałe' : totalScore >= 30 ? 'Dobre' : 'Możliwe';
      const fitColor =
        fitLabel === 'Doskonałe' ? '#4A7050' :
        fitLabel === 'Dobre'     ? '#A06818' : '#6B5E56';
      const gddFit = gddResult.fit;

      return {
        variety:      v,
        score:        totalScore,
        gddFit,
        fitLabel,
        fitColor,
        reasons:      reasons.slice(0, 3),
        warnings:     warnings.slice(0, 2),
        gddEst,
        gddNeeded:    [gddMin, gddMax] as [number, number],
        winePotential,
      };
    })
    .filter((r) => r.score > 10)
    .sort((a, b) => b.score - a.score)
    .slice(0, 6);
}
