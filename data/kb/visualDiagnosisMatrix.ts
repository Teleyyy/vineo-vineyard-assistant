/**
 * VINEO R2 — Visual Diagnosis Matrix
 *
 * Production-candidate research module for data/kb/visualDiagnosisMatrix.ts.
 * Scope: AI-assisted visual triage for grapevine scans in small vineyards.
 *
 * Critical product rule:
 * This matrix is NOT a diagnostic authority. It constrains model reasoning by plant part,
 * BBCH window and symptom context, then forces uncertainty, follow-up photos and lab/expert
 * confirmation where visual diagnosis is insufficient.
 */

export type PlantPart =
  | "leaf_top"
  | "leaf_bottom"
  | "cluster"
  | "shoot"
  | "cane"
  | "trunk"
  | "whole_canopy";

export type IssueId =
  | "downy_mildew"
  | "powdery_mildew"
  | "botrytis_bunch_rot"
  | "black_rot"
  | "phomopsis_cane_leaf_spot"
  | "anthracnose"
  | "esca_gtd"
  | "eutypa_dieback"
  | "botryosphaeria_dieback"
  | "leafroll_virus_like"
  | "flavescence_doree_like"
  | "bois_noir_like"
  | "fanleaf_like"
  | "nitrogen_deficiency"
  | "potassium_deficiency"
  | "magnesium_deficiency"
  | "iron_chlorosis"
  | "zinc_deficiency"
  | "boron_deficiency"
  | "water_stress"
  | "sunburn_heat_damage"
  | "frost_injury"
  | "hail_injury"
  | "herbicide_injury"
  | "mite_damage_erineum_or_rust"
  | "sulfur_or_dust_residue"
  | "pesticide_residue"
  | "mechanical_damage"
  | "sour_rot"
  | "healthy"
  | "unknown_not_supported"
  | "winter_injury_like"
  | "trunk_disease_like"
  | "nutrient_deficiency_like"
  | "virus_or_phytoplasma_like_symptoms"
  | "nutrient_exact_cause"
  | "sour_rot_microbiology"
  | "botrytis_species_confirmation"
  | "trunk_pathogen_species"
  | "crown_gall_exact_cause";

export interface R2SourceRecord {
  id: string;
  title: string;
  institution: string;
  sourceType: string;
  region: string;
  reliability: "very_high" | "high" | "medium_high" | "medium" | "low";
  url: string;
  notes: string;
}

export interface VisualConfounderShort {
  issueA: IssueId | string;
  issueB: IssueId | string;
  distinguishingFeature: string;
}

export interface VisualDiagnosisMatrixEntry {
  plantPart: PlantPart;
  bbchRange: readonly [number, number];
  phenologyWindowId:
    | "dormant_budburst"
    | "early_shoot_growth"
    | "inflorescences_visible"
    | "flowering"
    | "fruit_set_pea_size"
    | "bunch_closure_veraison_start"
    | "ripening_harvest"
    | "post_harvest_leaf_fall";
  likelyIssues: readonly IssueId[];
  lessLikely: readonly IssueId[];
  impossibleOrVeryRare: readonly IssueId[];
  requiredFollowUp: {
    plantPart: PlantPart;
    reason: string;
  } | null;
  visualConfounders: readonly VisualConfounderShort[];
  cannotConcludeVisually: readonly IssueId[];
  appInstruction: string;
  sources: readonly string[];
}

export const R2_SOURCE_REGISTRY = [

  {
    "id": "CornellDownyMildew",
    "title": "Grapevine Downy Mildew (Plasmopara viticola) Fruit Fact Sheet",
    "institution": "Cornell Integrated Pest Management",
    "sourceType": "extension_fact_sheet",
    "region": "US-NY / general temperate viticulture",
    "reliability": "high",
    "url": "https://cals.cornell.edu/integrated-pest-management/grapevine-downy-mildew-plasmopara-viticola-fruit-fact-sheet",
    "notes": "Oil spots on leaf upper surface; white downy sporulation on leaf underside under humid conditions; shoots/clusters can be affected."
  },
  {
    "id": "UCIPMPowderyMildew",
    "title": "Powdery Mildew / Grape / Agriculture",
    "institution": "University of California IPM",
    "sourceType": "extension_ipm",
    "region": "California / general viticulture",
    "reliability": "high",
    "url": "https://ipm.ucanr.edu/agriculture/grape/powdery-mildew/",
    "notes": "Chlorotic spots, white webby/powdery mycelium on leaves, rachises and berries; black/brown web scarring on mature fruit."
  },
  // --- obciete do publicznego repozytorium ---
  // Pelna baza liczy 28 wpisow; tu zostaly 2 pierwsze, zeby pokazac
  // ksztalt danych. Typy powyzej opisuja komplet.
] as const satisfies readonly R2SourceRecord[];

export const R2_VISUAL_DIAGNOSIS_MATRIX = [

  {
    "plantPart": "leaf_top",
    "bbchRange": [
      0,
      9
    ],
    "phenologyWindowId": "dormant_budburst",
    "likelyIssues": [
      "frost_injury",
      "herbicide_injury",
      "unknown_not_supported"
    ],
    "lessLikely": [
      "downy_mildew",
      "powdery_mildew",
      "phomopsis_cane_leaf_spot",
      "mite_damage_erineum_or_rust"
    ],
    "impossibleOrVeryRare": [
      "botrytis_bunch_rot",
      "sour_rot",
      "black_rot"
    ],
    "requiredFollowUp": {
      "plantPart": "shoot",
      "reason": "If only very young tissue is visible, inspect buds and shoot tips for frost, herbicide distortion or early mechanical damage."
    },
    "visualConfounders": [
      {
        "issueA": "downy_mildew",
        "issueB": "magnesium_deficiency",
        "distinguishingFeature": "Downy mildew usually has oil spots and white sporulation on leaf underside after humid nights; Mg deficiency is more symmetric interveinal chlorosis on older leaves without pathogen growth."
      },
      {
        "issueA": "powdery_mildew",
        "issueB": "sulfur_or_dust_residue",
        "distinguishingFeature": "Powdery mildew is associated with chlorotic or scarred tissue and can spread on young tissue; residue wipes/smears differently and follows spray/dust exposure."
      },
      {
        "issueA": "black_rot",
        "issueB": "sunburn_heat_damage",
        "distinguishingFeature": "Black rot develops pycnidia and often mummified berries; sunburn is exposure-side browning/desiccation without pycnidia."
      },
      {
        "issueA": "esca_gtd",
        "issueB": "potassium_deficiency",
        "distinguishingFeature": "Esca often creates irregular tiger-stripe necrosis and vine/sector patterns; K deficiency is generally marginal/interveinal and nutrition-related."
      }
    ],
    "cannotConcludeVisually": [
      "leafroll_virus_like",
      "flavescence_doree_like",
      "bois_noir_like",
      "nutrient_exact_cause"
    ],
    "appInstruction": "If a leaf-top image is supplied while BBCH is 0–9, first ask whether the BBCH stage is set correctly; leaves should be absent or just emerging.",
    "sources": [
      "CornellBlackRot",
      "CornellDownyMildew",
      "LodiNutrientDiagnosis",
      "UCIPMPowderyMildew"
    ]
  },
  {
    "plantPart": "leaf_top",
    "bbchRange": [
      9,
      19
    ],
    "phenologyWindowId": "early_shoot_growth",
    "likelyIssues": [
      "frost_injury",
      "phomopsis_cane_leaf_spot",
      "mite_damage_erineum_or_rust",
      "herbicide_injury",
      "zinc_deficiency",
      "iron_chlorosis"
    ],
    "lessLikely": [
      "downy_mildew",
      "powdery_mildew",
      "anthracnose",
      "nitrogen_deficiency"
    ],
    "impossibleOrVeryRare": [
      "botrytis_bunch_rot",
      "sour_rot",
      "leafroll_virus_like"
    ],
    "requiredFollowUp": {
      "plantPart": "leaf_bottom",
      "reason": "Ask for leaf underside if spots/blisters are visible; early downy mildew and erineum mite require underside inspection."
    },
    "visualConfounders": [
      {
        "issueA": "downy_mildew",
        "issueB": "magnesium_deficiency",
        "distinguishingFeature": "Downy mildew usually has oil spots and white sporulation on leaf underside after humid nights; Mg deficiency is more symmetric interveinal chlorosis on older leaves without pathogen growth."
      },
      {
        "issueA": "powdery_mildew",
        "issueB": "sulfur_or_dust_residue",
        "distinguishingFeature": "Powdery mildew is associated with chlorotic or scarred tissue and can spread on young tissue; residue wipes/smears differently and follows spray/dust exposure."
      },
      {
        "issueA": "black_rot",
        "issueB": "sunburn_heat_damage",
        "distinguishingFeature": "Black rot develops pycnidia and often mummified berries; sunburn is exposure-side browning/desiccation without pycnidia."
      },
      {
        "issueA": "esca_gtd",
        "issueB": "potassium_deficiency",
        "distinguishingFeature": "Esca often creates irregular tiger-stripe necrosis and vine/sector patterns; K deficiency is generally marginal/interveinal and nutrition-related."
      }
    ],
    "cannotConcludeVisually": [
      "leafroll_virus_like",
      "flavescence_doree_like",
      "bois_noir_like",
      "nutrient_exact_cause"
    ],
    "appInstruction": "Treat early-season leaf symptoms as triage: frost, mites, herbicide drift and nutrient/soil uptake issues are often more plausible than late-season virus symptoms.",
    "sources": [
      "CornellBlackRot",
      "CornellDownyMildew",
      "LodiNutrientDiagnosis",
      "UCIPMPowderyMildew"
    ]
  },
  // --- obciete do publicznego repozytorium ---
  // Pelna baza liczy 56 wpisow; tu zostaly 2 pierwsze, zeby pokazac
  // ksztalt danych. Typy powyzej opisuja komplet.
] as const satisfies readonly VisualDiagnosisMatrixEntry[];

export const R2_VISUAL_TRIAGE_GUARDRAILS = {
  neverConfirmFromImageOnly: [
    "flavescence_doree_like",
    "bois_noir_like",
    "leafroll_virus_like",
    "fanleaf_like",
    "esca_gtd",
    "eutypa_dieback",
    "botryosphaeria_dieback",
    "nutrient_exact_cause",
    "trunk_pathogen_species"
  ] as const,
  preferredUserFacingTermsPL: {
    highConfidence: "wysoka zgodność objawów",
    mediumConfidence: "objawy pasują, ale potrzebne jest dodatkowe zdjęcie lub kontekst",
    lowConfidence: "obraz nie pozwala na wiarygodne rozróżnienie",
    labNeeded: "tego nie da się potwierdzić wyłącznie ze zdjęcia; potrzebny jest test laboratoryjny lub ocena specjalisty",
    followUpNeeded: "zrób dodatkowe zdjęcie wskazanej części rośliny"
  },
  requiredResultStructure: [
    "what_is_visible",
    "likely_explanations",
    "why_it_fits",
    "why_uncertain",
    "manual_checks",
    "required_follow_up_photos",
    "next_actions",
    "when_to_escalate"
  ] as const,
  appCopyRulePL:
    "Wynik skanu ma być przedstawiany jako triaż i wsparcie decyzji, nie jako potwierdzona diagnoza. Używaj sformułowań: 'objawy mogą pasować do', 'sprawdź', 'potrzebne dodatkowe zdjęcie', 'nie można potwierdzić wizualnie'."
} as const;

export function findVisualDiagnosisMatrixEntries(params: {
  plantPart: PlantPart;
  bbch: number;
}): readonly VisualDiagnosisMatrixEntry[] {
  return R2_VISUAL_DIAGNOSIS_MATRIX.filter(
    (entry) =>
      entry.plantPart === params.plantPart &&
      params.bbch >= entry.bbchRange[0] &&
      params.bbch <= entry.bbchRange[1]
  );
}

export function getCannotConcludeVisuallyIssues(): readonly IssueId[] {
  return R2_VISUAL_TRIAGE_GUARDRAILS.neverConfirmFromImageOnly;
}
