/**
 * VINEO — R5 Weather Indicators for Viticulture
 * Sprint R5 output: data/kb/weatherIndicators.ts
 *
 * Scope:
 * - Poland + Central Europe (cool/temperate Cfb/Dfb viticulture)
 * - Portugal proof-of-concept compatibility
 * - Mobile decision-support, not certified agronomic or legal advice
 *
 * Core principle:
 * These indicators translate modelled weather data into operational vineyard signals:
 * phenology heat accumulation, disease infection windows, frost/heat/water stress,
 * sprayability and harvest weather risk. They are ordinal decision-support indicators,
 * not exact probabilities.
 */

export type IndicatorCategory =
  | "phenology"
  | "disease"
  | "spray_window"
  | "frost"
  | "heat"
  | "water"
  | "harvest"
  | "virtual_station";

export type IndicatorConfidence =
  | "validated_index"
  | "validated_model"
  | "extension_rule"
  | "expert_synthesis"
  | "estimated";

export type RiskLevel = "none" | "low" | "medium" | "high" | "very_high";

export interface WeatherIndicatorSource {
  id: string;
  title: string;
  institution: string;
  sourceType:
    | "academic"
    | "extension"
    | "regulatory"
    | "industry_dss"
    | "textbook_method"
    | "technical_documentation";
  region: "global" | "EU" | "PL" | "PT" | "US" | "AU" | "CE";
  reliability: "high" | "medium" | "contextual";
  url: string;
  notes: string;
}

export interface IndicatorThreshold {
  label: string;
  rule: string;
  interpretation: string;
  riskLevel?: RiskLevel;
  sourceIds: string[];
}

export interface ViticultureWeatherIndicator {
  id: string;
  name: string;
  namePL: string;
  category: IndicatorCategory;
  confidence: IndicatorConfidence;
  formulaOrRule: string;
  formulaCode?: string;
  requiredInputs: string[];
  optionalInputs?: string[];
  thresholds: IndicatorThreshold[];
  appUse: string;
  limitations: string[];
  userFacingCautionPL: string;
  implementationNotes: string[];
  sources: string[];
}

export interface RegionalClimateReference {
  id: string;
  regionName: string;
  country: "PL" | "PT" | "CE";
  indicatorId: string;
  valueLabel: string;
  valueRange?: [number, number];
  representativeValue?: number;
  interpretation: string;
  confidence: "high" | "medium" | "low";
  sources: string[];
}

export interface BBCHFrostThreshold {
  bbch: number;
  stage: string;
  stagePL: string;
  damageStartsC: number;
  severeRiskC?: number;
  exposureDurationMin?: number;
  interpretation: string;
  confidence: "high" | "medium" | "low";
  sources: string[];
}

export interface SprayWindowDecisionRule {
  id: string;
  input: string;
  good: string;
  caution: string;
  bad: string;
  reason: string;
  sources: string[];
}

export interface DiseaseWeatherWindow {
  diseaseId: string;
  name: string;
  namePL: string;
  bbchRiskWindow: [number, number];
  primaryWeatherWindow?: string;
  secondaryWeatherWindow?: string;
  temperatureWindowC: [number, number] | null;
  optimumC?: [number, number];
  wetnessOrHumidityRequirement: string;
  appTrigger: string;
  confidence: IndicatorConfidence;
  limitations: string[];
  sources: string[];
}

export const R5_WEATHER_SOURCE_REGISTRY: WeatherIndicatorSource[] = [

  {
    id: "OIV_Zoning_2012",
    title: "OIV guidelines for vitiviniculture zoning methodologies",
    institution: "International Organisation of Vine and Wine (OIV)",
    sourceType: "regulatory",
    region: "global",
    reliability: "high",
    url: "https://www.oiv.int/node/3271/download/pdf",
    notes:
      "OIV zoning methodology reference listing GDD, Winkler, Huglin, ET0, water balance and humidification duration among relevant viticultural zoning variables.",
  },
  {
    id: "Amerine_Winkler_GDD",
    title: "Winkler Index / Growing Degree Days base 10°C, April–October",
    institution: "UC Davis tradition / Amerine & Winkler; summarized in climate-viticulture literature",
    sourceType: "textbook_method",
    region: "global",
    reliability: "high",
    url: "https://www.climateofwine.com/_files/ugd/07f66e_ec9cd9ce134940e6b7e31dd0f9730bc1.pdf?index=true",
    notes:
      "The Winkler heat summation system uses base 10°C growing degree days over April–October in the Northern Hemisphere. It is widely used for broad viticultural climate classification but is coarse for site-level decisions.",
  },
  // --- obciete do publicznego repozytorium ---
  // Pelna baza liczy 30 wpisow; tu zostaly 2 pierwsze, zeby pokazac
  // ksztalt danych. Typy powyzej opisuja komplet.
];

export const R5_VITICULTURE_WEATHER_INDICATORS: ViticultureWeatherIndicator[] = [

  {
    id: "gdd10_daily_apr_oct",
    name: "Growing Degree Days, base 10°C, daily method",
    namePL: "Suma temperatur aktywnych GDD10 — metoda dzienna",
    category: "phenology",
    confidence: "validated_index",
    formulaOrRule:
      "For each day from 1 April to 31 October in the Northern Hemisphere: max(((Tmax + Tmin) / 2) - 10, 0). Sum all daily positive values. This is the Winkler-style GDD10 indicator.",
    formulaCode:
      "dailyGDD10 = Math.max(((tMaxC + tMinC) / 2) - 10, 0); seasonGDD10 = sum(dailyGDD10 from Apr 1 to Oct 31)",
    requiredInputs: ["dailyTmaxC", "dailyTminC", "date"],
    optionalInputs: ["manualSeasonStart", "manualSeasonEnd", "countryPack"],
    thresholds: [
      {
        label: "Too cool / below classic viticulture threshold",
        rule: "seasonGDD10 <= 850°C·d",
        interpretation:
          "Very marginal for Vitis vinifera; only very early or resistant hybrids may ripen reliably. In VINEO this should reduce ripening-safety scores for mid/late varieties.",
        riskLevel: "high",
        sourceIds: ["Amerine_Winkler_GDD"],
      },
      {
        label: "Winkler Region Ia — very cool",
        rule: "850 < seasonGDD10 <= 1111°C·d",
        interpretation:
          "Only very early varieties and many hybrids/PIWI are realistic. Good for cool-climate styles but high ripening risk for late vinifera.",
        riskLevel: "medium",
        sourceIds: ["Amerine_Winkler_GDD"],
      },
      {
        label: "Winkler Region Ib — cool",
        rule: "1111 < seasonGDD10 <= 1389°C·d",
        interpretation:
          "Early-ripening vinifera and many PIWI varieties become more feasible; late red varieties remain risky.",
        riskLevel: "low",
        sourceIds: ["Amerine_Winkler_GDD"],
      },
      {
        label: "Winkler Region II — cool to moderate",
        rule: "1389 < seasonGDD10 <= 1667°C·d",
        interpretation:
          "Early and mid-season varieties can ripen in suitable sites. For Polish/CE small vineyards, this is a strong zone for Riesling/Pinot-family/PIWI style planning.",
        riskLevel: "low",
        sourceIds: ["Amerine_Winkler_GDD"],
      },
      {
        label: "Winkler Region III — moderate warm",
        rule: "1667 < seasonGDD10 <= 1944°C·d",
        interpretation:
          "Mid to some later varieties become realistic; monitor heat and acid loss in warm sites.",
        riskLevel: "low",
        sourceIds: ["Amerine_Winkler_GDD"],
      },
      {
        label: "Winkler Region IV/V — warm to hot",
        rule: "seasonGDD10 > 1944°C·d",
        interpretation:
          "Warm climate signal. Relevant for many Portuguese regions; app should start considering heat/sunburn/acidity warnings rather than ripening risk only.",
        riskLevel: "medium",
        sourceIds: ["Amerine_Winkler_GDD", "Portugal_Jones_2012"],
      },
    ],
    appUse:
      "Use for broad ripening safety, variety recommendation, seasonal progress and comparison across years. Do not use as a precise BBCH predictor without local calibration.",
    limitations: [
      "GDD10 does not account for photoperiod, slope/aspect, canopy microclimate, soil water status, cultivar-specific base temperatures or extreme heat inhibition.",
      "Winkler classes were developed for broad climate zoning and may not transfer perfectly to small vineyards in Poland or Portugal.",
      "Mobile API data must use consistent date periods; April–October values are not directly comparable with April–September or custom periods.",
    ],
    userFacingCautionPL:
      "GDD pokazuje ogólną ilość ciepła w sezonie, ale nie gwarantuje dojrzałości konkretnej odmiany. Lokalny stok, gleba, zacienienie i pogoda przy zbiorze mogą zmienić wynik.",
    implementationNotes: [
      "Compute from API daily forecast/history where possible; for current season show accumulated-to-date and projected-to-season-end separately.",
      "For PL/CE use GDD primarily as ripening-safety and variety-fit score; for PT use GDD together with heat and water-stress indicators.",
      "Store seasonGDD10 per year to make the app feel locally intelligent without building a backend.",
    ],
    sources: ["OIV_Zoning_2012", "Amerine_Winkler_GDD", "Poland_Thermal_Conditions_2020"],
  },
  {
    id: "gdd10_hourly_approximation",
    name: "Growing Degree Days, base 10°C, hourly approximation",
    namePL: "GDD10 — metoda godzinowa",
    category: "phenology",
    confidence: "expert_synthesis",
    formulaOrRule:
      "For each hour: max(hourlyTempC - 10, 0) / 24. Sum hourly values over the selected period. This is useful when hourly API data are available and daily min/max are not stable.",
    formulaCode:
      "hourlyGDD10 = Math.max(tempC - 10, 0) / 24; periodGDD10 = sum(hourlyGDD10)",
    requiredInputs: ["hourlyTemperatureC", "timestamp"],
    optionalInputs: ["timezone", "countryPack"],
    thresholds: [
      {
        label: "Use same seasonal interpretation as daily GDD10",
        rule: "Compare accumulated hourly sum to Winkler/GDD thresholds only if period matches April–October and data are complete.",
        interpretation:
          "Hourly method is smoother for rolling forecasts and disease/phenology dashboards but seasonal climate classes should remain aligned with daily GDD convention.",
        riskLevel: "low",
        sourceIds: ["Amerine_Winkler_GDD"],
      },
    ],
    appUse:
      "Use for rolling phenology progress bars, near-real-time warmth accumulation and short-term projections where hourly API data are available.",
    limitations: [
      "Hourly GDD may differ from daily min/max GDD; do not mix methods in trend charts without labeling.",
      "Historical hourly weather may be unavailable or paid in some APIs.",
    ],
    userFacingCautionPL:
      "Wynik godzinowy może lekko różnić się od klasycznej sumy dziennej. Aplikacja używa go do bieżącego postępu sezonu, nie jako oficjalnej klasyfikacji klimatu.",
    implementationNotes: [
      "Use for 'season progress' card and for forecasted warmth over the next 7–16 days.",
      "Persist method label in storage so charts are not accidentally compared across different calculation methods.",
    ],
    sources: ["Amerine_Winkler_GDD", "OIV_Zoning_2012"],
  },
  // --- obciete do publicznego repozytorium ---
  // Pelna baza liczy 20 wpisow; tu zostaly 2 pierwsze, zeby pokazac
  // ksztalt danych. Typy powyzej opisuja komplet.
];

export const R5_DISEASE_WEATHER_WINDOWS: DiseaseWeatherWindow[] = [

  {
    diseaseId: "downy_mildew",
    name: "Downy mildew",
    namePL: "Mączniak rzekomy",
    bbchRiskWindow: [13, 79],
    primaryWeatherWindow:
      "~10 mm rain, temperature >=10°C over 24 h and susceptible green tissue; oospore maturity and free water matter in mechanistic models.",
    secondaryWeatherWindow:
      "High RH / near saturation, night or early morning wetness and existing lesions support sporulation and repeated cycles.",
    temperatureWindowC: [10, 30],
    optimumC: [20, 25],
    wetnessOrHumidityRequirement: "Rain/free water and estimated leaf wetness; underside sporulation after humid nights is diagnostically important.",
    appTrigger:
      "After warm rain or humid nights, generate task: inspect lower/middle leaves and underside for white sporulation.",
    confidence: "extension_rule",
    limitations: ["10:10:24 is simplified; virtual leaf wetness is estimated."],
    sources: ["WineAustralia_Downy", "METOS_Grapevine_Disease_Models"],
  },
  {
    diseaseId: "powdery_mildew",
    name: "Powdery mildew",
    namePL: "Mączniak prawdziwy",
    bbchRiskWindow: [53, 79],
    primaryWeatherWindow:
      "Initial index activation after 3 consecutive days with >=6 continuous hours 21–29°C / 70–85°F in the UC model context.",
    secondaryWeatherWindow:
      "Index increases on favourable temperature days and decreases on unfavourable or high-temperature days.",
    temperatureWindowC: [10, 35],
    optimumC: [21, 29],
    wetnessOrHumidityRequirement: "Does not require free water like downy mildew; temperature and canopy microclimate are central.",
    appTrigger:
      "When index is moderate/high, generate inspection of young leaves, shoots and clusters; do not wait for rain.",
    confidence: "validated_model",
    limitations: ["UC model not locally validated for Poland/Portugal; canopy and cultivar matter."],
    sources: ["UCIPM_Powdery_Risk_Index"],
  },
  // --- obciete do publicznego repozytorium ---
  // Pelna baza liczy 7 wpisow; tu zostaly 2 pierwsze, zeby pokazac
  // ksztalt danych. Typy powyzej opisuja komplet.
];

export const R5_BBCH_FROST_THRESHOLDS: BBCHFrostThreshold[] = [

  {
    bbch: 0,
    stage: "Dormant bud",
    stagePL: "Pąk zimowy / spoczynek",
    damageStartsC: -5,
    severeRiskC: -7,
    interpretation:
      "Dormant buds are comparatively hardy, but damage can begin around −5°C in practical extension tables; winter hardiness is variety- and acclimation-dependent.",
    confidence: "medium",
    sources: ["UMD_Grapevine_Frost", "Perennia_Frost_Critical_Temps"],
  },
  {
    bbch: 5,
    stage: "Wool stage / bud swell",
    stagePL: "Wełnisty pąk / nabrzmiewanie pąków",
    damageStartsC: -3,
    severeRiskC: -4,
    interpretation:
      "Swollen buds are less hardy; UMD reports around 26°F, Perennia around −3°C as critical.",
    confidence: "high",
    sources: ["UMD_Grapevine_Frost", "Perennia_Frost_Critical_Temps"],
  },
  // --- obciete do publicznego repozytorium ---
  // Pelna baza liczy 8 wpisow; tu zostaly 2 pierwsze, zeby pokazac
  // ksztalt danych. Typy powyzej opisuja komplet.
];

export const R5_SPRAY_WINDOW_DECISION_RULES: SprayWindowDecisionRule[] = [

  {
    id: "wind_speed",
    input: "windKmh / gustKmh",
    good: "3–12 km/h, stable wind direction, low gusts",
    caution: "12–20 km/h or unstable gusts/direction",
    bad: ">20 km/h sustained wind or gusts likely to cause drift; product label may require stricter limits",
    reason:
      "Wind determines drift and deposition. Small vineyards near neighbours should be conservative.",
    sources: ["METOS_Spray_Window", "EVineyard_Spray_Optimization"],
  },
  {
    id: "rain_and_rainfastness",
    input: "rainNow, rainNext2hMm, rainProbabilityNext6hPct, productRainfastnessHours",
    good: "No rain now and sufficient drying/rainfast window after application",
    caution: "Rain probability >40% within 6 h or unknown rainfastness",
    bad: "Rain now or rain expected before product can dry/bind; especially problematic for contact products",
    reason:
      "Rain can wash off or dilute treatments. Label rainfastness is product-specific.",
    sources: ["METOS_Spray_Window"],
  },
  // --- obciete do publicznego repozytorium ---
  // Pelna baza liczy 4 wpisow; tu zostaly 2 pierwsze, zeby pokazac
  // ksztalt danych. Typy powyzej opisuja komplet.
];

export const R5_REGIONAL_CLIMATE_REFERENCES: RegionalClimateReference[] = [

  {
    id: "pl_general_viticulture_thermal_suitability",
    regionName: "Poland — broad thermal suitability",
    country: "PL",
    indicatorId: "gdd10_daily_apr_oct",
    valueLabel: "Approx. 60% of Poland identified as conducive or moderately conducive for intense viticulture based on thermal indicators",
    interpretation:
      "Use Poland pack as cool/temperate, with large site variability. App should not infer suitability from country alone; local GDD/Huglin and frost risk matter.",
    confidence: "high",
    sources: ["Poland_Thermal_Conditions_2020"],
  },
  {
    id: "pl_zielona_gora_warming_signal",
    regionName: "Zielona Góra wine region",
    country: "PL",
    indicatorId: "gdd10_daily_apr_oct",
    valueLabel: "Warming trend supports increasing climatic suitability for grapevine cultivation",
    interpretation:
      "Useful for PL V1: western Poland is a reasonable reference for cool-climate variety recommendations and warming-season comparisons.",
    confidence: "high",
    sources: ["Zielona_Gora_Agroclimatic_2024"],
  },
  // --- obciete do publicznego repozytorium ---
  // Pelna baza liczy 5 wpisow; tu zostaly 2 pierwsze, zeby pokazac
  // ksztalt danych. Typy powyzej opisuja komplet.
];

export const R5_IMPLEMENTATION_GUARDRAILS = {
  displayPrinciplesPL: [
    "Nie pokazuj wskaźników pogodowych jako dokładnego prawdopodobieństwa choroby.",
    "Zawsze rozróżniaj dane modelowane z API od pomiarów lokalnych użytkownika.",
    "Dla wilgotności liści używaj sformułowania 'szacowana', chyba że użytkownik ma fizyczny czujnik lub ręczną obserwację.",
    "Dla oprysków pokazuj pogodowe okno zabiegu, nie prawnie wiążącą instrukcję stosowania środka.",
    "Dla stresu wodnego podawaj 'sprawdź objawy / sprawdź nawadnianie', nie automatycznie 'podlej'.",
    "Dla rekomendacji odmian pokazuj komponenty scoringu i poziom pewności.",
  ],
  preferredBeginnerLabelsPL: {
    gdd: "Ciepło sezonu",
    huglin: "Potencjał dojrzewania",
    leafWetness: "Szacowana wilgotność liści",
    sprayWindow: "Okno pogodowe do zabiegu",
    frostRisk: "Ryzyko przymrozku przy krzewie",
    heatRisk: "Ryzyko upału",
    waterStress: "Ryzyko stresu wodnego",
    harvestRainRisk: "Ryzyko deszczu przed zbiorem",
  },
  apiNotes: [
    "Open-Meteo/OpenWeather style API data should be treated as modelled or station-interpolated weather, not as physical in-vineyard measurement.",
    "If the user enters local rain/thermometer/leaf wetness observations, these should override or strongly weight above API estimates.",
    "Forecast resolution and accuracy vary by region; small vineyards in valleys/frost pockets may differ significantly from API grid values.",
  ],
} as const;

export default R5_VITICULTURE_WEATHER_INDICATORS;
