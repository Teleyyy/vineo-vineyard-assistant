/**
 * VINEO — Soil profile interpretation (A2)
 * Derives texture class, water retention, drought sensitivity from raw values.
 */

interface SoilInputs {
  phH2O?:            number;
  clayPct?:          number;
  sandPct?:          number;
  siltPct?:          number;
  organicCarbonGKg?: number;
}

interface SoilInterpretation {
  textureClass?:        string;
  waterRetentionClass?: "low" | "medium" | "high";
  droughtSensitivity?:  "low" | "medium" | "high";
  drainageRisk?:        "low" | "medium" | "high";
}

/** USDA texture triangle classification (simplified) */
function classifyTexture(sand: number, silt: number, clay: number): string {
  const total = sand + silt + clay;
  if (Math.abs(total - 100) > 5) return "Unknown";
  const s = (sand / total) * 100;
  const si = (silt / total) * 100;
  const c = (clay / total) * 100;

  if (c >= 40)                        return "Clay";
  if (c >= 27 && s <= 45)             return "Clay loam";
  if (c >= 20 && s > 45)              return "Sandy clay loam";
  if (si >= 50 && c >= 12)            return "Silt loam";
  if (si >= 80 && c < 12)             return "Silt";
  if (s >= 70 && c < 15)              return "Sandy loam";
  if (s >= 85)                        return "Sand";
  return "Loam";
}

export function interpretSoilProfile(inputs: SoilInputs): SoilInterpretation {
  const { clayPct, sandPct, siltPct } = inputs;

  if (clayPct == null || sandPct == null || siltPct == null) {
    return {};
  }

  const textureClass = classifyTexture(sandPct, siltPct, clayPct);

  const waterRetentionClass: "low" | "medium" | "high" =
    clayPct >= 30 ? "high" :
    clayPct >= 15 ? "medium" : "low";

  const droughtSensitivity: "low" | "medium" | "high" =
    sandPct >= 60 ? "high" :
    clayPct >= 30 ? "low" : "medium";

  const drainageRisk: "low" | "medium" | "high" =
    clayPct >= 40 ? "high" :
    clayPct >= 25 ? "medium" : "low";

  return { textureClass, waterRetentionClass, droughtSensitivity, drainageRisk };
}
