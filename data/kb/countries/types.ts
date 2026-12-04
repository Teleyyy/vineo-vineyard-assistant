/**
 * VINEO R6 — Country Pack Types
 * Generated: 2026-05-30
 * Scope: Poland V1 + Portugal proof-of-concept.
 *
 * These types are designed for local, bundled TypeScript knowledge-base files.
 * They intentionally separate: (1) agronomic country defaults, (2) regulatory
 * disclaimers/links, (3) weather/soil data-source assumptions, and (4) country
 * localization. The app should treat country packs as decision-support context,
 * not as certified agronomic or legal advice.
 */

export type CountryCode = "PL" | "PT";
export type AppLanguage = "pl" | "pt" | "en";
export type RiskLevel = "none" | "low" | "medium" | "high";
export type SourceReliability = "official" | "high" | "medium" | "low";
export type SourceType =
  | "official-regulator"
  | "official-statistics"
  | "official-weather"
  | "official-research"
  | "extension-guide"
  | "industry-body"
  | "academic"
  | "api-docs"
  | "app-inference";

export interface CountrySourceRecord {
  id: string;
  title: string;
  institution: string;
  country?: CountryCode | "EU" | "GLOBAL";
  sourceType: SourceType;
  reliability: SourceReliability;
  url: string;
  lastChecked: string;
  notes: string;
}

export interface ClimateZone {
  id: string;
  name: string;
  localName?: string;
  latRange: [number, number];
  approxLonRange?: [number, number];
  avgGDD?: number;
  avgHuglin?: number;
  gddConfidence: "high" | "medium" | "low";
  characteristics: string;
  viticultureImplications: string;
  keyRisks: string[];
  recommendedAppAdjustments: string[];
  sourceRefs: string[];
}

export interface WineRegionProfile {
  id: string;
  name: string;
  country: CountryCode;
  localName?: string;
  regionType: "formal-region" | "emerging-cluster" | "app-climate-region" | "island-region";
  climateNote: string;
  commonVarieties: string[];
  diseasePressureNotes: string;
  soilNotes?: string;
  appUse: string;
  sourceRefs: string[];
}

export interface DiseaseSeasonalityProfile {
  diseaseId: string;
  diseaseName: string;
  monthlyBaseline: Record<number, RiskLevel>;
  seasonalNarrative: string;
  appUse: string;
  sourceRefs: string[];
}

export interface RegulatoryDisclaimer {
  en: string;
  local: string;
  shortLocal: string;
  appPlacement: string[];
}

export interface ProductRegistryLink {
  id: string;
  label: string;
  url: string;
  official: boolean;
  country?: CountryCode | "EU";
  appUse: string;
  limitations: string;
  sourceRefs: string[];
}

export interface WeatherDataSource {
  id: string;
  name: string;
  url: string;
  country?: CountryCode | "GLOBAL";
  dataType: "forecast" | "observation" | "reanalysis" | "geocoding" | "warnings" | "elevation" | "soil";
  appUse: string;
  limitations: string;
  freeTierOrAccessNote: string;
  sourceRefs: string[];
}

export interface LocalizedIssueTerms {
  diseaseAndStressTerms: Record<string, string>;
  phenologyTerms: Record<string, string>;
  operationTerms: Record<string, string>;
  soilTerms: Record<string, string>;
}

export interface CountryPack {
  countryCode: CountryCode;
  countryName: string;
  language: string;
  appLanguage: AppLanguage;
  status: "production-v1" | "proof-of-concept";
  scopeNote: string;
  climateZones: ClimateZone[];
  wineRegions: WineRegionProfile[];
  commonVarieties: string[];
  priorityVarietyGroups: {
    id: string;
    label: string;
    varieties: string[];
    appUse: string;
  }[];
  diseaseSeasonality: DiseaseSeasonalityProfile[];
  regulatoryDisclaimer: RegulatoryDisclaimer;
  productRegistryLinks: ProductRegistryLink[];
  weatherDataSources: WeatherDataSource[];
  localizedTerms: LocalizedIssueTerms;
  localSources: CountrySourceRecord[];
  expansionNotes: string;
  validationChecklist: string[];
}

export interface CountryPackResearchNote {
  id: string;
  topic: string;
  note: string;
  severity: "info" | "important" | "critical";
  sourceRefs: string[];
}
