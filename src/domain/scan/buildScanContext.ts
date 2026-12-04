/**
 * VINEO — Scan context builder (A6)
 * Assembles all available data for injecting into AI scan prompt.
 */

import { DiseaseRisk }          from '../../types/disease';
import { MergedSoilProfile }    from '../../types/soil';
import { VirtualWeatherStation } from '../../types/weather';

export interface ScanContextInput {
  varieties:           { name: string; isPIWI?: boolean; plantingYear?: number }[];
  location:            string;
  bbch:                number;
  month:               number;
  weatherStation?:     VirtualWeatherStation;
  soilProfile?:        MergedSoilProfile;
  diseaseRisks?:       DiseaseRisk[];
  recentTreatments?:   string[];   // last 14 days
  recentObservations?: string[];   // last 14 days
  vineAges?:           string[];   // "Regent: 6 years"
}

export interface BuiltScanContext {
  contextText:      string;   // compact plain-text for prompt injection
  contextKeys:      string[]; // which data was available (for UI "context used")
  criticalDiseases: string[]; // disease IDs with score >= 50 (highest priority for AI)
}

export function buildScanContext(input: ScanContextInput): BuiltScanContext {
  const lines: string[]     = [];
  const contextKeys: string[] = [];
  const criticalDiseases: string[] = [];

  // Varieties
  if (input.varieties.length) {
    const piwiList = input.varieties.filter((v) => v.isPIWI).map((v) => v.name);
    const classicList = input.varieties.filter((v) => !v.isPIWI).map((v) => v.name);
    lines.push(`Odmiany: ${input.varieties.map((v) => v.name).join(', ')}`
      + (piwiList.length ? ` (PIWI: ${piwiList.join(', ')})` : ''));
    contextKeys.push('varieties');
  }

  // Vine ages
  if (input.vineAges?.length) {
    lines.push(`Wiek winorośli: ${input.vineAges.join('; ')}`);
    contextKeys.push('vine_ages');
  }

  // Location & season
  lines.push(`Lokalizacja: ${input.location || 'nieokreślona'}`);
  lines.push(`BBCH: ${input.bbch} | Miesiąc: ${input.month}`);
  contextKeys.push('bbch', 'location');

  // Weather
  if (input.weatherStation) {
    const w = input.weatherStation;
    lines.push(
      `Pogoda: ${w.current.tempC}°C, wilg. ${w.current.relativeHumidityPct ?? '?'}%, ` +
      `wiatr ${w.current.windSpeedKmh ?? '?'} km/h, opady ${(w.current.rainMm ?? 0).toFixed(1)} mm/h`
    );
    lines.push(`Wilgotność liści (szacunek): ${w.derived.estimatedLeafWetnessHours}h`);
    contextKeys.push('weather');
  }

  // Soil
  if (input.soilProfile) {
    const s = input.soilProfile;
    const parts: string[] = [];
    if (s.textureClass)  parts.push(`tekstura: ${s.textureClass}`);
    if (s.phH2O != null) parts.push(`pH: ${s.phH2O.toFixed(1)}`);
    if (s.clayPct != null) parts.push(`glina: ${s.clayPct.toFixed(0)}%`);
    if (parts.length) {
      lines.push(`Gleba (${s.sourceLabel}): ${parts.join(', ')}`);
      contextKeys.push('soil');
    }
  }

  // Disease pressure
  if (input.diseaseRisks?.length) {
    const relevant = input.diseaseRisks.filter((d) => d.score >= 30);
    if (relevant.length) {
      lines.push('Presja chorób:');
      for (const d of relevant) {
        lines.push(`  • ${d.namePL}: ${d.level === 'high' ? 'WYSOKIE' : d.level === 'medium' ? 'ŚREDNIE' : 'NISKIE'} (${d.score}/100)`);
        if (d.score >= 50) criticalDiseases.push(d.diseaseId);
      }
      contextKeys.push('disease_pressure');
    }
  }

  // Recent treatments
  if (input.recentTreatments?.length) {
    lines.push(`Ostatnie zabiegi (14 dni): ${input.recentTreatments.slice(0, 3).join('; ')}`);
    contextKeys.push('recent_treatments');
  }

  // Recent observations
  if (input.recentObservations?.length) {
    lines.push(`Ostatnie obserwacje: ${input.recentObservations.slice(0, 2).join('; ')}`);
    contextKeys.push('recent_observations');
  }

  return {
    contextText:      lines.join('\n'),
    contextKeys,
    criticalDiseases,
  };
}
