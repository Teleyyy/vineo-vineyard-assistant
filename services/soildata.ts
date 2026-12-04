import { SoilData } from '../types';
import {
  classifyUSDATexture,
  SOIL_TEXTURE_INTERPRETATION,
  SOIL_PH_INTERPRETATION,
  ORGANIC_CARBON_GKG_INTERPRETATION,
  CLAY_PERCENT_INTERPRETATION,
} from '../data/soilKB';

export async function fetchSoilData(lat: number, lon: number): Promise<Partial<SoilData>> {
  const props = ['phh2o', 'clay', 'sand', 'silt', 'ocd'];
  const depths = ['0-5cm', '5-15cm'];
  const params = [
    ...props.map((p) => `property=${p}`),
    ...depths.map((d) => `depth=${d}`),
    'value=mean',
  ].join('&');

  const url = `https://rest.isric.org/soilgrids/v2.0/properties/query?lon=${lon}&lat=${lat}&${params}`;
  const res = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`SoilGrids error: ${res.status}`);
  const data = await res.json();

  const extract = (propName: string): number | null => {
    try {
      const prop = data.properties.layers.find((l: any) => l.name === propName);
      const depth = prop?.depths?.find((d: any) => d.label === '0-5cm');
      const raw = depth?.values?.mean;
      if (raw == null) return null;
      if (propName === 'phh2o') return raw / 10;
      if (propName === 'ocd') return raw / 10;
      return raw / 10;
    } catch {
      return null;
    }
  };

  return {
    ph: extract('phh2o'),
    clay: extract('clay'),
    sand: extract('sand'),
    silt: extract('silt'),
    organicCarbon: extract('ocd'),
  };
}

export async function fetchElevation(lat: number, lon: number): Promise<number | null> {
  try {
    const url = `https://api.opentopodata.org/v1/srtm30m?locations=${lat},${lon}`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const data = await res.json();
    return data.results?.[0]?.elevation ?? null;
  } catch {
    return null;
  }
}

// ── KB-powered interpretation functions ──────────────────────────────────────

export function interpretSoilTexture(clay: number | null, sand: number | null, silt: number | null): string {
  if (clay == null || sand == null || silt == null) return 'Unknown';
  try {
    // Normalise to sum 100
    const total = clay + sand + silt;
    const nc = (clay / total) * 100;
    const ns = (sand / total) * 100;
    const nsi = (silt / total) * 100;
    return classifyUSDATexture(ns, nsi, nc);
  } catch {
    return 'Unknown';
  }
}

export function interpretWaterRetention(clay: number | null, sand: number | null, silt: number | null): string {
  const texture = interpretSoilTexture(clay, sand, silt);
  if (texture === 'Unknown') {
    // Fallback to simple clay-based estimate
    if (clay == null) return 'Unknown';
    const row = CLAY_PERCENT_INTERPRETATION.find((r) => clay >= r.min && clay < r.max);
    return row?.waterRetention ?? 'Unknown';
  }
  const interp = SOIL_TEXTURE_INTERPRETATION[texture as keyof typeof SOIL_TEXTURE_INTERPRETATION];
  return interp ? capitalize(interp.waterRetention.replace('-', ' to ')) : 'Unknown';
}

export function interpretDroughtSensitivity(clay: number | null, sand: number | null, silt: number | null): string {
  const texture = interpretSoilTexture(clay, sand, silt);
  if (texture === 'Unknown') {
    if (clay == null || sand == null) return 'Unknown';
    if (sand > 60) return 'High';
    if (clay > 35) return 'Low';
    return 'Medium';
  }
  const interp = SOIL_TEXTURE_INTERPRETATION[texture as keyof typeof SOIL_TEXTURE_INTERPRETATION];
  return interp ? capitalize(interp.droughtRisk.replace('-', ' to ')) : 'Unknown';
}

export function interpretPH(ph: number | null): { label: string; risk: string; interpretation: string } | null {
  if (ph == null) return null;
  const entry = SOIL_PH_INTERPRETATION.find((r) => ph >= r.min && ph < r.max);
  if (!entry) return null;
  return { label: entry.label, risk: entry.appRisk, interpretation: entry.interpretation };
}

export function interpretOrganicCarbon(oc: number | null): { label: string; implication: string } | null {
  if (oc == null) return null;
  const entry = ORGANIC_CARBON_GKG_INTERPRETATION.find((r) => oc >= r.min && oc < r.max);
  return entry ? { label: entry.label, implication: entry.implication } : null;
}

export function getSoilVineyardImplications(clay: number | null, sand: number | null, silt: number | null): string[] {
  const texture = interpretSoilTexture(clay, sand, silt);
  if (texture === 'Unknown') return [];
  const interp = SOIL_TEXTURE_INTERPRETATION[texture as keyof typeof SOIL_TEXTURE_INTERPRETATION];
  return interp?.vineyardImplications ?? [];
}

export function getSoilWineStyleNote(clay: number | null, sand: number | null, silt: number | null): string | null {
  const texture = interpretSoilTexture(clay, sand, silt);
  if (texture === 'Unknown') return null;
  const interp = SOIL_TEXTURE_INTERPRETATION[texture as keyof typeof SOIL_TEXTURE_INTERPRETATION];
  return interp?.wineStyleHeuristic ?? null;
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
