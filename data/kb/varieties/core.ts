/*
VINEO R4 — Core grape varieties knowledge base
Generated for: data/kb/varieties/core.ts
Scope: Poland + Central Europe V1, with Portugal proof-of-concept fields.

Important methodology note:
- This module is an app-grade decision-support dataset, not an official cultivar register.
- GDD ranges are broad app heuristics derived from ripening class, Winkler/GDD and Huglin-style climate suitability concepts, and cultivar literature where available.
- Disease susceptibility uses a 1–9 app scale: 1 = resistant/low risk, 9 = very susceptible/high risk. It is a synthesis of PIWI loci information, cultivar descriptions, bunch morphology and practical CE viticulture sources. It is not a certified trial score.
- For regulatory, planting-rights, appellation or pesticide decisions, use official local registers and professional advice.
*/

export type GrapeColorType = "white" | "red" | "rose" | "table";
export type VarietyCategory = "PIWI" | "classic_vinifera" | "hybrid" | "table";
export type RipeningClass = "very_early" | "early" | "mid_early" | "mid" | "mid_late" | "late" | "very_late";
export type SafetyRating = "very_safe" | "safe" | "marginal" | "risky";
export type RiskRating = "low" | "medium" | "high";
export type MorphologyClass = "loose" | "medium" | "compact";
export type ThicknessClass = "thin" | "medium" | "thick";
export type VigorClass = "low" | "medium" | "high";
export type SourceConfidence = "high" | "medium" | "low";
export type SusceptibilityScore = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

export interface VarietySourceRecord {
  id: string;
  title: string;
  institution: string;
  country: string;
  type: string;
  url: string;
  note: string;
}

export interface CoreGrapeVariety {
  id: string;
  name: string;
  synonyms: string[];
  type: GrapeColorType;
  isPIWI: boolean;
  category: VarietyCategory;
  origin: string;
  registrationYear?: number;
  gddRequired: { min: number; max: number; optimal: number; confidence: SourceConfidence };
  ripeningClass: RipeningClass;
  ripeningSafety_PL_CE: SafetyRating;
  ripeningSafety_PT?: SafetyRating;
  lateSpringFrostRisk: RiskRating;
  heatStressTolerance: RiskRating;
  susceptibility: {
    downyMildew: SusceptibilityScore;
    powderyMildew: SusceptibilityScore;
    botrytis: SusceptibilityScore;
    blackRot: SusceptibilityScore;
    phomopsis: SusceptibilityScore;
    sourRot: SusceptibilityScore;
  };
  resistanceMechanisms: string[];
  bunchStructure: MorphologyClass;
  skinThickness: ThicknessClass;
  vigor: VigorClass;
  wineStyle: string[];
  harvestWindowPL: string;
  harvestWindowPT?: string;
  soilPreference: string[];
  recommendedFor_PL_CE: boolean;
  recommendedFor_PT?: boolean;
  notes: string;
  sourceConfidence: SourceConfidence;
  sources: string[];
}

export const R4_VARIETY_SOURCE_REGISTRY = [

  {
    "id": "VIVC",
    "title": "Vitis International Variety Catalogue",
    "institution": "Julius Kühn-Institut",
    "country": "DE",
    "type": "cultivar-database",
    "url": "https://www.vivc.de/",
    "note": "Primary reference for cultivar names, synonyms, parentage and passport data."
  },
  {
    "id": "JKI_InfoCentre",
    "title": "Information Centre Grapevine and Wine",
    "institution": "Julius Kühn-Institut",
    "country": "DE",
    "type": "cultivar-database",
    "url": "https://www.julius-kuehn.de/en/zr/information-grapevine-and-wine",
    "note": "States that VIVC contains about 23,500 grapevine varieties, wild species and breeding lines."
  },
  // --- obciete do publicznego repozytorium ---
  // Pelna baza liczy 32 wpisow; tu zostaly 2 pierwsze, zeby pokazac
  // ksztalt danych. Typy powyzej opisuja komplet.
] as const satisfies readonly VarietySourceRecord[];

export const R4_CORE_GRAPE_VARIETIES = [

  {
    "id": "regent",
    "name": "Regent",
    "synonyms": [],
    "type": "red",
    "isPIWI": true,
    "category": "PIWI",
    "origin": "Germany; Diana × Chambourcin; JKI/Geilweilerhof breeding",
    "registrationYear": 1997,
    "gddRequired": {
      "min": 950,
      "max": 1250,
      "optimal": 1125,
      "confidence": "medium"
    },
    "ripeningClass": "early",
    "ripeningSafety_PL_CE": "very_safe",
    "ripeningSafety_PT": "safe",
    "lateSpringFrostRisk": "medium",
    "heatStressTolerance": "medium",
    "susceptibility": {
      "downyMildew": 3,
      "powderyMildew": 3,
      "blackRot": 4,
      "phomopsis": 5,
      "botrytis": 6,
      "sourRot": 6
    },
    "resistanceMechanisms": [
      "Ren3 (powdery mildew)",
      "Ren9 (powdery mildew)",
      "Rpv3.1 (downy mildew)"
    ],
    "bunchStructure": "medium",
    "skinThickness": "medium",
    "vigor": "medium",
    "wineStyle": [
      "dry red",
      "rosé",
      "blend component"
    ],
    "harvestWindowPL": "late August – mid September",
    "harvestWindowPT": "not a primary Portugal recommendation; use only for experimental sites",
    "soilPreference": [
      "loam",
      "clay loam",
      "warm well-drained sites"
    ],
    "recommendedFor_PL_CE": true,
    "recommendedFor_PT": false,
    "notes": "Widely cultivated German PIWI; useful in PL/CE for early red wines but still needs monitoring for downy/powdery and Botrytis under humid conditions.",
    "sourceConfidence": "high",
    "sources": [
      "VIVC",
      "JKI_NewVarieties",
      "PIWI",
      "COBORU_WPDO2024"
    ]
  },
  {
    "id": "rondo",
    "name": "Rondo",
    "synonyms": [
      "GM 6494-5"
    ],
    "type": "red",
    "isPIWI": false,
    "category": "hybrid",
    "origin": "Germany/Czechoslovakia; Zarya Severa × St. Laurent",
    "gddRequired": {
      "min": 950,
      "max": 1250,
      "optimal": 1125,
      "confidence": "medium"
    },
    "ripeningClass": "early",
    "ripeningSafety_PL_CE": "very_safe",
    "ripeningSafety_PT": "safe",
    "lateSpringFrostRisk": "medium",
    "heatStressTolerance": "medium",
    "susceptibility": {
      "downyMildew": 4,
      "powderyMildew": 4,
      "blackRot": 5,
      "phomopsis": 5,
      "botrytis": 6,
      "sourRot": 6
    },
    "resistanceMechanisms": [],
    "bunchStructure": "medium",
    "skinThickness": "medium",
    "vigor": "high",
    "wineStyle": [
      "deep-coloured red",
      "rosé",
      "blend"
    ],
    "harvestWindowPL": "late August – mid September",
    "harvestWindowPT": "not a primary Portugal recommendation; use only for experimental sites",
    "soilPreference": [
      "well-drained loam",
      "warmer slopes"
    ],
    "recommendedFor_PL_CE": true,
    "recommendedFor_PT": false,
    "notes": "Very common in Polish small vineyards due to early ripening and colour; disease resistance is moderate, not PIWI-level immunity.",
    "sourceConfidence": "medium",
    "sources": [
      "VIVC",
      "InHort_Catalogue",
      "COBORU_WPDO2024"
    ]
  },
  // --- obciete do publicznego repozytorium ---
  // Pelna baza liczy 129 wpisow; tu zostaly 2 pierwsze, zeby pokazac
  // ksztalt danych. Typy powyzej opisuja komplet.
] as const satisfies readonly CoreGrapeVariety[];

export const R4_VARIETY_CONFIDENCE_NOTES = [

  {
    "id": "gdd_estimation",
    "level": "medium",
    "note": "GDD values are broad app bands derived from ripening class, not plot-specific maturity predictions. They should be used for variety recommendation scoring and explained to users as approximate."
  },
  {
    "id": "susceptibility_scale",
    "level": "medium",
    "note": "The 1–9 susceptibility scores are normalized app scores synthesizing PIWI resistance information, morphology and public cultivar descriptions. They are not official COBORU/Agroscope/Freiburg trial scores unless explicitly sourced."
  },
  // --- obciete do publicznego repozytorium ---
  // Pelna baza liczy 5 wpisow; tu zostaly 2 pierwsze, zeby pokazac
  // ksztalt danych. Typy powyzej opisuja komplet.
] as const;

export function findCoreVarietyById(id: string): CoreGrapeVariety | undefined {
  return R4_CORE_GRAPE_VARIETIES.find((v) => v.id === id);
}

export function searchCoreVarieties(query: string): readonly CoreGrapeVariety[] {
  const q = query.trim().toLowerCase();
  if (!q) return R4_CORE_GRAPE_VARIETIES;
  return R4_CORE_GRAPE_VARIETIES.filter((v) =>
    v.name.toLowerCase().includes(q) || v.synonyms.some((s) => s.toLowerCase().includes(q))
  );
}

export function getRecommendedForPLCE(): readonly CoreGrapeVariety[] {
  return R4_CORE_GRAPE_VARIETIES.filter((v) => v.recommendedFor_PL_CE);
}

export function getRecommendedForPortugalPOC(): readonly CoreGrapeVariety[] {
  return R4_CORE_GRAPE_VARIETIES.filter((v) => v.recommendedFor_PT);
}

export function getPiwiVarieties(): readonly CoreGrapeVariety[] {
  return R4_CORE_GRAPE_VARIETIES.filter((v) => v.isPIWI);
}
