import { LiveWeather, LiveForecastItem, DiseaseRisk } from '../types';
import { Colors } from '../constants/colors';
import { getAverageSusceptibility, getVarietyDiseaseDetail, getVarietySusceptibility, isPIWIVariety } from '../data/varietyData';
import { WEATHER_THRESHOLDS, REGIONAL_DISEASE_PRESSURE_CALENDAR_PL_CE_V1 } from '../data/kb_v2';
import { calculateDiseaseRisk as calcDiseaseRiskA4 } from '../src/domain/diseaseRisk/calculateDiseaseRisk';
import type { DiseaseRiskInput } from '../src/types/disease';
import type { VirtualWeatherStation, HourlyWeather } from '../src/types/weather';
import { VIRTUAL_STATION_DISCLAIMER_PL } from '../src/types/weather';
import {
  calculateLeafWetnessHours, calculateRainRisk24h, calculateSprayWindow,
  calculateFrostRisk, calculateHeatRisk, buildDiseaseWeatherFlags,
} from '../src/domain/weatherIndicators/deriveWeatherIndicators';

const API_KEY = process.env.EXPO_PUBLIC_OWM_KEY ?? '';
const BASE    = 'https://api.openweathermap.org/data/2.5';

// ── API fetchers ──────────────────────────────────────────────────────────────

export async function fetchCurrentWeather(lat: number, lon: number): Promise<LiveWeather> {
  const url = `${BASE}/weather?lat=${lat}&lon=${lon}&appid=${API_KEY}&units=metric&lang=pl`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Weather API error: ${res.status}`);
  const d = await res.json();
  return {
    temp:        Math.round(d.main.temp),
    feelsLike:   Math.round(d.main.feels_like),
    humidity:    d.main.humidity,
    wind:        Math.round(d.wind.speed * 3.6),
    description: d.weather[0]?.description ?? '',
    icon:        d.weather[0]?.icon ?? '01d',
    cityName:    d.name,
    pressure:    d.main.pressure,
    rain1h:      d.rain?.['1h'] ?? 0,
    timestamp:   d.dt * 1000,
  };
}

export async function fetchForecast(lat: number, lon: number): Promise<LiveForecastItem[]> {
  const url = `${BASE}/forecast?lat=${lat}&lon=${lon}&appid=${API_KEY}&units=metric&lang=pl`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Forecast API error: ${res.status}`);
  const d = await res.json();
  return (d.list as any[]).map((item) => ({
    dt:          item.dt * 1000,
    dtTxt:       item.dt_txt,
    temp:        Math.round(item.main.temp),
    tempMin:     Math.round(item.main.temp_min),
    tempMax:     Math.round(item.main.temp_max),
    humidity:    item.main.humidity,
    description: item.weather[0]?.description ?? '',
    icon:        item.weather[0]?.icon ?? '01d',
    rain3h:      item.rain?.['3h'] ?? 0,
    wind:        Math.round((item.wind?.speed ?? 0) * 3.6),
  }));
}

// ── Emoji mapping ─────────────────────────────────────────────────────────────

export function owmIconToEmoji(icon: string): string {
  const map: Record<string, string> = {
    '01d': '☀️', '01n': '🌙',
    '02d': '⛅', '02n': '⛅',
    '03d': '☁️', '03n': '☁️',
    '04d': '☁️', '04n': '☁️',
    '09d': '🌧️','09n': '🌧️',
    '10d': '🌦️','10n': '🌧️',
    '11d': '⛈️','11n': '⛈️',
    '13d': '❄️', '13n': '❄️',
    '50d': '🌫️','50n': '🌫️',
  };
  return map[icon] ?? '🌤️';
}

// ── Forecast grouping ─────────────────────────────────────────────────────────

export function groupForecastByDay(items: LiveForecastItem[]) {
  const days: Record<string, LiveForecastItem[]> = {};
  for (const item of items) {
    const date = item.dtTxt.split(' ')[0];
    if (!days[date]) days[date] = [];
    days[date].push(item);
  }
  return Object.entries(days).slice(0, 7).map(([date, readings]) => {
    const noon     = readings.find((r) => r.dtTxt.includes('12:00')) ?? readings[0];
    const maxTemp  = Math.max(...readings.map((r) => r.tempMax));
    const minTemp  = Math.min(...readings.map((r) => r.tempMin));
    const totalRain = readings.reduce((s, r) => s + r.rain3h, 0);
    const maxHum   = Math.max(...readings.map((r) => r.humidity));
    const dayLabel = new Date(date).toLocaleDateString('pl-PL', { weekday: 'short' });
    return {
      date,
      day:        dayLabel,
      icon:       noon.icon,
      high:       maxTemp,
      low:        minTemp,
      rainMm:     parseFloat(totalRain.toFixed(1)),
      rainPct:    Math.min(100, Math.round(totalRain * 10)),
      humidity:   maxHum,
      description: noon.description,
    };
  });
}

// ── Disease risk model (A4-powered) ──────────────────────────────────────────

// Convert already-fetched OWM data into a VirtualWeatherStation for the A4 engine.
function liveToVirtualStation(
  current:  LiveWeather,
  forecast: LiveForecastItem[],
  bbch:     number
): VirtualWeatherStation {
  const cur: HourlyWeather = {
    time:                new Date(current.timestamp).toISOString(),
    tempC:               current.temp,
    relativeHumidityPct: current.humidity,
    windSpeedKmh:        current.wind,
    rainMm:              current.rain1h,
    precipitationMm:     current.rain1h,
  };
  const hourly: HourlyWeather[] = forecast.map((f) => ({
    time:                f.dtTxt,
    tempC:               f.temp,
    relativeHumidityPct: f.humidity,
    windSpeedKmh:        f.wind,
    rainMm:              f.rain3h,
    precipitationMm:     f.rain3h,
  }));
  const lw  = calculateLeafWetnessHours(hourly);
  const rr  = calculateRainRisk24h(hourly);
  return {
    lat: 0, lon: 0,
    source:      'openweather',
    sourceLabel: 'OpenWeatherMap (modelowana prognoza)',
    fetchedAt:   new Date().toISOString(),
    current:     cur,
    hourlyForecast: hourly,
    derived: {
      estimatedLeafWetnessHours: lw,
      rainRisk24h:               rr,
      sprayWindow:               calculateSprayWindow(cur, hourly.slice(0, 2)),
      frostRisk:                 calculateFrostRisk(hourly, bbch),
      heatRisk:                  calculateHeatRisk(hourly),
      diseaseWeatherFlags:       buildDiseaseWeatherFlags(cur, lw, rr),
    },
    disclaimerPL: VIRTUAL_STATION_DISCLAIMER_PL,
  };
}

const A4_TO_OLD_ID: Record<string, string> = {
  downy_mildew: 'd1', powdery_mildew: 'd2', botrytis: 'd3',
  black_rot: 'd4', phomopsis: 'd5', anthracnose: 'd6',
  water_stress: 'd8', sunburn: 'd9', sour_rot: 'd10', frost: 'd11',
};

// Recent treatment impact on disease scores.
// Copper within 7d → -25 downy; Sulphur within 7d → -20 powdery; fungicide → -15 botrytis.
function treatmentModifiers(treatments: string[]): Record<string, number> {
  const mods: Record<string, number> = { dm: 0, pm: 0, bot: 0, br: 0, ph: 0 };
  const lower = treatments.map((t) => t.toLowerCase());
  const hasRecent = (keywords: string[]) =>
    lower.some((t) => keywords.some((k) => t.includes(k)));

  if (hasRecent(['miedź', 'miedzi', 'copper', 'bordeaux', 'cuprofix', 'funguran'])) {
    mods.dm  -= 25; mods.br -= 20; mods.ph -= 15;
  }
  if (hasRecent(['siarka', 'sulfur', 'sulphur', 'sulphate'])) {
    mods.pm -= 20;
  }
  if (hasRecent(['fungicyd', 'fungicide', 'fenhexamid', 'switch', 'teldor', 'botrytis'])) {
    mods.bot -= 20;
  }
  if (hasRecent(['oprysk', 'spray', 'zabieg', 'ochrona'])) {
    // Generic protection reduces risk slightly
    mods.dm -= 8; mods.pm -= 8; mods.br -= 8;
  }
  return mods;
}

export function calculateDiseaseRisk(
  current: LiveWeather,
  forecast: LiveForecastItem[],
  varieties: string[] = [],
  recentTreatments: string[] = [],
  bbchOverride?: number | null
): DiseaseRisk[] {
  const now   = new Date();
  const month = now.getMonth() + 1;
  const { temp, humidity } = current;
  const next48h = forecast.slice(0, 16);

  const bbch = bbchOverride ?? estimateBBCHForMonth(month, now.getDate());

  // ── Build VirtualWeatherStation for A4 engine ─────────────────────────────
  const station = liveToVirtualStation(current, forecast, bbch);

  // ── A4 input ──────────────────────────────────────────────────────────────
  const a4Input: DiseaseRiskInput = {
    bbch,
    countryCode: 'PL',
    month,
    varieties: varieties.map((name) => ({
      id:      name,
      name,
      isPIWI:  isPIWIVariety(name),
      susceptibility: {
        downy_mildew:   getVarietySusceptibility(name, 'downyMildew'),
        powdery_mildew: getVarietySusceptibility(name, 'powderyMildew'),
        botrytis:       getVarietySusceptibility(name, 'botrytis'),
        black_rot:      getVarietySusceptibility(name, 'blackRot'),
        phomopsis:      5,
        anthracnose:    5,
        sour_rot:       5,
        frost:          5,
        water_stress:   4,
        sunburn:        4,
      },
    })),
    weatherStation: station,
    recentLog: recentTreatments.map((t) => ({
      date: new Date().toISOString(),
      type: 'treatment' as const,
      comment: t,
    })),
  };

  // ── Run A4 engine ─────────────────────────────────────────────────────────
  const a4 = calcDiseaseRiskA4(a4Input);

  const toLevel = (score: number) => {
    if (score >= 60) return { levelText: 'Wysokie', color: Colors.danger };
    if (score >= 35) return { levelText: 'Średnie', color: Colors.amber  };
    return               { levelText: 'Niskie',  color: Colors.sage   };
  };

  // ── Regional calendar baseline (PL/CE) ───────────────────────────────────
  // Maps A4 diseaseId → REGIONAL_DISEASE_PRESSURE_CALENDAR key
  const A4_TO_REGIONAL: Record<string, string> = {
    downy_mildew:   'downy_mildew',
    powdery_mildew: 'powdery_mildew',
    botrytis:       'botrytis_bunch_rot',
    black_rot:      'black_rot',
    phomopsis:      'phomopsis_cane_leaf_spot',
    anthracnose:    'anthracnose',
  };
  const regionalBoost = (a4Id: string): number => {
    const kbId = A4_TO_REGIONAL[a4Id] ?? a4Id;
    const entry = REGIONAL_DISEASE_PRESSURE_CALENDAR_PL_CE_V1.find(
      (r) => r.month === month && r.disease === kbId
    );
    if (!entry) return 0;
    if (entry.pressureBaseline === 'high')   return 15;
    if (entry.pressureBaseline === 'medium') return 8;
    return 3;
  };

  // ── Multiplicative variety susceptibility (0.2–1.5×) ─────────────────────
  type DKType = 'downyMildew' | 'powderyMildew' | 'botrytis' | 'blackRot';
  const A4_TO_DISEASE_KEY: Partial<Record<string, DKType>> = {
    downy_mildew:   'downyMildew',
    powdery_mildew: 'powderyMildew',
    botrytis:       'botrytis',
    black_rot:      'blackRot',
  };
  const susceptibilityMul = (a4Id: string): number => {
    if (!varieties.length) return 1.0;
    const key = A4_TO_DISEASE_KEY[a4Id];
    if (!key) return 1.0;
    const avg = getAverageSusceptibility(varieties, key);
    return 0.2 + (avg / 9) * 1.3;  // 0.2 (very resistant) to 1.5 (very susceptible)
  };

  // ── Apply treatment modifiers ─────────────────────────────────────────────
  const mods = treatmentModifiers(recentTreatments);
  const TREATMENT_MOD: Record<string, number> = {
    d1: mods.dm, d2: mods.pm, d3: mods.bot, d4: mods.br, d5: mods.ph,
  };

  // ── Adapt A4 → old DiseaseRisk format with regional + variety boosts ──────
  const diseases: DiseaseRisk[] = a4.map((r) => {
    const oldId     = A4_TO_OLD_ID[r.diseaseId] ?? r.diseaseId;
    const boost     = regionalBoost(r.diseaseId);
    const mul       = susceptibilityMul(r.diseaseId);
    const treatMod  = TREATMENT_MOD[oldId] ?? 0;
    const rawScore  = (r.score + boost) * mul + treatMod;
    const score     = Math.min(100, Math.max(0, Math.round(rawScore)));
    return {
      id:          oldId,
      name:        r.namePL,
      namePL:      r.namePL,
      level:       score,
      ...toLevel(score),
      description: r.reasonsPL[0] ?? '',
    };
  });

  // ── Esca/GTD (A4 does not include — keep as fixed baseline) ───────────────
  const escaBoost = regionalBoost('esca_complex');
  const escaScore = Math.min(70, Math.max(0,
    10 + escaBoost +
    (month >= 7 && month <= 9 && temp > 30 && humidity < 60 ? 20 : 0)
  ));
  diseases.push({
    id: 'd7', name: 'Esca / GTD', namePL: 'Esca / Choroby pnia',
    level: escaScore, ...toLevel(escaScore),
    description: 'Choroba drewna: stres wodny i upał mogą wyzwalać objawy (tiger stripes, więdnięcie). Sprawdź starsze krzewy.',
  });

  // ── Variety critical-window flags ─────────────────────────────────────────
  for (const v of varieties) {
    const detail = getVarietyDiseaseDetail(v);
    if (!detail) continue;
    for (const win of detail.criticalWindows) {
      if (bbch >= win.bbchFrom && bbch <= win.bbchTo) {
        const matchId = Object.entries(A4_TO_OLD_ID).find(([a4id]) =>
          win.disease.toLowerCase().includes(a4id.split('_')[0])
        )?.[1];
        if (matchId) {
          const d = diseases.find((x) => x.id === matchId);
          if (d) { d.varietyCritical = true; d.criticalNote = `${v}: ${win.riskNote}`; }
        }
      }
    }
  }

  return diseases.sort((a, b) => b.level - a.level);
}

// Helper for critical window check (rough BBCH from month/day)
function estimateBBCHForMonth(month: number, day: number): number {
  if (month <= 2) return 0;
  if (month === 3) return day < 20 ? 5 : 9;
  if (month === 4) return day < 15 ? 11 : 15;
  if (month === 5) return day < 15 ? 19 : 57;
  if (month === 6) return day < 15 ? 65 : 71;
  if (month === 7) return 75;
  if (month === 8) return day < 15 ? 79 : 83;
  if (month === 9) return 89;
  return 91;
}

export function overallRiskLevel(diseases: DiseaseRisk[]): 'low' | 'medium' | 'high' {
  const max = Math.max(...diseases.map((d) => d.level));
  if (max >= 60) return 'high';
  if (max >= 35) return 'medium';
  return 'low';
}

// ── Weather alerts (KB-driven thresholds) ─────────────────────────────────────

export function buildWeatherAlerts(
  current: LiveWeather,
  forecast: LiveForecastItem[]
): string[] {
  const alerts: string[] = [];
  const next48 = forecast.slice(0, 16);

  const totalRain    = next48.reduce((s, f) => s + f.rain3h, 0);
  const minTemp      = next48.length ? Math.min(...next48.map((f) => f.temp)) : current.temp;
  const maxTemp      = next48.length ? Math.max(...next48.map((f) => f.temp)) : current.temp;
  const windKmh      = current.wind;

  // Rain / spray timing
  if (totalRain > 15) {
    alerts.push(`Prognoza intensywnych opadów (${totalRain.toFixed(0)} mm / 48h) — opryski mogą być nieskuteczne`);
  } else if (totalRain > 5) {
    alerts.push(`Prognozowane opady (${totalRain.toFixed(0)} mm / 48h) — sprawdź harmonogram oprysków`);
  }

  // Wind spray thresholds from KB
  const windEntry = WEATHER_THRESHOLDS.windSpray.kmh.find(
    (w) => windKmh >= w.min && windKmh < w.max
  );
  if (windEntry?.status === 'do-not-spray') {
    alerts.push(`Wiatr ${windKmh} km/h — nie opryskiwać (ryzyko znoszenia)`);
  } else if (windEntry?.status === 'high-caution') {
    alerts.push(`Wiatr ${windKmh} km/h — oprysk z ostrożnością, stosuj dysze ograniczające znoszenie`);
  }

  // Frost thresholds from KB
  const frostRef = WEATHER_THRESHOLDS.frostByBBCH.find((f) => f.bbch === 9);
  if (frostRef && minTemp <= frostRef.tempC_10pctKill) {
    alerts.push(`Ryzyko przymrozku — minimum ${minTemp}°C w prognozie (uszkodzenia od ≈${frostRef.tempC_10pctKill}°C)`);
  }

  // Heat from KB
  const heatEntry = WEATHER_THRESHOLDS.heat.photosynthesis.find(
    (h) => maxTemp >= h.tempC && h.level !== 'watch'
  );
  if (heatEntry) {
    alerts.push(`Ryzyko upału — prognoza ${maxTemp}°C (${heatEntry.note})`);
  }

  // Humidity / disease pressure
  if (current.humidity > 85) {
    alerts.push(`Bardzo wysoka wilgotność (${current.humidity}%) — podwyższone ryzyko infekcji grzybowych`);
  }

  return alerts;
}
