import { VARIETY_WINEMAKING_PROFILES_V1, CORE_GRAPE_VARIETIES } from '../data/kb_v2';
import { estimateBBCH } from './weeklyTasks';

export interface HarvestEstimate {
  variety:        string;
  estimatedFrom:  string;   // date string "DD.MM"
  estimatedTo:    string;
  daysUntilFrom:  number;
  daysUntilTo:    number;
  targetBrix:     string;
  note:           string;
}

// Days from veraison (BBCH 81) to harvest per ripening class
// Based on regional CE data (Agroscope, Weinbauinstitut Freiburg)
const VERAISON_TO_HARVEST: Record<string, [number, number]> = {
  'very-early': [32, 45],
  'early':      [38, 52],
  'mid-early':  [42, 58],
  'mid':        [48, 65],
  'mid-late':   [55, 72],
  'late':       [62, 80],
};

// Approximate veraison date for Poland (~52°N) per ripening class
const VERAISON_DOY: Record<string, number> = {
  'very-early': 210, // ~July 29
  'early':      218, // ~Aug 6
  'mid-early':  225, // ~Aug 13
  'mid':        232, // ~Aug 20
  'mid-late':   240, // ~Aug 28
  'late':       248, // ~Sep 5
};

function dayOfYear(date: Date): number {
  const start = new Date(date.getFullYear(), 0, 0);
  const diff  = date.getTime() - start.getTime();
  return Math.floor(diff / (1000 * 60 * 60 * 24));
}

function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

function formatDate(date: Date): string {
  return date.toLocaleDateString('pl-PL', { day: 'numeric', month: 'short' });
}

export function estimateHarvest(
  varieties: string[],
  bbchOverride?: number | null,
  lat = 52
): HarvestEstimate[] {
  const now  = new Date();
  const doy  = dayOfYear(now);
  const bbch = bbchOverride ?? estimateBBCH(now.getMonth() + 1, now.getDate());

  // Latitude adjustment: each 0.5° north ≈ 2-3 days later
  const latAdj = Math.round((lat - 52) * -2.5); // negative for south (earlier)

  return varieties
    .map((name) => {
      const profile = CORE_GRAPE_VARIETIES.find(
        (v) => v.name.toLowerCase() === name.trim().toLowerCase()
      );
      if (!profile) return null;

      const ripening  = profile.ripening;
      const [dMin, dMax] = VERAISON_TO_HARVEST[ripening] ?? [45, 65];
      const verDOY = VERAISON_DOY[ripening] ?? 228;

      const wineProfile = (VARIETY_WINEMAKING_PROFILES_V1 as any[]).find(
        (w) => w.variety?.toLowerCase() === name.toLowerCase()
      );
      const targetBrix = wineProfile
        ? `${wineProfile.harvest.brixMin}–${wineProfile.harvest.brixMax}°Brix`
        : '18–24°Brix';

      let harvestFromDOY: number;
      let harvestToDOY: number;

      if (bbch >= 81) {
        // Already at/past veraison — count from now
        harvestFromDOY = doy + dMin - 10 + latAdj;
        harvestToDOY   = doy + dMax - 5  + latAdj;
      } else {
        // Before veraison — count from estimated veraison
        harvestFromDOY = verDOY + dMin + latAdj;
        harvestToDOY   = verDOY + dMax + latAdj;
      }

      const yearBase = new Date(now.getFullYear(), 0, 0);
      const fromDate = addDays(yearBase, harvestFromDOY);
      const toDate   = addDays(yearBase, harvestToDOY);
      const daysFrom = Math.max(0, Math.round((fromDate.getTime() - now.getTime()) / 86400000));
      const daysTo   = Math.max(0, Math.round((toDate.getTime()   - now.getTime()) / 86400000));

      let note = '';
      if (daysFrom <= 0 && daysTo <= 0) {
        note = 'Możliwe opóźnienie lub zbory już odbyły się';
      } else if (daysFrom <= 0) {
        note = 'Aktywny okres zbiorów — monitoruj Brix i kwasowość';
      } else if (daysFrom <= 14) {
        note = 'Zbliżający się termin — sprawdzaj dojrzałość co kilka dni';
      } else if (bbch >= 77) {
        note = 'Zawiązywanie gronów — Brix rośnie od veraison';
      }

      return {
        variety:       name,
        estimatedFrom: formatDate(fromDate),
        estimatedTo:   formatDate(toDate),
        daysUntilFrom: daysFrom,
        daysUntilTo:   daysTo,
        targetBrix,
        note,
      } as HarvestEstimate;
    })
    .filter((x): x is HarvestEstimate => x !== null);
}
