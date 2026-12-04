/**
 * VINEO — Merge soil sources (A2)
 * Priority: lab_test > user_estimate > soilgrids_250m
 */

import {
  SoilGridEstimate,
  UserSoilInput,
  MergedSoilProfile,
  SoilDataSource,
  SOIL_SOURCE_CONFIDENCE,
  SOIL_SOURCE_NUMERIC,
  SOIL_COPY,
} from '../../types/soil';
import { interpretSoilProfile } from './interpretSoilProfile';

export function mergeSoilSources(
  gridEstimate?: SoilGridEstimate | null,
  userInput?:    UserSoilInput    | null
): MergedSoilProfile {

  // Determine effective source
  const effectiveSource: SoilDataSource =
    userInput?.source === "lab_test"      ? "lab_test"       :
    userInput?.source === "user_estimate" ? "user_estimate"  :
    "soilgrids_250m";

  const confidence      = SOIL_SOURCE_CONFIDENCE[effectiveSource];
  const confidenceNum   = SOIL_SOURCE_NUMERIC[effectiveSource];

  // Merge values — user input always wins over grid for the same field
  const phH2O             = userInput?.phH2O             ?? gridEstimate?.phH2O;
  const clayPct           = userInput?.clayPct            ?? gridEstimate?.clayPct;
  const sandPct           = userInput?.sandPct            ?? gridEstimate?.sandPct;
  const siltPct           = userInput?.siltPct            ?? gridEstimate?.siltPct;
  const organicCarbonGKg  = gridEstimate?.organicCarbonGKg;
  const organicMatterPct  = userInput?.organicMatterPct   ??
                            (organicCarbonGKg != null ? organicCarbonGKg * 1.724 : undefined);

  // Interpretation
  const interp = interpretSoilProfile({ phH2O, clayPct, sandPct, siltPct, organicCarbonGKg });

  // Source label and explanation
  const sourceLabel =
    effectiveSource === "lab_test"       ? SOIL_COPY.lab_test_label      :
    effectiveSource === "user_estimate"  ? SOIL_COPY.user_estimate_label :
    SOIL_COPY.soilgrids_label;

  const explanationPL =
    effectiveSource === "lab_test"      ? SOIL_COPY.lab_test_info :
    effectiveSource === "user_estimate" ?
      "Używasz danych wpisanych ręcznie. Badanie laboratoryjne dałoby dokładniejszy wynik." :
    SOIL_COPY.soilgrids_long;

  const limitationsPL: string[] =
    effectiveSource === "soilgrids_250m" ? [
      "Rozdzielczość ~250 m — nie jest to badanie konkretnej działki.",
      "Wartości mogą odbiegać od rzeczywistych po wapnowaniu lub nawożeniu.",
      "pH i skład mogą się różnić w obrębie jednej winnicy.",
    ] :
    effectiveSource === "user_estimate" ? [
      "Wartości wpisane szacunkowo. Badanie laboratoryjne zwiększy dokładność.",
    ] : [
      "Sprawdź datę badania — gleba zmienia się po zabiegach agrotechnicznych.",
    ];

  return {
    effectiveSource,
    confidence,
    confidenceNumeric: confidenceNum,
    phH2O,
    clayPct,
    sandPct,
    siltPct,
    organicCarbonGKg,
    organicMatterPct,
    textureClass:        interp.textureClass,
    waterRetentionClass: interp.waterRetentionClass,
    droughtSensitivity:  interp.droughtSensitivity,
    drainageRisk:        interp.drainageRisk,
    sourceLabel,
    explanationPL,
    limitationsPL,
  };
}
