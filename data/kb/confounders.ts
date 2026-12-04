/**
 * VINEO R3 — Confounder Database
 *
 * Purpose:
 *   A structured visual-diagnostics confounder database for AI-assisted grapevine scanning.
 *   The module is designed for VINEO's scan triage and Ask AI context builder.
 *
 * Scope:
 *   Poland + Central Europe V1, with general viticulture sources and later country-pack expansion.
 *
 * Important:
 *   This file must not be used as a certified diagnostic authority. It is a decision-support
 *   layer that tells the AI model what can be confused visually, what must be checked manually,
 *   and when visual diagnosis is insufficient.
 */

export type ConfounderImportance = "critical" | "common" | "occasional";
export type ConfounderUseCase = "scan_triage" | "ask_ai" | "regulatory_triage" | "field_checklist";
export type ConfounderConfidence = "high" | "medium" | "low";

export interface R3SourceRecord {
  id: string;
  label: string;
  institution: string;
  type: string;
  url: string;
  relevance: string;
}

export interface VisualConfounder {
  id: string;
  issueA: string;
  issueB: string;
  sharedSymptoms: string[];
  distinguishingA: string[];
  distinguishingB: string[];
  keyDiagnosticAction: string;
  weatherClue: string | null;
  soilClue: string | null;
  bbchClue: string | null;
  importance: ConfounderImportance;
  appWarning: string;
  useCase: ConfounderUseCase;
  confidence: ConfounderConfidence;
  sources: string[];
}

export const R3_SOURCE_REGISTRY = [

  {
    "id": "CornellDownyFactSheet",
    "label": "Cornell Downy Mildew Fact Sheet",
    "institution": "Cornell Integrated Pest Management",
    "type": "extension_fact_sheet",
    "url": "https://cals.cornell.edu/integrated-pest-management/grapevine-downy-mildew-plasmopara-viticola-fruit-fact-sheet",
    "relevance": "Downy mildew oil spots, underside sporulation, warm humid-night clues."
  },
  {
    "id": "UCIPMPowdery",
    "label": "UC IPM Grape Powdery Mildew",
    "institution": "University of California IPM",
    "type": "extension_fact_sheet",
    "url": "https://ipm.ucanr.edu/agriculture/grape/powdery-mildew/",
    "relevance": "Powdery mildew symptoms on leaves, fruit and rachises; early chlorotic spots and white powdery mycelium."
  },
  // --- obciete do publicznego repozytorium ---
  // Pelna baza liczy 26 wpisow; tu zostaly 2 pierwsze, zeby pokazac
  // ksztalt danych. Typy powyzej opisuja komplet.
] as const satisfies readonly R3SourceRecord[];

export const R3_VISUAL_CONFOUNDERS = [

  {
    "id": "downy_mildew_vs_magnesium_deficiency",
    "issueA": "downy_mildew",
    "issueB": "magnesium_deficiency",
    "sharedSymptoms": [
      "yellowing/chlorosis on leaves",
      "patchy discoloration that may be visible on the upper leaf surface",
      "can appear after periods of stress or humid weather"
    ],
    "distinguishingA": [
      "oil-spot appearance on the upper surface",
      "white downy sporulation on the leaf underside under humid nights",
      "often develops after rain/wet periods and can appear as local infection foci"
    ],
    "distinguishingB": [
      "interveinal chlorosis on older basal leaves with veins remaining greener",
      "no white sporulation on underside",
      "usually more systemic within a vine/block and often mid-to-late season"
    ],
    "keyDiagnosticAction": "Ask for a clear underside photo of the same leaf early in the morning; if there is white downy sporulation under an oil spot, treat as downy-mildew-like. If symptoms are older-leaf interveinal chlorosis without sporulation, suggest tissue/soil testing for Mg/K balance.",
    "weatherClue": "Warm rain or humid nights strongly support downy mildew; dry weather with gradual older-leaf chlorosis supports Mg deficiency.",
    "soilClue": "High K, acidic/sandy soils, or known Mg deficiency support Mg deficiency; SoilGrids/user soil data can only provide a weak clue.",
    "bbchClue": "Downy mildew risk from early shoot growth through berry development; Mg deficiency more often visible mid-season on older leaves.",
    "importance": "critical",
    "appWarning": "Do not classify yellow patches as downy mildew unless underside sporulation or weather/BBCH context supports it; request underside photo.",
    "useCase": "scan_triage",
    "confidence": "high",
    "sources": [
      "CornellDownyFactSheet",
      "KentuckyMagnesium",
      "LodiNutrientDeficiencies"
    ]
  },
  {
    "id": "powdery_mildew_vs_sulfur_residue_dust",
    "issueA": "powdery_mildew",
    "issueB": "sulfur_residue_or_dust",
    "sharedSymptoms": [
      "white/grey powder-like material on leaves, shoots or berries",
      "can be patchy and superficial",
      "may be most visible in sunlit areas"
    ],
    "distinguishingA": [
      "powdery colonies have irregular living edges and may be associated with chlorotic spots, distorted young tissue, russeting/scarring on berries or active growth on both leaf/fruit surfaces",
      "colonies persist and expand over days"
    ],
    "distinguishingB": [
      "residue is usually more uniform, related to recent spray or dusty work, and lacks tissue distortion or chlorotic lesion development",
      "can often be gently rubbed or washed without underlying lesion"
    ],
    "keyDiagnosticAction": "Ask whether sulfur or another powdery product was applied in the last 1-7 days; request close-up before/after gently rubbing a small area and a wider image of multiple leaves/berries.",
    "weatherClue": "Powdery mildew is favored by warm conditions and can develop without free water; residue is tied to spray/dust timing rather than infection weather.",
    "soilClue": null,
    "bbchClue": "Powdery risk is high around bloom through early berry development; residue can occur anytime after application.",
    "importance": "critical",
    "appWarning": "If recent sulfur/dust application exists, phrase as: 'white material may be residue or powdery mildew; check whether tissue is damaged and whether colonies expand'.",
    "useCase": "scan_triage",
    "confidence": "high",
    "sources": [
      "UCIPMPowdery"
    ]
  },
  // --- obciete do publicznego repozytorium ---
  // Pelna baza liczy 37 wpisow; tu zostaly 2 pierwsze, zeby pokazac
  // ksztalt danych. Typy powyzej opisuja komplet.
] as const satisfies readonly VisualConfounder[];

export const R3_AI_TRIAGE_RULES = [
  "Never return a confirmed diagnosis for viruses, phytoplasmas, trunk diseases or exact nutrient deficiencies from an image alone.",
  "For downy mildew, require an underside leaf image whenever the visible clue is only a yellow/oil spot on the upper leaf surface.",
  "For powdery mildew, ask about recent sulfur/powder spray before treating a white powder-like surface as pathogen growth.",
  "For late-season cluster rot, ask about vinegar smell and fruit flies before separating sour rot from Botrytis.",
  "For berry necrosis, ask about sun exposure, heatwave and leaf-removal history before classifying as black rot.",
  "For red/yellow leaves, ask whether symptoms start on young or old leaves, whether veins stay green, whether margins roll, and whether symptoms recur on the same vines.",
  "For distorted growth, ask about herbicide drift pattern and recent neighboring spray events before suggesting viral disease.",
  "For trunk-disease-like decline, request whole-vine, trunk/cordon and vine-age context; leaf symptoms alone are not enough.",
  "If the model lacks the plant part or BBCH context, lower confidence and ask for another photo rather than forcing a disease label.",
] as const;

export const R3_CANNOT_CONCLUDE_VISUALLY = [
  "flavescence_doree",
  "bois_noir",
  "grapevine_leafroll_virus",
  "grapevine_red_blotch_virus",
  "grapevine_fanleaf_virus",
  "exact_nutrient_deficiency",
  "exact_phytoplasma_identity",
  "exact_grapevine_trunk_disease_pathogen",
  "legal_or_regulatory_status_of_a_disease",
] as const;

export function findConfoundersForIssue(issueId: string): VisualConfounder[] {
  return R3_VISUAL_CONFOUNDERS.filter(
    (entry) => entry.issueA === issueId || entry.issueB === issueId,
  );
}

export function findCriticalConfounders(issueId: string): VisualConfounder[] {
  return findConfoundersForIssue(issueId).filter((entry) => entry.importance === "critical");
}

export function getConfounderPair(issueA: string, issueB: string): VisualConfounder | undefined {
  return R3_VISUAL_CONFOUNDERS.find(
    (entry) =>
      (entry.issueA === issueA && entry.issueB === issueB) ||
      (entry.issueA === issueB && entry.issueB === issueA),
  );
}

export function buildConfounderWarning(issueId: string): string {
  const critical = findCriticalConfounders(issueId);
  if (critical.length === 0) {
    return "Ten objaw ma możliwe podobne wyjaśnienia. Potraktuj wynik jako wskazówkę i sprawdź kontekst pogodowy, BBCH, odmianę oraz historię zabiegów.";
  }

  const pairs = critical
    .slice(0, 3)
    .map((entry) => (entry.issueA === issueId ? entry.issueB : entry.issueA))
    .join(", ");

  return `Ten objaw jest krytycznie mylony z: ${pairs}. Aplikacja nie powinna podawać pewnej diagnozy bez dodatkowych zdjęć lub informacji terenowych.`;
}

export default R3_VISUAL_CONFOUNDERS;
