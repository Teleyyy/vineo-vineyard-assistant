/**
 * VINEO — Soil confidence helper (A2)
 */

import {
  SoilDataSource,
  SoilConfidence,
  SOIL_SOURCE_CONFIDENCE,
  SOIL_SOURCE_NUMERIC,
  SOIL_COPY,
} from '../../types/soil';

export function getSoilConfidence(source: SoilDataSource): SoilConfidence {
  return SOIL_SOURCE_CONFIDENCE[source];
}

export function getSoilConfidenceNumeric(source: SoilDataSource): number {
  return SOIL_SOURCE_NUMERIC[source];
}

export function getSoilSourceLabel(source: SoilDataSource): string {
  return source === 'lab_test'       ? SOIL_COPY.lab_test_label      :
         source === 'user_estimate'  ? SOIL_COPY.user_estimate_label :
         SOIL_COPY.soilgrids_label;
}

export function getSoilLimitationsPL(source: SoilDataSource): string[] {
  if (source === 'lab_test') return [
    'Sprawdź datę badania — gleba zmienia się po zabiegach agrotechnicznych.',
  ];
  if (source === 'user_estimate') return [
    'Wartości wpisane szacunkowo — badanie laboratoryjne zwiększy dokładność.',
  ];
  return [
    'Rozdzielczość ~250 m — nie jest to badanie konkretnej działki.',
    'Wartości mogą odbiegać od rzeczywistych po wapnowaniu lub nawożeniu.',
    'pH i skład mogą się różnić w obrębie jednej winnicy.',
  ];
}
