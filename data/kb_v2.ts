/**
 * VINE COPILOT KNOWLEDGE BASE — PRODUCTION CANDIDATE v1.0
 * Target: Expo React Native / TypeScript local bundle; no backend required.
 * Geographic scope: Poland + Central Europe (DE/CZ/AT/HU; cool-temperate Cfb/Dfb).
 *
 * IMPORTANT PRODUCT NOTE
 * This file is designed for decision support, not certified agronomic advice.
 * Plant protection recommendations must be checked against the current national
 * plant protection product register, local label, organic certification rules,
 * pre-harvest intervals, maximum residue limits and local advisory guidance.
 *
 * Data philosophy:
 * - Thresholds are operational approximations suitable for app triage/risk scoring.
 * - Variety susceptibility ratings are normalized to the app scale 1–9
 *   (1 = resistant/low susceptibility, 9 = highly susceptible). Public sources rarely
 *   use one common 1–9 scale, so these values must be treated as first-pass
 *   estimates, not official descriptors.
 * - For precise recommendations, let the user override with local observations,
 *   soil tests, cultivar-specific experience and advisor input.
 *
 * Primary research sources consulted:
 * 1. VIVC / Julius Kühn-Institut — globally curated grapevine cultivar database.
 * 2. OIV — grapevine variety diversity and phytosanitary guidance.
 * 3. BBCH grapevine scale — Lorenz et al. / BBCH identification keys.
 * 4. SoilGrids / ISRIC — 250 m global soil properties.
 * 5. NRCS / USDA — soil texture triangle.
 * 6. Cornell, OSU, MSU, WSU, UMD, PNW handbooks — grape disease epidemiology.
 * 7. EPPO / EFSA / OIV — Flavescence dorée quarantine status and survey guidance.
 * 8. Weinbauinstitut Freiburg, Agroscope, PIWI International, Austrian Wine,
 *    COBORU and regional CE viticulture sources for variety selection.
 */

export type RiskScale1to9 = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
export type GrapeType = 'white' | 'red' | 'rose';
export type Ripening = 'very-early' | 'early' | 'mid-early' | 'mid' | 'mid-late' | 'late';
export type BunchStructure = 'loose' | 'medium' | 'compact';
export type SkinThickness = 'thin' | 'medium' | 'thick';
export type SourceConfidence = 'high' | 'medium' | 'low';
export type VarietyPriority = 'core-pl' | 'core-ce' | 'extended' | 'experimental';

export interface FavorableConditions {
  tempMinC: number | null;
  tempMaxC: number | null;
  tempOptimalC: number | null;
  humidityMinPct: number | null;
  leafWetnessHoursMin: number | null;
  rainMmTrigger?: number | null;
  notes: string;
}

export interface DiseaseProfile {
  id: string;
  name: string;
  namePL: string;
  pathogen: string;
  pathogenType: 'oomycete' | 'fungus' | 'fungal-complex' | 'virus' | 'phytoplasma' | 'bacteria-like' | 'abiotic-or-generic';
  affectedParts: Array<'leaves' | 'shoots' | 'canes' | 'trunk' | 'roots' | 'inflorescences' | 'berries' | 'clusters' | 'whole-vine'>;
  symptoms: string[];
  favorableConditions: FavorableConditions;
  epidemioModel: {
    name: string;
    description: string;
    primaryInfectionRule: string;
    secondaryInfectionRule: string;
  };
  riskThresholds: {
    low: string;
    medium: string;
    high: string;
  };
  prevention: string[];
  treatment: {
    organic: string[];
    conventional: string[];
    fracCodes?: string[];
    timingNote: string;
  };
  varietySusceptibilityNote: string;
  confusionWith?: string[];
  imageDiagnosisCaution: string;
  sourceRefs: string[];
}

export interface GrapeVarietyProfile {
  name: string;
  synonyms?: string[];
  type: GrapeType;
  isPIWI: boolean;
  priority: VarietyPriority;
  origin: string;
  ripening: Ripening;
  susceptibility: {
    downyMildew: RiskScale1to9;
    powderyMildew: RiskScale1to9;
    botrytis: RiskScale1to9;
    blackRot: RiskScale1to9;
    phomopsis?: RiskScale1to9;
  };
  bunchStructure: BunchStructure;
  skinThickness: SkinThickness;
  notes: string;
  sourceConfidence: SourceConfidence;
}

export interface VarietyCandidate {
  name: string;
  type: GrapeType | 'unknown';
  group: 'PIWI' | 'classic-vinifera' | 'hybrid-non-piwi' | 'table-or-dual-purpose' | 'regional-specialty';
  priority: VarietyPriority;
  regions: string[];
  rationale: string;
}

export interface BBCHStage {
  bbch: number;
  stage: string;
  stagePL: string;
  description: string;
  criticalDiseases: string[];
  typicalTasks: string[];
}

export interface SprayProgramStep {
  id: string;
  program: 'conventional' | 'organic' | 'piwi-reduced';
  name: string;
  bbchFrom: number;
  bbchTo: number;
  targetDiseases: string[];
  products: {
    organic?: string[];
    conventional?: string[];
  };
  conditions: string;
  notes: string;
}

export const SOURCE_NOTES = {
  vivc: {
    label: 'Vitis International Variety Catalogue (VIVC), Julius Kühn-Institut',
    url: 'https://www.vivc.de/',
    note: 'Use as authority for cultivar identity, synonyms, parentage and passport data. The global database contains tens of thousands of names including synonyms, breeding lines and wild taxa.'
  },
  oivVarieties: {
    label: 'OIV, Distribution of the world’s grapevine varieties',
    url: 'https://www.oiv.int/',
    note: 'OIV reports a much smaller number of actual Vitis vinifera varieties than raw name counts because synonymy/homonymy inflate catalogue counts.'
  },
  bbch: {
    label: 'BBCH Grapevine, Lorenz et al.',
    url: 'https://www.dosa3d.cat/pdfs/en/BBCH_Grapevine.pdf',
    note: 'Official BBCH-style phenological key for grapevine. Not every numeric code 00–99 is used for grapevine.'
  },
  soilgrids: {
    label: 'ISRIC SoilGrids',
    url: 'https://isric.org/explore/soilgrids',
    note: 'Global 250 m predictions for soil properties. Good for first-pass profile; not a substitute for field soil sampling.'
  },
  nrcsTexture: {
    label: 'USDA / NRCS Soil Texture Calculator',
    url: 'https://www.nrcs.usda.gov/resources/education-and-teaching-materials/soil-texture-calculator',
    note: 'Reference for USDA soil texture triangle classes.'
  },
  phomopsisWetness: {
    label: 'Erincik et al. 2003 / extension summaries',
    url: 'https://pubmed.ncbi.nlm.nih.gov/30812895/',
    note: 'Phomopsis infection possible approx. 5–35.5 °C; optimum 16–20 °C; 6+ h wetness at optimal temperature.'
  },
  grapeFrost: {
    label: 'MSU / WSU critical temperatures for grapes',
    url: 'https://www.canr.msu.edu/grapes/weather_climate/how-cold-can-grapes-go',
    note: 'Critical temperatures generally assume about 30 minutes of exposure; actual injury depends on cultivar, tissue wetness, wind, inversion/advective frost and hardening history.'
  },
  flavescence: {
    label: 'EPPO / EFSA / OIV Flavescence dorée resources',
    url: 'https://gd.eppo.int/taxon/PHYP64/datasheet',
    note: 'Flavescence dorée is a regulated quarantine disease in the EU; app must direct users to official inspection/advisory channels.'
  },
  spray: {
    label: 'University extension grape fungicide guides',
    url: 'https://ohiograpeweb.cfaes.ohio-state.edu/',
    note: 'Use only as disease timing logic; product legality and label details must be localised.'
  }
} as const;

/* -------------------------------------------------------------------------- */
/* 1. DISEASE PROFILES                                                        */
/* -------------------------------------------------------------------------- */

export const DISEASE_PROFILES: DiseaseProfile[] = [

  {
    id: 'downy_mildew',
    name: 'Grapevine downy mildew',
    namePL: 'Mączniak rzekomy winorośli',
    pathogen: 'Plasmopara viticola',
    pathogenType: 'oomycete',
    affectedParts: ['leaves', 'shoots', 'inflorescences', 'berries', 'clusters'],
    symptoms: [
      'Yellowish translucent “oil spots” on the upper leaf surface, often angular where veins limit spread.',
      'White downy sporulation on the underside of leaves, especially after humid nights.',
      'Young inflorescences and clusters may brown, curl and dry after infection.',
      'Young berries may become greyish/brown and later shrivel; older berries become less susceptible.',
      'Repeated infections cause premature defoliation, poor ripening and reduced winter hardiness.'
    ],
    favorableConditions: {
      tempMinC: 10,
      tempMaxC: 30,
      tempOptimalC: 20,
      humidityMinPct: 95,
      leafWetnessHoursMin: 2,
      rainMmTrigger: 10,
      notes: 'Operational primary-risk rule: shoots around 10 cm+, rain event around 10 mm+, temperature around 10 °C+ within a 24 h period. Secondary cycles are driven by warm humid nights, free water/leaf wetness and sporulation on existing lesions.'
    },
    epidemioModel: {
      name: '10-10-24 primary infection heuristic + secondary sporulation risk',
      description: 'Oospores overwinter in leaf litter. Primary infections occur after spring rains when young green tissue is present. Secondary infections occur from sporangia released from lesions under humid/wet conditions.',
      primaryInfectionRule: 'Flag medium/high risk if BBCH ≥ 13, shoot growth is active, rainfall ≥ 10 mm, min/mean temp ≥ 10 °C and leaf wetness is present.',
      secondaryInfectionRule: 'Flag high risk if active lesions exist and night RH ≥ 95%, leaf wetness/free moisture occurs, and temperatures are roughly 12–25 °C.'
    },
    riskThresholds: {
      low: 'Dry canopy, no recent rain/dew, temperature outside main infection range, no active lesions.',
      medium: 'Recent rain/dew, warm temperatures, susceptible tissue present, but no confirmed lesions.',
      high: 'Repeated wet nights/rain, active oil spots/sporulation, dense canopy, susceptible clusters before/shortly after bloom.'
    },
    prevention: [
      'Canopy management for airflow and faster drying.',
      'Remove/compost leaf litter where feasible in small vineyards.',
      'Avoid excessive nitrogen that increases dense, humid canopies.',
      'Scout underside of leaves after warm humid nights and after rain.'
    ],
    treatment: {
      organic: ['copper compounds (FRAC M01)', 'potassium phosphonate/phosphorous acid where permitted; organic status varies by jurisdiction', 'plant defence elicitors/biocontrols where locally registered'],
      conventional: ['mancozeb (M03 where permitted)', 'captan/folpet (M04)', 'CAA fungicides e.g. mandipropamid/dimethomorph (FRAC 40)', 'QoI fungicides (FRAC 11)', 'phosphonates (FRAC 33)', 'ametoctradin combinations (FRAC 45)'],
      fracCodes: ['M01', 'M03', 'M04', '11', '33', '40', '45'],
      timingNote: 'Protectant applications must precede infection events. In app logic, avoid presenting curative certainty; recommend checking local labels and rotation rules.'
    },
    varietySusceptibilityNote: 'Classic V. vinifera cultivars are generally susceptible. Many PIWI cultivars carry Rpv loci but resistance is partial and can be overcome under high pressure.',
    confusionWith: ['powdery_mildew', 'nutrient_chlorosis', 'phytotoxicity', 'sunburn'],
    imageDiagnosisCaution: 'Require images of both leaf surfaces. Oil spots without underside sporulation should be treated as suspected, not confirmed.',
    sourceRefs: ['SOURCE_NOTES.spray', 'SOURCE_NOTES.bbch']
  },
  {
    id: 'powdery_mildew',
    name: 'Grapevine powdery mildew',
    namePL: 'Mączniak prawdziwy winorośli',
    pathogen: 'Erysiphe necator',
    pathogenType: 'fungus',
    affectedParts: ['leaves', 'shoots', 'inflorescences', 'berries', 'clusters'],
    symptoms: [
      'White to grey powdery fungal growth on leaves, shoots, inflorescences and berries.',
      'Leaf distortion and chlorotic patches; young leaves may curl.',
      'Infected berries show russeting, cracking and poor development.',
      'Web-like or dusty colonies are often visible without free water.',
      'Severe early cluster infection causes poor fruit set and later berry cracking.'
    ],
    favorableConditions: {
      tempMinC: 6,
      tempMaxC: 32,
      tempOptimalC: 25,
      humidityMinPct: 40,
      leafWetnessHoursMin: null,
      notes: 'Unlike downy mildew, free water is not required and can inhibit conidia. Risk is high in warm, shaded, humid canopies; temperatures above about 35 °C suppress development.'
    },
    epidemioModel: {
      name: 'Gubler-Thomas style temperature-driven risk index',
      description: 'Risk increases after ascospore release and sustained favourable temperatures. Dense shaded canopies increase disease despite dry weather.',
      primaryInfectionRule: 'Start model after budburst when temperatures are consistently favourable and susceptible tissue exists.',
      secondaryInfectionRule: 'Accumulate risk when temperature remains roughly 21–30 °C for several hours; reduce risk under very hot conditions above about 35 °C.'
    },
    riskThresholds: {
      low: 'Cold weather, very hot weather above suppressive range, open canopy, resistant cultivar, no colonies.',
      medium: 'Warm days, shaded canopy, susceptible cultivar, no clear colony but symptoms possible.',
      high: 'Visible colonies, warm 20–30 °C conditions, dense canopy, clusters between pre-bloom and 4–5 weeks after bloom.'
    },
    prevention: [
      'Maintain open canopy and good spray penetration.',
      'Avoid excessive shoot density and shading.',
      'Protect clusters before bloom through early fruit development.',
      'Use cultivar susceptibility to adjust scouting frequency.'
    ],
    treatment: {
      organic: ['sulfur (FRAC M02; avoid heat-sensitive conditions)', 'potassium bicarbonate', 'horticultural oils with label restrictions', 'biologicals such as Bacillus-based products where registered'],
      conventional: ['DMI fungicides (FRAC 3)', 'QoI/strobilurins (FRAC 11)', 'SDHI fungicides (FRAC 7)', 'quinoxyfen (FRAC 13)', 'metrafenone/pyriofenone (FRAC 50/U8 depending classification updates)'],
      fracCodes: ['M02', '3', '7', '11', '13', '50'],
      timingNote: 'Protect the critical period from immediate pre-bloom to 4–5 weeks after bloom. Rotate FRAC groups to reduce resistance risk.'
    },
    varietySusceptibilityNote: 'Riesling, Chardonnay, Pinot family and many classic V. vinifera require regular protection in humid CE climates. PIWI resistance varies by Ren loci and local pathogen pressure.',
    confusionWith: ['downy_mildew', 'sulfur_residue', 'dust', 'phytotoxicity'],
    imageDiagnosisCaution: 'Ask for close-up, angled light and whole-leaf image; sulfur residue can mimic powdery growth.',
    sourceRefs: ['SOURCE_NOTES.spray']
  },
  // --- obciete do publicznego repozytorium ---
  // Pelna baza liczy 11 wpisow; tu zostaly 2 pierwsze, zeby pokazac
  // ksztalt danych. Typy powyzej opisuja komplet.
];

/* -------------------------------------------------------------------------- */
/* 2. CORE GRAPE VARIETY PROFILES                                             */
/* -------------------------------------------------------------------------- */

export const CORE_GRAPE_VARIETIES: GrapeVarietyProfile[] = [

  // Core PL / PIWI / hybrids already common or highly relevant
  { name: 'Regent', type: 'red', isPIWI: true, priority: 'core-pl', origin: 'Germany, Julius Kühn-Institut/Geilweilerhof; registered 1990s', ripening: 'mid-early', susceptibility: { downyMildew: 3, powderyMildew: 3, botrytis: 4, blackRot: 4, phomopsis: 5 }, bunchStructure: 'medium', skinThickness: 'medium', notes: 'Key red PIWI in Poland and Germany; good colour and disease resistance but not zero-spray in humid years.', sourceConfidence: 'high' },
  { name: 'Rondo', synonyms: ['Gm 6494-5'], type: 'red', isPIWI: true, priority: 'core-pl', origin: 'Germany/Czechoslovak material; Geisenheim selection; commercial use since late 20th century', ripening: 'early', susceptibility: { downyMildew: 4, powderyMildew: 4, botrytis: 5, blackRot: 5, phomopsis: 5 }, bunchStructure: 'medium', skinThickness: 'medium', notes: 'Very important in Poland and cool climates; early ripening and colour, but requires canopy and crop control.', sourceConfidence: 'high' },
  // --- obciete do publicznego repozytorium ---
  // Pelna baza liczy 54 wpisow; tu zostaly 2 pierwsze, zeby pokazac
  // ksztalt danych. Typy powyzej opisuja komplet.
];

/* -------------------------------------------------------------------------- */
/* 2B. EXTENDED VARIETY CANDIDATE UNIVERSE                                    */
/* -------------------------------------------------------------------------- */

/**
 * This is the candidate universe for app dropdown/autocomplete.
 * It intentionally includes more cultivars than the detailed profile table.
 * "All possible" cannot literally mean every global Vitis cultivar: VIVC contains
 * tens of thousands of names including synonyms and breeding lines, and OIV notes
 * thousands of actual V. vinifera varieties. This app list is a practical CE/PL
 * candidate universe.
 */
export const VARIETY_CANDIDATE_UNIVERSE: VarietyCandidate[] = [

  // Poland / CE core PIWI and hybrids
  ['Regent','red','PIWI','core-pl',['PL','DE','CZ'],'Top Polish/CE red PIWI.'],
  ['Rondo','red','PIWI','core-pl',['PL','DE','CZ'],'Early red PIWI/hybrid widely used in Poland.'],
  // --- obciete do publicznego repozytorium ---
  // Pelna baza liczy 123 wpisow; tu zostaly 2 pierwsze, zeby pokazac
  // ksztalt danych. Typy powyzej opisuja komplet.
].map(([name, type, group, priority, regions, rationale]) => ({
  name: name as string,
  type: type as VarietyCandidate['type'],
  group: group as VarietyCandidate['group'],
  priority: priority as VarietyCandidate['priority'],
  regions: regions as string[],
  rationale: rationale as string
}));

/* -------------------------------------------------------------------------- */
/* 3. BBCH SCALE FOR GRAPEVINE                                                */
/* -------------------------------------------------------------------------- */

export const BBCH_GRAPEVINE: BBCHStage[] = [

  { bbch: 0, stage: 'Dormancy', stagePL: 'Spoczynek zimowy', description: 'Winter buds closed, brown scales; no visible swelling.', criticalDiseases: ['eutypa_dieback', 'esca_complex'], typicalTasks: ['winter pruning', 'remove diseased wood', 'trunk disease survey'] },
  { bbch: 1, stage: 'Beginning of bud swelling', stagePL: 'Początek nabrzmiewania pąków', description: 'Buds begin to swell inside scales.', criticalDiseases: ['eutypa_dieback'], typicalTasks: ['finish pruning in dry window', 'check frost risk', 'prepare disease plan'] },
  // --- obciete do publicznego repozytorium ---
  // Pelna baza liczy 38 wpisow; tu zostaly 2 pierwsze, zeby pokazac
  // ksztalt danych. Typy powyzej opisuja komplet.
];

/* -------------------------------------------------------------------------- */
/* 4. SPRAY / TREATMENT CALENDAR SKELETON                                     */
/* -------------------------------------------------------------------------- */

export const SPRAY_PROGRAM_STEPS: SprayProgramStep[] = [
  // Conventional
  { id: 'conv_early_phomopsis_1', program: 'conventional', name: 'Early shoot protection: Phomopsis / black rot base', bbchFrom: 9, bbchTo: 15, targetDiseases: ['phomopsis_cane_leaf_spot', 'black_rot'], products: { conventional: ['mancozeb M03 where permitted', 'captan/folpet M04', 'QoI FRAC 11 if labelled'] }, conditions: 'Prioritise if rain/leaf wetness is forecast during 5–20 cm shoot growth or block has history of Phomopsis.', notes: 'Critical for vineyards with infected old wood; later rescue is weak.' },
  { id: 'conv_prebloom_core', program: 'conventional', name: 'Immediate pre-bloom core protection', bbchFrom: 55, bbchTo: 60, targetDiseases: ['downy_mildew', 'powdery_mildew', 'black_rot', 'botrytis_bunch_rot'], products: { conventional: ['downy: M03/M04/40/45/33 depending label', 'powdery: sulfur M02 or DMI 3 / SDHI 7 / QoI 11', 'black rot: M03/M04/3/11'] }, conditions: 'Use before infection events; avoid spraying in wind/rain; rotate FRAC groups.', notes: 'Start of the most critical fruit protection period.' },
  { id: 'conv_bloom_botrytis', program: 'conventional', name: 'Bloom Botrytis decision', bbchFrom: 61, bbchTo: 68, targetDiseases: ['botrytis_bunch_rot'], products: { conventional: ['fenhexamid 17', 'cyprodinil/fludioxonil 9/12', 'SDHI 7 combinations', 'biologicals if suitable'] }, conditions: 'Use mainly in compact-bunch cultivars or wet bloom conditions.', notes: 'Avoid unnecessary Botrytis fungicides in low-risk loose-cluster blocks.' },
  { id: 'conv_postbloom_critical', program: 'conventional', name: 'Post-bloom critical fruit protection', bbchFrom: 69, bbchTo: 75, targetDiseases: ['downy_mildew', 'powdery_mildew', 'black_rot'], products: { conventional: ['rotate FRAC groups; keep protectant backbone according to label'] }, conditions: '7–14 day interval depending rainfall, growth rate and disease pressure.', notes: 'Berries remain vulnerable to black rot/downy/powdery until roughly 4–5 weeks after bloom.' },
  { id: 'conv_bunch_closure', program: 'conventional', name: 'Bunch closure Botrytis / canopy hygiene', bbchFrom: 77, bbchTo: 79, targetDiseases: ['botrytis_bunch_rot', 'powdery_mildew', 'downy_mildew'], products: { conventional: ['Botrytis FRAC 7/9/12/17 if risk', 'downy/powdery products according to active pressure'] }, conditions: 'Compact clusters, wet forecast, dense canopy or visible residues/debris inside bunches.', notes: 'Combine with fruit-zone airflow decisions.' },
  { id: 'conv_veraison_late', program: 'conventional', name: 'Veraison to harvest disease hygiene', bbchFrom: 81, bbchTo: 89, targetDiseases: ['botrytis_bunch_rot', 'downy_mildew', 'grape_leafroll_virus', 'flavescence_doree'], products: { conventional: ['late-season products only if label/PHI allows; phosphonates for downy where permitted'] }, conditions: 'Focus on PHI, residues, canopy preservation, cluster rot risk and harvest window.', notes: 'Virus/yellows symptoms should trigger mapping/lab/official escalation, not fungicide advice.' },

  // Organic
  { id: 'org_early', program: 'organic', name: 'Organic early protection', bbchFrom: 9, bbchTo: 19, targetDiseases: ['phomopsis_cane_leaf_spot', 'black_rot', 'powdery_mildew'], products: { organic: ['sulfur M02 for powdery if temperature safe', 'copper M01 where permitted', 'sanitation'] }, conditions: 'Shorten interval under rain; avoid sulfur injury in hot weather.', notes: 'Copper/sulfur are protectants; coverage and timing matter.' },
  { id: 'org_prebloom_bloom', program: 'organic', name: 'Organic pre-bloom/bloom core protection', bbchFrom: 55, bbchTo: 68, targetDiseases: ['downy_mildew', 'powdery_mildew', 'black_rot', 'botrytis_bunch_rot'], products: { organic: ['copper M01 for downy/black rot pressure where permitted', 'sulfur M02 for powdery', 'biocontrols for Botrytis where registered'] }, conditions: 'High-frequency protectant approach in humid seasons; legal copper limits apply.', notes: 'Organic programmes require more precise timing and canopy management.' },
  { id: 'org_postbloom', program: 'organic', name: 'Organic post-bloom protection', bbchFrom: 69, bbchTo: 77, targetDiseases: ['downy_mildew', 'powdery_mildew', 'black_rot', 'botrytis_bunch_rot'], products: { organic: ['copper', 'sulfur', 'potassium bicarbonate for powdery where labelled', 'Bacillus/Aureobasidium products for Botrytis where labelled'] }, conditions: 'Repeat after significant rain or rapid growth; avoid heat phytotoxicity.', notes: 'Fruit protection window remains critical.' },

  // PIWI-reduced
  { id: 'piwi_early_scout', program: 'piwi-reduced', name: 'PIWI early scouting and optional protection', bbchFrom: 9, bbchTo: 19, targetDiseases: ['phomopsis_cane_leaf_spot', 'black_rot', 'downy_mildew', 'powdery_mildew'], products: { organic: ['optional sulfur/copper only if risk/history'], conventional: ['optional low-input protectant if risk/history and legal'] }, conditions: 'Use reduced programme only if cultivar resistance, low inoculum and low weather risk align.', notes: 'PIWI is reduced-spray, not no-spray.' },
  { id: 'piwi_prebloom_safety', program: 'piwi-reduced', name: 'PIWI pre-bloom safety check', bbchFrom: 55, bbchTo: 68, targetDiseases: ['downy_mildew', 'powdery_mildew', 'black_rot'], products: { organic: ['sulfur/copper if high risk'], conventional: ['single strategic protectant if high risk and permitted'] }, conditions: 'Use if repeated wetness, visible lesions, black rot history, or susceptible PIWI notes.', notes: 'Black rot can be the weak point of mildew-resistant cultivars.' },
  { id: 'piwi_late_rot', program: 'piwi-reduced', name: 'PIWI late-season rot and canopy check', bbchFrom: 77, bbchTo: 89, targetDiseases: ['botrytis_bunch_rot', 'downy_mildew'], products: { organic: ['biocontrols if risk', 'sanitation/canopy work'], conventional: ['Botrytis product only if strong risk/label/PHI'] }, conditions: 'Compact clusters, heavy rain, wasp/bird damage or late harvest.', notes: 'Reduced programme should still monitor Botrytis and downy mildew canopy loss.' }
];

/* -------------------------------------------------------------------------- */
/* 5. SOIL INTERPRETATION                                                     */
/* -------------------------------------------------------------------------- */

export type USDATexture =
  | 'sand' | 'loamy sand' | 'sandy loam' | 'loam' | 'silt loam' | 'silt'
  | 'sandy clay loam' | 'clay loam' | 'silty clay loam'
  | 'sandy clay' | 'silty clay' | 'clay';

/**
 * USDA soil texture classification.
 * Input percentages should sum approximately to 100.
 * This follows the common USDA triangle decision logic used in many open tools.
 */
export function classifyUSDATexture(sand: number, silt: number, clay: number): USDATexture {
  const total = sand + silt + clay;
  if (Math.abs(total - 100) > 2) {
    throw new Error(`Sand+silt+clay should sum to ~100, got ${total}`);
  }

  if (silt + 1.5 * clay < 15) return 'sand';
  if (silt + 1.5 * clay >= 15 && silt + 2 * clay < 30) return 'loamy sand';
  if ((clay >= 7 && clay < 20 && sand > 52 && silt + 2 * clay >= 30) || (clay < 7 && silt < 50 && silt + 2 * clay >= 30)) return 'sandy loam';
  if (clay >= 7 && clay < 27 && silt >= 28 && silt < 50 && sand <= 52) return 'loam';
  if ((silt >= 50 && clay >= 12 && clay < 27) || (silt >= 50 && silt < 80 && clay < 12)) return 'silt loam';
  if (silt >= 80 && clay < 12) return 'silt';
  if (clay >= 20 && clay < 35 && silt < 28 && sand > 45) return 'sandy clay loam';
  if (clay >= 27 && clay < 40 && sand > 20 && sand <= 45) return 'clay loam';
  if (clay >= 27 && clay < 40 && sand <= 20) return 'silty clay loam';
  if (clay >= 35 && sand > 45) return 'sandy clay';
  if (clay >= 40 && silt >= 40) return 'silty clay';
  return 'clay';
}

export const SOIL_TEXTURE_INTERPRETATION: Record<USDATexture, {
  waterRetention: 'very-low' | 'low' | 'medium' | 'high' | 'very-high';
  droughtRisk: 'very-low' | 'low' | 'medium' | 'high' | 'very-high';
  waterloggingRisk: 'very-low' | 'low' | 'medium' | 'high' | 'very-high';
  vineyardImplications: string[];
  wineStyleHeuristic: string;
  fertilizationHeuristic: string;
}> = {
  'sand': { waterRetention: 'very-low', droughtRisk: 'very-high', waterloggingRisk: 'very-low', vineyardImplications: ['Rapid drainage', 'Low nutrient buffering', 'High irrigation sensitivity'], wineStyleHeuristic: 'Often earlier warming and lighter canopy unless irrigated/fertile.', fertilizationHeuristic: 'Use split applications; monitor K/Mg/N leaching risk.' },
  'loamy sand': { waterRetention: 'low', droughtRisk: 'high', waterloggingRisk: 'low', vineyardImplications: ['Fast drainage', 'Low-moderate vigour'], wineStyleHeuristic: 'Can produce earlier, lighter styles but drought can limit yield.', fertilizationHeuristic: 'Split nutrients; organic matter improvement valuable.' },
  'sandy loam': { waterRetention: 'medium', droughtRisk: 'medium', waterloggingRisk: 'low', vineyardImplications: ['Good workability', 'Moderate water capacity'], wineStyleHeuristic: 'Balanced if rooting depth is adequate.', fertilizationHeuristic: 'Moderate buffering; verify soil test before amendments.' },
  'loam': { waterRetention: 'medium', droughtRisk: 'low', waterloggingRisk: 'medium', vineyardImplications: ['Generally favourable', 'Balanced water/nutrient holding'], wineStyleHeuristic: 'Can support balanced vine growth and consistent ripening.', fertilizationHeuristic: 'Standard soil-test driven approach.' },
  'silt loam': { waterRetention: 'high', droughtRisk: 'low', waterloggingRisk: 'medium', vineyardImplications: ['Good water holding', 'Can compact/crust', 'Erosion risk on slopes'], wineStyleHeuristic: 'Can support vigour; canopy control may be needed.', fertilizationHeuristic: 'Watch vigour and N; maintain structure/cover.' },
  'silt': { waterRetention: 'high', droughtRisk: 'low', waterloggingRisk: 'medium', vineyardImplications: ['High water holding', 'Erosion/structure sensitivity'], wineStyleHeuristic: 'Vigour risk if fertile; requires canopy management.', fertilizationHeuristic: 'Avoid excess N; protect structure.' },
  'sandy clay loam': { waterRetention: 'medium', droughtRisk: 'medium', waterloggingRisk: 'medium', vineyardImplications: ['Moderate retention', 'Can harden when dry'], wineStyleHeuristic: 'Potential concentration if water is balanced.', fertilizationHeuristic: 'Monitor K fixation/availability depending mineralogy.' },
  'clay loam': { waterRetention: 'high', droughtRisk: 'low', waterloggingRisk: 'high', vineyardImplications: ['High water/nutrient holding', 'Compaction risk', 'Slow spring warming'], wineStyleHeuristic: 'Can produce structured wines but vigour/rot risk if wet.', fertilizationHeuristic: 'Avoid over-fertilisation; manage drainage and structure.' },
  'silty clay loam': { waterRetention: 'high', droughtRisk: 'low', waterloggingRisk: 'high', vineyardImplications: ['High water holding', 'Compaction and drainage concerns'], wineStyleHeuristic: 'May delay ripening in cool/wet sites; canopy control important.', fertilizationHeuristic: 'Drainage/structure before nutrients.' },
  'sandy clay': { waterRetention: 'high', droughtRisk: 'medium', waterloggingRisk: 'medium', vineyardImplications: ['High clay but sand macropores', 'Structure-dependent drainage'], wineStyleHeuristic: 'Can stress vines when dry and waterlog when compacted.', fertilizationHeuristic: 'Use soil tests; maintain organic matter/structure.' },
  'silty clay': { waterRetention: 'very-high', droughtRisk: 'low', waterloggingRisk: 'very-high', vineyardImplications: ['Heavy soil', 'Slow drainage', 'Compaction risk'], wineStyleHeuristic: 'High vigour and disease pressure if wet; site selection critical.', fertilizationHeuristic: 'Prioritise drainage, cover crops and structure.' },
  'clay': { waterRetention: 'very-high', droughtRisk: 'low', waterloggingRisk: 'very-high', vineyardImplications: ['Very high water holding', 'Can be cold/wet in spring', 'Root oxygen risk'], wineStyleHeuristic: 'Can give concentration in warm/dry years but high risk in wet cool sites.', fertilizationHeuristic: 'Drainage and physical structure are central; avoid blanket amendments.' }
};

export const SOIL_PH_INTERPRETATION = [
  { min: 0, max: 5.0, label: 'very acidic', appRisk: 'high', interpretation: 'High risk of Al/Mn toxicity and reduced P, Ca, Mg availability; liming may be needed after soil test.' },
  { min: 5.0, max: 5.5, label: 'acidic', appRisk: 'medium-high', interpretation: 'Below the common optimum for grapes; P/Ca/Mg availability can be constrained.' },
  { min: 5.5, max: 6.5, label: 'optimal-to-slightly-acidic', appRisk: 'low', interpretation: 'Commonly cited optimal range for grapevine nutrient balance.' },
  { min: 6.5, max: 7.5, label: 'neutral-to-slightly-alkaline', appRisk: 'low-medium', interpretation: 'Generally workable; monitor Fe/Mn/Zn availability as pH rises.' },
  { min: 7.5, max: 8.0, label: 'alkaline', appRisk: 'medium', interpretation: 'Iron chlorosis and micronutrient availability risk increase, especially on calcareous soils/rootstock mismatch.' },
  { min: 8.0, max: 14, label: 'very alkaline', appRisk: 'high', interpretation: 'High risk of Fe/Zn/Mn deficiencies and depressed vine performance; rootstock and soil chemistry critical.' }
] as const;

export const ORGANIC_CARBON_GKG_INTERPRETATION = [
  { min: 0, max: 10, label: 'very low', implication: 'Low biological/structural buffering; cover crops/compost strategy may be useful if vigour permits.' },
  { min: 10, max: 20, label: 'low', implication: 'Typical degraded/mineral vineyard soil range; monitor structure and water holding.' },
  { min: 20, max: 30, label: 'medium', implication: 'Generally adequate for many vineyard soils; interpret by texture and region.' },
  { min: 30, max: 50, label: 'high', implication: 'Good organic carbon; watch excessive vigour only if N/mineralisation is high.' },
  { min: 50, max: 999, label: 'very high', implication: 'High organic matter/peaty or unusual context; verify with local soil test and drainage assessment.' }
] as const;

export const CLAY_PERCENT_INTERPRETATION = [
  { min: 0, max: 10, waterRetention: 'low', droughtRisk: 'high', waterloggingRisk: 'low', note: 'Light soil; stress can develop quickly during dry hot weeks.' },
  { min: 10, max: 20, waterRetention: 'medium-low', droughtRisk: 'medium-high', waterloggingRisk: 'low-medium', note: 'Often workable for vines if rooting depth and organic matter are adequate.' },
  { min: 20, max: 35, waterRetention: 'medium-high', droughtRisk: 'medium-low', waterloggingRisk: 'medium', note: 'Potentially balanced but compaction/drainage should be checked.' },
  { min: 35, max: 45, waterRetention: 'high', droughtRisk: 'low', waterloggingRisk: 'high', note: 'Heavy soil; risk shifts toward waterlogging, vigour and delayed ripening.' },
  { min: 45, max: 100, waterRetention: 'very-high', droughtRisk: 'low', waterloggingRisk: 'very-high', note: 'Very heavy; drainage, structure and root oxygen are major constraints.' }
] as const;

/* -------------------------------------------------------------------------- */
/* 6. WEATHER THRESHOLDS                                                      */
/* -------------------------------------------------------------------------- */

export const WEATHER_THRESHOLDS = {
  frostByBBCH: [
    // Approx. mapped from grape critical temperature stage tables, 30 min exposure.
    // Fahrenheit source values converted to Celsius. Use as warning thresholds, not exact mortality prediction.
    { bbch: 5, stage: 'wool stage / first swell equivalent', tempC_10pctKill: -10.5, tempC_90pctKill: -19.4, exposureMin: 30, note: 'Early swollen buds can tolerate lower temperatures than green tissue; wet buds are more vulnerable.' },
    { bbch: 7, stage: 'full swell / late swell equivalent', tempC_10pctKill: -6.1, tempC_90pctKill: -12.2, exposureMin: 30, note: 'Use more conservative alert if wet tissue or advective freeze.' },
    { bbch: 9, stage: 'bud burst', tempC_10pctKill: -3.9, tempC_90pctKill: -8.9, exposureMin: 30, note: 'Green tissue visible; frost risk becomes operationally important.' },
    { bbch: 11, stage: 'first leaf unfolded', tempC_10pctKill: -2.8, tempC_90pctKill: -6.1, exposureMin: 30, note: 'Tender leaf/shoot tissue vulnerable; radiative frost in low spots can damage before station temp reaches threshold.' },
    { bbch: 53, stage: 'inflorescences visible / pre-bloom growth', tempC_10pctKill: -2.2, tempC_90pctKill: -3.3, exposureMin: 30, note: 'Use conservative rule for green shoots/inflorescences: injury can begin around -1 to -2 °C depending conditions.' }
  ],
  waterStress: {
    method: 'Use rolling crop water balance rather than raw ETo alone: ETo minus effective rainfall, adjusted by soil texture/rooting depth and growth stage.',
    etoDailyAlertByTextureMm: [
      { textureGroup: 'sand/loamy sand', moderateStressIfEToMmDay: 4.0, highStressIfEToMmDay: 5.5, note: 'Light soils have low storage; stress can appear after a few hot dry days.' },
      { textureGroup: 'sandy loam/loam', moderateStressIfEToMmDay: 4.5, highStressIfEToMmDay: 6.0, note: 'Balance with rainfall and rooting depth; do not trigger irrigation from one day alone.' },
      { textureGroup: 'silt loam/clay loam', moderateStressIfEToMmDay: 5.0, highStressIfEToMmDay: 6.5, note: 'Higher storage but waterlogging/compaction can mimic drought symptoms.' },
      { textureGroup: 'clay/silty clay', moderateStressIfEToMmDay: 5.0, highStressIfEToMmDay: 7.0, note: 'High storage but extraction can be limited by structure; check soil moisture before irrigating.' }
    ],
    visibleSymptoms: [
      'Tendrils wilting before leaves.',
      'Leaves angle downward, lose turgor or show marginal scorch in severe cases.',
      'Shoot growth slows or stops earlier than expected.',
      'Basal leaves yellow/drop under prolonged stress.',
      'Berries may remain small; ripening may stall under severe stress.'
    ],
    irrigationTriggerLogic: [
      'If irrigation exists, trigger “check soil moisture” after 5–7 rainless days with high ETo on light soils.',
      'During fruit set to veraison, avoid severe stress unless deficit irrigation is intentional and user-selected.',
      'After veraison, moderate controlled stress may be acceptable for wine quality depending cultivar/style; do not automatically recommend irrigation.'
    ]
  },
  heat: {
    photosynthesis: [
      { tempC: 30, level: 'watch', note: 'Near upper optimal range for many cultivars depending acclimation and water status.' },
      { tempC: 35, level: 'moderate-risk', note: 'Photosynthesis commonly declines; water stress and high VPD amplify impact.' },
      { tempC: 40, level: 'high-risk', note: 'Severe heat stress risk; sunburn and berry composition effects likely under exposed fruit.' },
      { tempC: 43, level: 'extreme-risk', note: 'Very high risk of sunburn/desiccation, especially exposed berries and low humidity.' }
    ],
    sunburnRisk: [
      { condition: 'Air temp ≥ 35 °C + exposed clusters + recent leaf removal', risk: 'high' },
      { condition: 'Air temp ≥ 40 °C or heatwave multiple days + high radiation', risk: 'very-high' },
      { condition: 'Sudden exposure of shaded fruit shortly before heat event', risk: 'very-high' }
    ],
    aromaAndCompositionNotes: [
      'High temperature can reduce acidity through respiration and alter phenolic/anthocyanin accumulation.',
      'Monoterpene/aroma retention can suffer under heat depending cultivar and exposure; app should avoid precise “degradation above X” claims unless cultivar-specific source is added.',
      'Heat + water stress can stall sugar accumulation or accelerate dehydration, changing apparent Brix.'
    ]
  },
  windSpray: {
    kmh: [
      { min: 0, max: 3, status: 'avoid-calm-inversion-risk', note: 'Dead calm can indicate inversion and unpredictable drift.' },
      { min: 3, max: 10, status: 'preferred-window', note: 'Often good practical range if wind is away from sensitive areas.' },
      { min: 10, max: 15, status: 'caution', note: 'Drift risk increases; use drift-reducing nozzles and check label.' },
      { min: 15, max: 20, status: 'high-caution', note: 'Many guidance documents advise avoiding above roughly 15–20 km/h depending equipment/label.' },
      { min: 20, max: 999, status: 'do-not-spray', note: 'High drift risk; generally unsuitable.' }
    ],
    mechanicalDamage: [
      { windKmh: 40, note: 'Young shoots may suffer breakage if loosely attached or fast-growing.' },
      { windKmh: 60, note: 'High risk of shoot breakage, trellis rubbing and canopy damage.' },
      { windKmh: 80, note: 'Severe storm risk; inspect trellis, broken shoots and clusters.' }
    ]
  }
} as const;

/* -------------------------------------------------------------------------- */
/* 7. APP IMPLEMENTATION NOTES                                                */
/* -------------------------------------------------------------------------- */

export const IMPLEMENTATION_NOTES = {
  firstReleaseMustInclude: [
    'Do not claim “professional diagnosis confirmed” from image alone.',
    'Show confidence and alternative hypotheses for every scan.',
    'Let users select cultivar; cultivar modifies risk, not diagnosis certainty.',
    'Weather, soil and BBCH should modify recommendations.',
    'Include manual override: “I confirmed symptoms in field”.',
    'Add “check local label/current registration” before any treatment output.'
  ],
  recommendedFirstDropdown: [
    'Regent', 'Rondo', 'Solaris', 'Johanniter', 'Muscaris', 'Souvignier Gris',
    'Cabernet Cortis', 'Hibernal', 'Seyval Blanc', 'Marechal Foch', 'Léon Millot',
    'Bianca', 'Jutrzenka', 'Riesling', 'Chardonnay', 'Pinot Noir', 'Pinot Gris',
    'Pinot Blanc', 'Sauvignon Blanc', 'Gewürztraminer', 'Müller-Thurgau',
    'Grüner Veltliner', 'Zweigelt', 'Blaufränkisch'
  ],
  futureDataWork: [
    'Replace estimated susceptibility with cultivar-specific sourced ratings from COBORU/Agroscope/Freiburg/PIWI datasets where terms are comparable.',
    'Add country-specific plant protection product lookup from Polish register if legal/safe.',
    'Add cultivar synonym normalisation through VIVC IDs.',
    'Add local disease observations from pilot vineyards to calibrate risk thresholds.',
    'Add image dataset tags: leaf upper/lower, shoot, berry, cluster, canopy, uncertain.'
  ]
} as const;



/* -------------------------------------------------------------------------- */
/* 8. PRODUCTION EXTENSION MODULES v1.0                                       */
/* -------------------------------------------------------------------------- */

export interface KBSourceReference {
  id: string;
  label: string;
  scope: string;
  url: string;
  confidence: SourceConfidence;
  notes: string;
}

export interface ExpandedDiseaseProfile {
  id: string;
  name: string;
  namePL: string;
  pathogen: string;
  type: string;
  regionalRelevance: string;
  affectedParts: string[];
  visualSymptoms: string[];
  weatherTriggers: string[];
  bbchRiskWindows: [number, number][];
  appAction: string;
  confusionWith: string[];
  sources: string[];
}

export interface VarietyDiseaseDetail {
  variety: string;
  susceptibility: {
    downyMildew: RiskScale1to9;
    powderyMildew: RiskScale1to9;
    botrytis: RiskScale1to9;
    blackRot: RiskScale1to9;
    phomopsis: RiskScale1to9;
  };
  resistanceMechanisms?: string[];
  bunchArchitecture: string;
  skinThickness: SkinThickness | string;
  varietySpecificSymptoms: {
    disease: string;
    symptom: string;
    note: string;
  }[];
  criticalWindows: {
    bbchFrom: number;
    bbchTo: number;
    disease: string;
    riskNote: string;
  }[];
  sprayIntervalDays: {
    program: 'conventional' | 'organic' | 'piwi-reduced';
    intervalDays: number;
    note: string;
  }[];
  fieldNotesPolishCE: string;
  dataConfidence: SourceConfidence;
  sources: string[];
}

export interface VarietyGroupTask {
  bbchFrom: number;
  bbchTo: number;
  varietyGroup: 'piwi-high-resistance' | 'piwi-moderate' | 'classic-susceptible' | 'compact-bunch' | 'loose-bunch';
  task: string;
  rationale: string;
  urgency: 'immediate' | 'this-week' | 'plan-ahead';
  timingPrecision: string;
  sources: string[];
}

export interface RegionalPressureMonth {
  month: number;
  disease: string;
  pressureBaseline: 'none' | 'low' | 'medium' | 'high' | 'unknown';
  typicalBBCH: number;
  polishRegionalNote: string;
  trendSinceClimateChange: 'increasing' | 'stable' | 'decreasing' | 'unknown';
  sources: string[];
}

export interface SprayProduct {
  activeIngredient: string;
  brandExamples: string[];
  targetDiseases: string[];
  fracCode: string;
  resistanceRisk: 'low' | 'medium' | 'medium-high' | 'high' | 'low-medium';
  organicCertified: boolean;
  euRegistered: boolean;
  polishRegistrationStatus: 'confirmed' | 'likely' | 'check-local' | 'not-registered';
  preHarvestIntervalDays: number | null;
  efficacyNote: string;
  mixingNote?: string;
  sources: string[];
}

export interface NutrientDeficiency {
  nutrient: string;
  symbol: string;
  leafSymptoms: string[];
  affectedLeafZone: 'interveinal' | 'margin' | 'whole-leaf' | 'young-leaves' | 'old-leaves' | 'shoot-tip';
  colorPattern: string;
  confusionWith: string[];
  varietiesMostAffected: string[];
  seasonPeak: string;
  soilPredisposition: string;
  correctionApproach: string;
  sources: string[];
}

export interface VarietyWinemakingProfile {
  variety: string;
  harvest: {
    brixMin: number;
    brixMax: number;
    phMin: number;
    phMax: number;
    taGlPerLMin: number;
    taGlPerLMax: number;
    alcoholPotentialPct: number;
    note: string;
  };
  fermentation: {
    tempRangeCelsius: [number, number];
    durationDays: [number, number];
    recommendedYeastStrains: string[];
    maloLacticFermentation: 'recommended' | 'optional' | 'avoid' | 'depends-on-style';
    maloNote: string;
  };
  sulfiteManagement: {
    so2AtHarvestMgL: number;
    freeS02TargetMgL: number;
    note: string;
  };
  aging: {
    vesselOptions: string[];
    potentialMonths: [number, number];
    note: string;
  };
  polishCEChallenges: string;
  sources: string[];
}

export interface ExpertQAPair {
  id: string;
  category: string;
  question: string;
  expertAnswer: string;
  sources: string[];
  varietiesRelevant?: string[];
  bbchRelevant?: number[];
}

export interface ExtendedVarietyCandidate {
  name: string;
  type: ExtendedGrapeUseType;
  isPIWI: boolean;
  priority: string;
  suitabilityForPolandCE: string;
  ripeningEstimate: string;
  appUse: 'dropdown' | 'autocomplete';
  notes: string;
  sources: string[];
}

export type ExtendedGrapeUseType = 'white' | 'red' | 'rose' | 'table' | 'rootstock' | 'unknown';

export interface GeneralKnowledgeCard {
  id: string;
  domain: string;
  title: string;
  content: string;
  decisionUse: string;
  sources: string[];
}

export interface ConfidenceNote {
  area: string;
  confidence: string;
  note: string;
}

export const KB_SOURCE_REGISTRY_V1: KBSourceReference[] = [

  {
    "id": "VIVC_JKI_2026",
    "label": "Vitis International Variety Catalogue / Julius Kühn-Institut",
    "scope": "variety identity, synonyms, global diversity",
    "url": "https://www.vivc.de/",
    "confidence": "high",
    "notes": "Use VIVC IDs in future for synonym-normalisation; VIVC itself reports around 23,500 accessions/varieties/species/breeding lines."
  },
  {
    "id": "OIV_2025",
    "label": "OIV State of the World Vine and Wine Sector 2025",
    "scope": "global viticulture/wine context",
    "url": "https://www.oiv.int/",
    "confidence": "high",
    "notes": "Use for macro sector context only, not operational vineyard thresholds."
  },
  // --- obciete do publicznego repozytorium ---
  // Pelna baza liczy 23 wpisow; tu zostaly 2 pierwsze, zeby pokazac
  // ksztalt danych. Typy powyzej opisuja komplet.
];

export const EXPANDED_DISEASE_PROFILES_V1: ExpandedDiseaseProfile[] = [

  {
    "id": "anthracnose",
    "name": "Grape anthracnose",
    "namePL": "Antraknoza winorośli",
    "pathogen": "Elsinoë ampelina",
    "type": "fungus",
    "regionalRelevance": "medium in wet/hail-prone CE blocks; higher where infected wood remains",
    "affectedParts": [
      "leaves",
      "shoots",
      "berries",
      "rachis"
    ],
    "visualSymptoms": [
      "sunken dark lesions with grey centres on shoots and berries",
      "shot-hole leaf lesions after necrotic centres fall out",
      "bird's-eye berry lesions",
      "cane cracking where lesions coalesce"
    ],
    "weatherTriggers": [
      "rain-splash during early shoot growth",
      "warm wet periods after budbreak",
      "hail/wounding increases severity"
    ],
    "bbchRiskWindows": [
      [
        7,
        19
      ],
      [
        53,
        75
      ]
    ],
    "appAction": "Prioritise early scouting and sanitation; ask user if lesions are sunken with grey centres, because this separates anthracnose from black rot/Phomopsis.",
    "confusionWith": [
      "black_rot",
      "phomopsis_cane_leaf_spot",
      "hail_damage"
    ],
    "sources": [
      "Cornell_GrapeDiseases_2023",
      "Agrofagi_IOR_Winorosl"
    ]
  },
  {
    "id": "botryosphaeria_dieback",
    "name": "Botryosphaeria dieback",
    "namePL": "Zamieranie pędów i ramion winorośli / Botryosphaeria dieback",
    "pathogen": "Botryosphaeriaceae spp.",
    "type": "trunk-disease-complex",
    "regionalRelevance": "increasingly relevant in older or stressed vineyards; global trunk disease issue",
    "affectedParts": [
      "canes",
      "trunk",
      "cordons",
      "whole-vine"
    ],
    "visualSymptoms": [
      "dead spurs or cordon sections",
      "wedge-shaped wood necrosis in cross-section",
      "stunted shoots on one arm",
      "delayed budbreak on infected wood"
    ],
    "weatherTriggers": [
      "infection through pruning wounds during rain",
      "vine stress, drought, freeze injury or poor pruning wound protection"
    ],
    "bbchRiskWindows": [
      [
        91,
        5
      ]
    ],
    "appAction": "Do not diagnose from leaves alone; prompt user for wood cross-section/photo of cordon and pruning history.",
    "confusionWith": [
      "eutypa_dieback",
      "esca_complex",
      "winter_injury"
    ],
    "sources": [
      "Cornell_GrapeDiseases_2023",
      "OIV_2025"
    ]
  },
  // --- obciete do publicznego repozytorium ---
  // Pelna baza liczy 20 wpisow; tu zostaly 2 pierwsze, zeby pokazac
  // ksztalt danych. Typy powyzej opisuja komplet.
];

export const VARIETY_DISEASE_DETAILS_V1: VarietyDiseaseDetail[] = [

  {
    "variety": "Regent",
    "susceptibility": {
      "downyMildew": 3,
      "powderyMildew": 4,
      "botrytis": 5,
      "blackRot": 5,
      "phomopsis": 5
    },
    "resistanceMechanisms": [
      "Rpv3-type downy resistance reported in PIWI lineage",
      "partial powdery resistance; not immunity"
    ],
    "bunchArchitecture": "medium",
    "skinThickness": "thick",
    "varietySpecificSymptoms": [
      {
        "disease": "botrytis_bunch_rot",
        "symptom": "first symptoms are more likely on damaged/sunburned berries or after prolonged wetness",
        "note": "Looser bunch architecture improves airflow; Botrytis risk is lower but not absent under wet bloom/pre-harvest weather."
      },
      {
        "disease": "downy_mildew",
        "symptom": "oil spots on leaves remain the key early sign; cultivar modifies severity more than symptom identity",
        "note": "Image model should not rely on cultivar alone; use underside sporulation plus weather."
      },
      {
        "disease": "powdery_mildew",
        "symptom": "white-grey superficial mycelium on leaves/berries; berry scarring is most important around bloom to pea-size",
        "note": "Risk is highest when canopy is shaded and air is humid even without free water."
      }
    ],
    "criticalWindows": [
      {
        "bbchFrom": 53,
        "bbchTo": 75,
        "disease": "downy_mildew/powdery_mildew/black_rot",
        "riskNote": "Immediate pre-bloom to 4–6 weeks post-bloom is the decisive fruit protection window; do not loosen intervals in wet weather."
      },
      {
        "bbchFrom": 61,
        "bbchTo": 77,
        "disease": "botrytis_bunch_rot",
        "riskNote": "Bloom debris and bunch closure are key Botrytis moments; compact/late varieties need stronger hygiene."
      },
      {
        "bbchFrom": 9,
        "bbchTo": 19,
        "disease": "phomopsis_cane_leaf_spot",
        "riskNote": "Early shoot growth after rain is important where infected wood or previous symptoms exist."
      }
    ],
    "sprayIntervalDays": [
      {
        "program": "conventional",
        "intervalDays": 10,
        "note": "Use shorter intervals during rapid growth/rain; this is a risk interval, not a product-label interval."
      },
      {
        "program": "organic",
        "intervalDays": 7,
        "note": "Protectants wash off and need coverage; copper/sulfur legal limits and temperature safety apply."
      },
      {
        "program": "piwi-reduced",
        "intervalDays": 10,
        "note": "Reduced-spray only; PIWI does not mean no-spray. Tighten after repeated infection events."
      }
    ],
    "fieldNotesPolishCE": "Compactness is moderate; Botrytis risk increases if overcropped or late-harvested in humid Polish autumns.",
    "dataConfidence": "medium",
    "sources": [
      "VIVC_JKI_2026",
      "Cornell_OrganicGrapes_2014",
      "NorthernGrapes_2014",
      "Agrofagi_IOR_Winorosl",
      "InHort_Protection_2026"
    ]
  },
  {
    "variety": "Rondo",
    "susceptibility": {
      "downyMildew": 4,
      "powderyMildew": 5,
      "botrytis": 5,
      "blackRot": 6,
      "phomopsis": 5
    },
    "resistanceMechanisms": [
      "complex interspecific resistance; less robust than newer PIWI in some sites"
    ],
    "bunchArchitecture": "medium",
    "skinThickness": "medium",
    "varietySpecificSymptoms": [
      {
        "disease": "botrytis_bunch_rot",
        "symptom": "first symptoms are more likely on damaged/sunburned berries or after prolonged wetness",
        "note": "Looser bunch architecture improves airflow; Botrytis risk is lower but not absent under wet bloom/pre-harvest weather."
      },
      {
        "disease": "downy_mildew",
        "symptom": "oil spots on leaves remain the key early sign; cultivar modifies severity more than symptom identity",
        "note": "Image model should not rely on cultivar alone; use underside sporulation plus weather."
      },
      {
        "disease": "powdery_mildew",
        "symptom": "white-grey superficial mycelium on leaves/berries; berry scarring is most important around bloom to pea-size",
        "note": "Risk is highest when canopy is shaded and air is humid even without free water."
      }
    ],
    "criticalWindows": [
      {
        "bbchFrom": 53,
        "bbchTo": 75,
        "disease": "downy_mildew/powdery_mildew/black_rot",
        "riskNote": "Immediate pre-bloom to 4–6 weeks post-bloom is the decisive fruit protection window; do not loosen intervals in wet weather."
      },
      {
        "bbchFrom": 61,
        "bbchTo": 77,
        "disease": "botrytis_bunch_rot",
        "riskNote": "Bloom debris and bunch closure are key Botrytis moments; compact/late varieties need stronger hygiene."
      },
      {
        "bbchFrom": 9,
        "bbchTo": 19,
        "disease": "phomopsis_cane_leaf_spot",
        "riskNote": "Early shoot growth after rain is important where infected wood or previous symptoms exist."
      }
    ],
    "sprayIntervalDays": [
      {
        "program": "conventional",
        "intervalDays": 10,
        "note": "Use shorter intervals during rapid growth/rain; this is a risk interval, not a product-label interval."
      },
      {
        "program": "organic",
        "intervalDays": 7,
        "note": "Protectants wash off and need coverage; copper/sulfur legal limits and temperature safety apply."
      },
      {
        "program": "piwi-reduced",
        "intervalDays": 10,
        "note": "Reduced-spray only; PIWI does not mean no-spray. Tighten after repeated infection events."
      }
    ],
    "fieldNotesPolishCE": "Very early red; can accumulate sugar in Poland but needs canopy balance to avoid rot and vegetal notes.",
    "dataConfidence": "medium",
    "sources": [
      "VIVC_JKI_2026",
      "Cornell_OrganicGrapes_2014",
      "NorthernGrapes_2014",
      "Agrofagi_IOR_Winorosl",
      "InHort_Protection_2026"
    ]
  },
  // --- obciete do publicznego repozytorium ---
  // Pelna baza liczy 30 wpisow; tu zostaly 2 pierwsze, zeby pokazac
  // ksztalt danych. Typy powyzej opisuja komplet.
];

export const VARIETY_GROUP_TASKS_V1: VarietyGroupTask[] = [

  {
    "bbchFrom": 0,
    "bbchTo": 9,
    "varietyGroup": "piwi-high-resistance",
    "task": "Inspect overwintered canes, cordons and pruning wounds; record winter injury and trunk-disease flags.",
    "rationale": "Dormant-season decisions determine inoculum and bud survival before green-tissue risk begins. High-resistance PIWI blocks can reduce sprays but still require scouting for black rot, Phomopsis and breakthrough mildew.",
    "urgency": "plan-ahead",
    "timingPrecision": "Tighten to 24–48h before/after infection rain in high-risk windows; otherwise review weekly.",
    "sources": [
      "NorthernGrapes_2014",
      "Cornell_GrapeDiseases_2023",
      "InHort_Protection_2026"
    ]
  },
  {
    "bbchFrom": 0,
    "bbchTo": 9,
    "varietyGroup": "piwi-moderate",
    "task": "Inspect overwintered canes, cordons and pruning wounds; record winter injury and trunk-disease flags.",
    "rationale": "Dormant-season decisions determine inoculum and bud survival before green-tissue risk begins. Moderate PIWI/hybrid blocks need a risk-adapted programme rather than no-spray assumptions.",
    "urgency": "plan-ahead",
    "timingPrecision": "Tighten to 24–48h before/after infection rain in high-risk windows; otherwise review weekly.",
    "sources": [
      "NorthernGrapes_2014",
      "Cornell_GrapeDiseases_2023",
      "InHort_Protection_2026"
    ]
  },
  // --- obciete do publicznego repozytorium ---
  // Pelna baza liczy 40 wpisow; tu zostaly 2 pierwsze, zeby pokazac
  // ksztalt danych. Typy powyzej opisuja komplet.
];

export const REGIONAL_DISEASE_PRESSURE_CALENDAR_PL_CE_V1: RegionalPressureMonth[] = [

  {
    "month": 1,
    "disease": "downy_mildew",
    "pressureBaseline": "none",
    "typicalBBCH": 0,
    "polishRegionalNote": "Poland/CE baseline for month 1: use local weather to override. Typical BBCH around 0; regional timing shifts by site altitude, cultivar and season.",
    "trendSinceClimateChange": "unknown",
    "sources": [
      "Agrofagi_IOR_Winorosl",
      "InHort_Protection_2026",
      "OIV_2025"
    ]
  },
  {
    "month": 1,
    "disease": "powdery_mildew",
    "pressureBaseline": "none",
    "typicalBBCH": 0,
    "polishRegionalNote": "Poland/CE baseline for month 1: use local weather to override. Typical BBCH around 0; regional timing shifts by site altitude, cultivar and season.",
    "trendSinceClimateChange": "unknown",
    "sources": [
      "Agrofagi_IOR_Winorosl",
      "InHort_Protection_2026",
      "OIV_2025"
    ]
  },
  // --- obciete do publicznego repozytorium ---
  // Pelna baza liczy 108 wpisow; tu zostaly 2 pierwsze, zeby pokazac
  // ksztalt danych. Typy powyzej opisuja komplet.
];

export const SPRAY_PRODUCTS_CE_REFERENCE_V1: SprayProduct[] = [

  {
    "activeIngredient": "copper hydroxide / copper oxychloride / copper oxide",
    "brandExamples": [
      "Miedzian-type products",
      "Nordox-type products"
    ],
    "targetDiseases": [
      "downy_mildew",
      "black_rot",
      "anthracnose",
      "bacterial surface diseases"
    ],
    "fracCode": "M01",
    "resistanceRisk": "low",
    "organicCertified": true,
    "euRegistered": true,
    "polishRegistrationStatus": "check-local",
    "preHarvestIntervalDays": null,
    "efficacyNote": "Protectant; useful in organic downy programmes but limited curative activity and copper accumulation/legal limits matter.",
    "mixingNote": "Avoid phytotoxicity in sensitive conditions; follow label and organic copper limits.",
    "sources": [
      "EU_Organic_2021_1165",
      "EU_PesticidesDB_2026",
      "MRIRW_Register_2026",
      "InHort_Protection_2026"
    ]
  },
  {
    "activeIngredient": "sulfur",
    "brandExamples": [
      "Siarkol-type products",
      "Kumulus-type products",
      "Thiovit-type products"
    ],
    "targetDiseases": [
      "powdery_mildew",
      "eriophyid_mites"
    ],
    "fracCode": "M02",
    "resistanceRisk": "low",
    "organicCertified": true,
    "euRegistered": true,
    "polishRegistrationStatus": "check-local",
    "preHarvestIntervalDays": null,
    "efficacyNote": "Core protectant for powdery mildew; less effective in cool weather and can burn in high heat.",
    "mixingNote": "Avoid oil-adjacent applications and high-temperature use; check cultivar sensitivity.",
    "sources": [
      "EU_Organic_2021_1165",
      "Cornell_OrganicGrapes_2014",
      "MRIRW_Register_2026"
    ]
  },
  // --- obciete do publicznego repozytorium ---
  // Pelna baza liczy 16 wpisow; tu zostaly 2 pierwsze, zeby pokazac
  // ksztalt danych. Typy powyzej opisuja komplet.
];

export const NUTRIENT_DEFICIENCIES_V1: NutrientDeficiency[] = [

  {
    "nutrient": "Nitrogen",
    "symbol": "N",
    "leafSymptoms": [
      "general pale green to yellow canopy",
      "weak shoot growth and short internodes",
      "small leaves, reduced berry size under severe deficiency"
    ],
    "affectedLeafZone": "whole-leaf",
    "colorPattern": "uniform chlorosis, older leaves often first",
    "confusionWith": [
      "waterlogging",
      "root disease",
      "low vigour from crop overload"
    ],
    "varietiesMostAffected": [
      "high-cropping hybrids",
      "young vineyards",
      "Seyval Blanc"
    ],
    "seasonPeak": "spring to early summer, often visible before bloom if reserves are low",
    "soilPredisposition": "low organic matter, sandy soils, waterlogging that limits root uptake",
    "correctionApproach": "Confirm with petiole/leaf analysis; avoid late excessive N that increases vigour, Botrytis risk and poor wood ripening.",
    "sources": [
      "UCANR_Nutrition",
      "NCState_VineNutrition"
    ]
  },
  {
    "nutrient": "Phosphorus",
    "symbol": "P",
    "leafSymptoms": [
      "reduced growth",
      "dull dark leaves sometimes with purpling/reddening",
      "poor root growth in young vines"
    ],
    "affectedLeafZone": "old-leaves",
    "colorPattern": "dark green to reddish-purple, often not visually specific",
    "confusionWith": [
      "cold stress",
      "red cultivar senescence",
      "leafroll virus"
    ],
    "varietiesMostAffected": [
      "young vines on cold soils"
    ],
    "seasonPeak": "cool spring and early growth",
    "soilPredisposition": "low pH, cold wet soils, high fixation soils",
    "correctionApproach": "Use soil test; correct pH and placement before assuming foliar symptoms prove P deficiency.",
    "sources": [
      "UCANR_Nutrition",
      "NCState_VineNutrition"
    ]
  },
  // --- obciete do publicznego repozytorium ---
  // Pelna baza liczy 9 wpisow; tu zostaly 2 pierwsze, zeby pokazac
  // ksztalt danych. Typy powyzej opisuja komplet.
];

export const VARIETY_WINEMAKING_PROFILES_V1: VarietyWinemakingProfile[] = [

  {
    "variety": "Solaris",
    "harvest": {
      "brixMin": 20,
      "brixMax": 24,
      "phMin": 3.05,
      "phMax": 3.35,
      "taGlPerLMin": 6.0,
      "taGlPerLMax": 9.5,
      "alcoholPotentialPct": 12.5,
      "note": "Estimated CE target window: early aromatic dry/semi-dry white; watch acidity drop. Adjust by style, rot pressure and legal category."
    },
    "fermentation": {
      "tempRangeCelsius": [
        12,
        18
      ],
      "durationDays": [
        10,
        25
      ],
      "recommendedYeastStrains": [
        "neutral clean Saccharomyces cerevisiae",
        "aroma-enhancing strain for whites",
        "low-H2S robust strain if YAN is low",
        "native fermentation only with strong hygiene and monitoring"
      ],
      "maloLacticFermentation": "depends-on-style",
      "maloNote": "For reds, MLF usually stabilises and softens acid; for aromatic whites it can reduce freshness. AWRI notes MLF performs best around moderate temperatures and becomes riskier above ~25C."
    },
    "sulfiteManagement": {
      "so2AtHarvestMgL": 30,
      "freeS02TargetMgL": 25,
      "note": "Approximate decision-support starting point only; actual molecular SO2 depends on pH, wine style, microbial risk, legal limits and lab measurement."
    },
    "aging": {
      "vesselOptions": [
        "stainless steel",
        "optional old oak",
        "lees contact for texture"
      ],
      "potentialMonths": [
        3,
        18
      ],
      "note": "In Polish/CE climate, clean fruit and acid balance matter more than heavy oak for most small-winery styles."
    },
    "polishCEChallenges": "Cool-season acidity, rot pressure and vintage variability require flexible harvest and cellar decisions. Use lab data rather than style rules alone.",
    "sources": [
      "AWRI_MLF",
      "OIV_SO2",
      "UCANR_Nutrition",
      "OIV_2025"
    ]
  },
  {
    "variety": "Johanniter",
    "harvest": {
      "brixMin": 19,
      "brixMax": 22,
      "phMin": 3.05,
      "phMax": 3.35,
      "taGlPerLMin": 6.5,
      "taGlPerLMax": 10.0,
      "alcoholPotentialPct": 11.8,
      "note": "Estimated CE target window: Riesling-like cool climate profile; acidity is asset. Adjust by style, rot pressure and legal category."
    },
    "fermentation": {
      "tempRangeCelsius": [
        12,
        18
      ],
      "durationDays": [
        10,
        25
      ],
      "recommendedYeastStrains": [
        "neutral clean Saccharomyces cerevisiae",
        "aroma-enhancing strain for whites",
        "low-H2S robust strain if YAN is low",
        "native fermentation only with strong hygiene and monitoring"
      ],
      "maloLacticFermentation": "depends-on-style",
      "maloNote": "For reds, MLF usually stabilises and softens acid; for aromatic whites it can reduce freshness. AWRI notes MLF performs best around moderate temperatures and becomes riskier above ~25C."
    },
    "sulfiteManagement": {
      "so2AtHarvestMgL": 30,
      "freeS02TargetMgL": 25,
      "note": "Approximate decision-support starting point only; actual molecular SO2 depends on pH, wine style, microbial risk, legal limits and lab measurement."
    },
    "aging": {
      "vesselOptions": [
        "stainless steel",
        "optional old oak",
        "lees contact for texture"
      ],
      "potentialMonths": [
        3,
        18
      ],
      "note": "In Polish/CE climate, clean fruit and acid balance matter more than heavy oak for most small-winery styles."
    },
    "polishCEChallenges": "Cool-season acidity, rot pressure and vintage variability require flexible harvest and cellar decisions. Use lab data rather than style rules alone.",
    "sources": [
      "AWRI_MLF",
      "OIV_SO2",
      "UCANR_Nutrition",
      "OIV_2025"
    ]
  },
  // --- obciete do publicznego repozytorium ---
  // Pelna baza liczy 25 wpisow; tu zostaly 2 pierwsze, zeby pokazac
  // ksztalt danych. Typy powyzej opisuja komplet.
];

export const EXPERT_QA_PAIRS_V1: ExpertQAPair[] = [

  {
    "id": "qa_001",
    "category": "Disease identification",
    "question": "White powder appears on leaves and berries. Is it downy or powdery mildew?",
    "expertAnswer": "Powdery mildew usually appears as superficial white-grey powder on upper or lower surfaces and can scar young berries. Downy mildew starts as yellow oil spots on the upper leaf surface and produces white downy growth mainly on the underside after humid nights. Check underside sporulation and recent rain/leaf wetness before deciding.",
    "sources": [
      "Cornell_GrapeDiseases_2023",
      "Agrofagi_IOR_Winorosl"
    ],
    "varietiesRelevant": [],
    "bbchRelevant": [
      15,
      75
    ]
  },
  {
    "id": "qa_002",
    "category": "Disease identification",
    "question": "My leaves have yellow oil-like spots after rain. What should I check?",
    "expertAnswer": "Check the underside of the same spots early in the morning for white downy sporulation. If present after warm wet weather, downy mildew is likely; if absent, consider nutrient issues, herbicide injury or early black rot depending lesion shape.",
    "sources": [
      "Agrofagi_IOR_Winorosl",
      "Cornell_GrapeDiseases_2023"
    ],
    "varietiesRelevant": [],
    "bbchRelevant": []
  },
  // --- obciete do publicznego repozytorium ---
  // Pelna baza liczy 50 wpisow; tu zostaly 2 pierwsze, zeby pokazac
  // ksztalt danych. Typy powyzej opisuja komplet.
];

export const EXTENDED_VARIETY_CATALOG_PL_CE_V1: ExtendedVarietyCandidate[] = [

  {
    "name": "Regent",
    "type": "red",
    "isPIWI": true,
    "priority": "core-pl",
    "suitabilityForPolandCE": "core",
    "ripeningEstimate": "early/mid depending clone/site",
    "appUse": "dropdown",
    "notes": "Include for user selection; detailed disease/winemaking profile should be added before using for strong recommendations.",
    "sources": [
      "VIVC_JKI_2026",
      "KOWR_PL_2025"
    ]
  },
  {
    "name": "Rondo",
    "type": "red",
    "isPIWI": true,
    "priority": "core-pl",
    "suitabilityForPolandCE": "core",
    "ripeningEstimate": "early/mid depending clone/site",
    "appUse": "dropdown",
    "notes": "Include for user selection; detailed disease/winemaking profile should be added before using for strong recommendations.",
    "sources": [
      "VIVC_JKI_2026",
      "KOWR_PL_2025"
    ]
  },
  // --- obciete do publicznego repozytorium ---
  // Pelna baza liczy 136 wpisow; tu zostaly 2 pierwsze, zeby pokazac
  // ksztalt danych. Typy powyzej opisuja komplet.
];

export const GENERAL_VITICULTURE_OENOLOGY_KB_V1: GeneralKnowledgeCard[] = [

  {
    "id": "vine_balance",
    "domain": "viticulture",
    "title": "Vine balance",
    "content": "Operational recommendations should balance vegetative growth, crop load and ripening. Excess vigour increases humidity and disease pressure; excessive crop weakens ripening and winter hardiness.",
    "decisionUse": "Modify canopy, thinning and nitrogen recommendations.",
    "sources": [
      "UCANR_Nutrition",
      "Cornell_GrapeDiseases_2023"
    ]
  },
  {
    "id": "critical_fruit_window",
    "domain": "disease-management",
    "title": "Critical fruit infection window",
    "content": "Immediate pre-bloom through roughly 4–6 weeks post-bloom is the highest-value disease protection window for downy mildew, powdery mildew and black rot.",
    "decisionUse": "App should escalate risk and shorten review interval at BBCH 53–75.",
    "sources": [
      "NorthernGrapes_2014",
      "Cornell_GrapeDiseases_2023"
    ]
  },
  // --- obciete do publicznego repozytorium ---
  // Pelna baza liczy 10 wpisow; tu zostaly 2 pierwsze, zeby pokazac
  // ksztalt danych. Typy powyzej opisuja komplet.
];

export const CONFIDENCE_NOTES_V1: ConfidenceNote[] = [

  {
    "area": "Variety susceptibility ratings",
    "confidence": "medium-to-low",
    "note": "A single 1–9 scale across PIWI, hybrids and V. vinifera is a normalized app scale, not an official descriptor. Validate with COBORU/Agroscope/Freiburg/PIWI datasets and Polish field data before marketing as cultivar facts."
  },
  {
    "area": "Spray products and brand examples",
    "confidence": "medium",
    "note": "Active ingredients and brand examples are not legal recommendations. Polish registration, crop, pest, dose, PHI and organic status must be pulled from MRiRW/InHort/current labels before production release."
  },
  // --- obciete do publicznego repozytorium ---
  // Pelna baza liczy 6 wpisow; tu zostaly 2 pierwsze, zeby pokazac
  // ksztalt danych. Typy powyzej opisuja komplet.
];


export const VINE_COPILOT_KB_VERSION = {
  version: '1.0.0-production-candidate',
  generatedFor: 'Expo React Native local TypeScript bundle',
  geographicScope: 'Poland + Central Europe cool-temperate viticulture',
  legalSafetyRule: 'All plant-protection product outputs must be checked against current national register and product label before user-facing recommendation.',
  imageSafetyRule: 'Image diagnosis must always show confidence and alternative hypotheses; quarantine/virus/yellows symptoms require lab/official confirmation.',
  modules: [
    'DISEASE_PROFILES',
    'EXPANDED_DISEASE_PROFILES_V1',
    'CORE_GRAPE_VARIETIES',
    'EXTENDED_VARIETY_CATALOG_PL_CE_V1',
    'VARIETY_DISEASE_DETAILS_V1',
    'BBCH_GRAPEVINE',
    'REGIONAL_DISEASE_PRESSURE_CALENDAR_PL_CE_V1',
    'SPRAY_PROGRAM_STEPS',
    'SPRAY_PRODUCTS_CE_REFERENCE_V1',
    'SOIL_TEXTURE_INTERPRETATION',
    'NUTRIENT_DEFICIENCIES_V1',
    'WEATHER_THRESHOLDS',
    'VARIETY_WINEMAKING_PROFILES_V1',
    'EXPERT_QA_PAIRS_V1',
    'GENERAL_VITICULTURE_OENOLOGY_KB_V1',
    'CONFIDENCE_NOTES_V1'
  ]
} as const;
