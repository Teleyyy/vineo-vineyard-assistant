// Agronomic knowledge base for key grapevine diseases.
// Sources: EPPO guidelines, Agroscope Switzerland, IOR PIB Poland, UC Davis viticulture

export interface DiseaseProfile {
  id: string;
  name: string;
  namePL: string;
  pathogen: string;
  affectedParts: string[];
  symptoms: string[];
  favorableConditions: {
    tempMinC: number;
    tempMaxC: number;
    tempOptimalC: number;
    humidityMinPct: number;
    leafWetnessHoursMin: number;
    rainMmTrigger?: number;
    notes: string;
  };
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
    timingNote: string;
  };
  varietySusceptibilityNote: string;
}

export const DISEASE_KB: DiseaseProfile[] = [

  {
    id: 'downy_mildew',
    name: 'Downy Mildew',
    namePL: 'Mączniak rzekomy winorośli',
    pathogen: 'Plasmopara viticola',
    affectedParts: ['leaves (adaxial — oil spots)', 'leaves (abaxial — white sporulation)', 'shoots', 'flower clusters', 'berries (grey-white down)'],
    symptoms: [
      'Oily, yellow-green translucent spots on upper leaf surface (oil spots)',
      'White cottony sporulation on underside of leaves in humid conditions',
      'Infected berries turn brown and shrivel (leather rot)',
      'Shoot tips curl and turn brown ("shepherd\'s crook")',
      'Infected flower clusters turn brown and dry out',
    ],
    favorableConditions: {
      tempMinC: 10,
      tempMaxC: 30,
      tempOptimalC: 22,
      humidityMinPct: 95,
      leafWetnessHoursMin: 2,
      rainMmTrigger: 10,
      notes: 'Oospore germination (primary infection) requires accumulated rain ≥10mm over 3 days AND temperature ≥10°C AND grapevine at 4+ leaf stage. Secondary sporulation requires night temperature >12°C, humidity >95%, and ≥2h leaf wetness.',
    },
    epidemioModel: {
      name: "Müller 3-10 Rule (modified)",
      description: "Primary infection: 3 or more consecutive days with cumulative rainfall ≥10mm and mean temperature ≥10°C. Secondary infections follow 4–13 days after primary, governed by temperature (incubation period).",
      primaryInfectionRule: "72h rainfall ≥ 10mm AND mean temp ≥ 10°C → primary infection risk",
      secondaryInfectionRule: "Night temp > 12°C AND humidity > 90% AND leaf wetness → sporulation and secondary spread",
    },
    riskThresholds: {
      low:    "Temp <10°C or dry conditions. No immediate action needed.",
      medium: "Temp 10–20°C, humidity >65%, some rain. Monitor lower canopy. Consider preventive spray.",
      high:   "Temp >18°C, humidity >80%, rain ≥10mm in 3 days. Primary infection conditions met. Spray within 24–48h.",
    },
    prevention: [
      'Maintain open canopy — remove shoots and leaves for airflow',
      'Avoid overhead irrigation',
      'Spray preventively before forecast rain events >10mm',
      'Start protection at 4-leaf stage (BBCH 14)',
    ],
    treatment: {
      organic: ['Copper hydroxide', 'Copper oxychloride (Cuprofix, Funguran)', 'Copper sulphate (Bordeaux mixture)'],
      conventional: ['Fosetyl-Al (Aliette)', 'Dimethomorph (Acrobat)', 'Mandipropamid (Revus)', 'Metalaxyl-M + Mancozeb (Ridomil Gold)'],
      timingNote: 'Apply before rain when possible. Copper washes off in heavy rain — reapply after >20mm. Observe pre-harvest intervals. Rotate modes of action to prevent resistance.',
    },
    varietySusceptibilityNote: 'Vitis vinifera varieties are highly susceptible. PIWI interspecific varieties (Regent, Johanniter, Rondo, Solaris, Muscaris) carry Rpv resistance genes and show significantly reduced susceptibility — lower spray frequency required.',
  },
  {
    id: 'powdery_mildew',
    name: 'Powdery Mildew',
    namePL: 'Mączniak właściwy winorośli',
    pathogen: 'Erysiphe necator (syn. Uncinula necator)',
    affectedParts: ['young leaves (both surfaces)', 'shoots', 'grape berries', 'rachis'],
    symptoms: [
      'White-grey powdery fungal growth on both leaf surfaces',
      'Infected leaves curl, distort and may drop',
      'Berries infected early develop russeting, splitting and brown patches',
      'Characteristic dusty white coating on green shoot tips',
      'Berries infected at pea size show star-crack pattern',
    ],
    favorableConditions: {
      tempMinC: 10,
      tempMaxC: 35,
      tempOptimalC: 25,
      humidityMinPct: 40,
      leafWetnessHoursMin: 0,
      notes: 'Unlike downy mildew, powdery mildew does NOT require free water — it thrives in warm, dry conditions. Relative humidity 40–80% is sufficient. Conidia are killed by direct wetting. Risk highest with warm days + cool nights creating condensation.',
    },
    epidemioModel: {
      name: "Temperature threshold model",
      description: "Conidial germination and colony growth optimal at 18–28°C. Below 10°C and above 35°C development halts. Risk accumulates with degree-days above 10°C in the absence of heavy rainfall.",
      primaryInfectionRule: "Mean temp > 15°C for 5+ consecutive days, dry conditions → high risk. Primary inoculum from bark-overwintering chasmothecia.",
      secondaryInfectionRule: "Each 10°C increase roughly halves generation time. Warm dry summers with moderate humidity allow rapid epidemic development.",
    },
    riskThresholds: {
      low:    "Temp <10°C or heavy rain (>20mm washes spores). Low risk.",
      medium: "Temp 15–25°C, RH 50–70%, dry spell >5 days. Monitor shoot tips and young leaves.",
      high:   "Temp >20°C, dry period >10 days, humid nights. High risk — especially at flowering and berry set.",
    },
    prevention: [
      'Leaf removal to improve canopy airflow and light penetration',
      'Avoid excessive nitrogen — soft growth is more susceptible',
      'Start protection from bud burst in susceptible varieties',
      'Apply sulphur at temperatures above 10°C and below 30°C',
    ],
    treatment: {
      organic: ['Sulphur (wettable sulphur, micronised sulphur) — very effective', 'Potassium bicarbonate (Armicarb)', 'Neem oil'],
      conventional: ['Tebuconazole (Folicur)', 'Myclobutanil (Rally)', 'Trifloxystrobin (Flint)', 'Quinoxyfen (Quintec)'],
      timingNote: 'Sulphur is the cornerstone of organic and conventional programmes. Do NOT apply sulphur above 30°C (phytotoxic). Reapply every 10–14 days or after rain. DMI fungicides at 7-day intervals for high pressure.',
    },
    varietySusceptibilityNote: 'Muscat varieties and thin-skinned V. vinifera are most susceptible. PIWI varieties with Ren genes (e.g. Muscaris, Solaris) have strong powdery mildew resistance. Regent and Rondo are moderately resistant.',
  },
  // --- obciete do publicznego repozytorium ---
  // Pelna baza liczy 4 wpisow; tu zostaly 2 pierwsze, zeby pokazac
  // ksztalt danych. Typy powyzej opisuja komplet.
];

export function getDiseaseById(id: string): DiseaseProfile | undefined {
  return DISEASE_KB.find((d) => d.id === id);
}
