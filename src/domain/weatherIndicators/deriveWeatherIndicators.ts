/**
 * VINEO — Derive weather indicators from hourly forecast (A3)
 */

import {
  HourlyWeather,
  RiskAssessment,
  SprayWindowAssessment,
} from '../../types/weather';

// ── Leaf wetness proxy ────────────────────────────────────────────────────────
// Heuristic: wet hour if rain > 0 OR (RH >= 90% and temp >= 5 and wind <= 10)
// OR dew-point spread <= 2°C

export function calculateLeafWetnessHours(hours: HourlyWeather[]): number {
  const next24 = hours.slice(0, 24);
  return next24.filter((h) => isHourWet(h)).length;
}

function isHourWet(h: HourlyWeather): boolean {
  if ((h.rainMm ?? 0) > 0 || (h.precipitationMm ?? 0) > 0)   return true;
  if ((h.relativeHumidityPct ?? 0) >= 90 &&
      h.tempC >= 5 &&
      (h.windSpeedKmh ?? 0) <= 10)                              return true;
  if (h.dewPointC != null && (h.tempC - h.dewPointC) <= 2)     return true;
  return false;
}

// ── Rain risk 24h ─────────────────────────────────────────────────────────────

export function calculateRainRisk24h(
  hours: HourlyWeather[]
): "low" | "medium" | "high" {
  const total = hours.slice(0, 24)
    .reduce((s, h) => s + (h.rainMm ?? h.precipitationMm ?? 0), 0);
  if (total > 10) return "high";
  if (total > 3)  return "medium";
  return "low";
}

// ── Spray window ──────────────────────────────────────────────────────────────

export function calculateSprayWindow(
  current: HourlyWeather,
  next6h:  HourlyWeather[]
): SprayWindowAssessment {
  const reasons: string[] = [];
  const wind    = current.windSpeedKmh ?? 0;
  const temp    = current.tempC;
  const rain    = (current.rainMm ?? current.precipitationMm ?? 0);
  const rain6h  = next6h.reduce((s, h) => s + (h.rainMm ?? h.precipitationMm ?? 0), 0);

  const LABEL_PL = "Sprawdź etykietę środka — etykieta ma pierwszeństwo przed oceną aplikacji.";

  if (rain > 0.5) {
    reasons.push(`Pada deszcz (${rain.toFixed(1)} mm) — oprysk nieefektywny`);
    return { status: "bad", reasons, productLabelReminderPL: LABEL_PL };
  }
  if (wind > 20) {
    reasons.push(`Silny wiatr (${wind.toFixed(0)} km/h) — ryzyko znoszenia`);
    return { status: "bad", reasons, productLabelReminderPL: LABEL_PL };
  }
  if (temp > 30) {
    reasons.push(`Wysoka temperatura (${temp.toFixed(0)}°C) — szybkie parowanie`);
    return { status: "bad", reasons, productLabelReminderPL: LABEL_PL };
  }
  if (temp < 3) {
    reasons.push(`Niska temperatura (${temp.toFixed(0)}°C) — ograniczona skuteczność`);
    return { status: "bad", reasons, productLabelReminderPL: LABEL_PL };
  }

  // Caution
  if (wind > 12) reasons.push(`Wiatr ${wind.toFixed(0)} km/h — stosuj dysze redukujące znoszenie`);
  if (rain6h > 3)  reasons.push(`Prognoza opadów w ciągu 6h (${rain6h.toFixed(0)} mm) — środek może nie wyschnąć`);
  if (temp > 25)   reasons.push(`Wysoka temperatura (${temp.toFixed(0)}°C) — parowanie przyspieszone`);

  if (reasons.length > 0) {
    return { status: "caution", reasons, productLabelReminderPL: LABEL_PL };
  }

  reasons.push(`Wiatr ${wind.toFixed(0)} km/h, temperatura ${temp.toFixed(0)}°C — warunki odpowiednie`);
  return { status: "good", reasons, productLabelReminderPL: LABEL_PL };
}

// ── Frost risk ────────────────────────────────────────────────────────────────

export function calculateFrostRisk(
  hours: HourlyWeather[],
  bbch:  number
): RiskAssessment {
  const minTemp = hours.slice(0, 48)
    .reduce((m, h) => Math.min(m, h.tempC), 100);
  const reasons: string[] = [];

  // BBCH-dependent threshold (simplified from MSU/WSU critical temps)
  const threshold = bbch <= 5 ? -10 : bbch <= 9 ? -4 : bbch <= 15 ? -2.8 : -2;

  if (minTemp > 2) {
    reasons.push(`Min. temperatura ${minTemp.toFixed(1)}°C — brak ryzyka`);
    return { level: "low", reasons, confidence: "medium" };
  }
  if (minTemp > threshold) {
    reasons.push(`Min. temperatura ${minTemp.toFixed(1)}°C — monitoruj`);
    return { level: "medium", reasons, confidence: "medium" };
  }
  reasons.push(`Min. temperatura ${minTemp.toFixed(1)}°C przy BBCH ${bbch} — wysokie ryzyko uszkodzeń`);
  return { level: "high", reasons, confidence: "medium" };
}

// ── Heat risk ─────────────────────────────────────────────────────────────────

export function calculateHeatRisk(hours: HourlyWeather[]): RiskAssessment {
  const maxTemp = hours.slice(0, 48)
    .reduce((m, h) => Math.max(m, h.tempC), -100);
  const reasons: string[] = [];

  if (maxTemp >= 40) {
    reasons.push(`Max. temperatura ${maxTemp.toFixed(0)}°C — bardzo wysoki stres cieplny`);
    return { level: "high", reasons, confidence: "medium" };
  }
  if (maxTemp >= 35) {
    reasons.push(`Max. temperatura ${maxTemp.toFixed(0)}°C — ryzyko oparzeń jagód`);
    return { level: "medium", reasons, confidence: "medium" };
  }
  reasons.push(`Max. temperatura ${maxTemp.toFixed(0)}°C — brak istotnego ryzyka`);
  return { level: "low", reasons, confidence: "medium" };
}

// ── Disease weather flags ─────────────────────────────────────────────────────

export function buildDiseaseWeatherFlags(
  current:             HourlyWeather,
  leafWetnessHours:    number,
  rainRisk:            "low" | "medium" | "high"
): string[] {
  const flags: string[] = [];
  const rh   = current.relativeHumidityPct ?? 0;
  const temp = current.tempC;

  if (leafWetnessHours >= 6 && temp >= 10 && temp <= 28)
    flags.push("downy_mildew_secondary_risk");
  if (temp >= 15 && temp <= 30 && rh < 70 && rainRisk === "low")
    flags.push("powdery_mildew_risk");
  if (leafWetnessHours >= 10 && temp >= 15 && temp <= 25)
    flags.push("botrytis_risk");
  if (rainRisk !== "low" && temp >= 10)
    flags.push("spray_window_limited");

  return flags;
}
