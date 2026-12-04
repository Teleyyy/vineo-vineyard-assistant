/**
 * Action Suggestion Engine
 * Generates personalized, actionable vineyard recommendations from all available context.
 * Every suggestion has a concrete reason, optional spray product, weather window,
 * and a pre-filled log entry template for one-tap logging.
 */

import { VineyardProfile, DiseaseRisk, LogEntry } from '../types';
import {
  SPRAY_PROGRAM_STEPS,
  SPRAY_PRODUCTS_CE_REFERENCE_V1,
  WEATHER_THRESHOLDS,
  BBCH_GRAPEVINE,
} from '../data/kb_v2';
import { allVarietiesPIWI, getVarietyDiseaseDetail } from '../data/varietyData';
import { estimateBBCH } from './weeklyTasks';
import { estimateHarvest } from './harvestEstimator';
import { Colors } from '../constants/colors';

export type ActionCategory = 'spray' | 'canopy' | 'monitoring' | 'soil' | 'harvest' | 'urgent';
export type ActionUrgency  = 'now' | 'today' | 'this-week' | 'plan-ahead';

export interface WeatherWindow {
  day:    string;   // e.g. "Dziś", "Jutro", "Czwartek"
  status: 'ideal' | 'ok' | 'avoid';
  note:   string;
}

export interface SprayProduct {
  ingredient: string;
  fracCode:   string;
  phiDays:    number | null;
  organic:    boolean;
  brands:     string[];
}

export interface LogTemplate {
  type:  'treatment' | 'observation' | 'note';
  title: string;
  notes: string;
}

export interface SuggestedAction {
  id:             string;
  category:       ActionCategory;
  urgency:        ActionUrgency;
  title:          string;
  reason:         string;         // Short "why" summary
  detail?:        string;         // Extended explanation
  products?:      SprayProduct[]; // For spray actions
  weatherWindow?: WeatherWindow;  // Best day this week
  logTemplate:    LogTemplate;    // Pre-filled diary entry
  doneKey:        string;         // AsyncStorage key to track completion
  priority:       number;         // Higher = shown first
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function closestBBCH(bbch: number) {
  return BBCH_GRAPEVINE.reduce((best, s) =>
    Math.abs(s.bbch - bbch) < Math.abs(best.bbch - bbch) ? s : best
  );
}

function getProducts(diseaseId: string, organic: boolean): SprayProduct[] {
  return (SPRAY_PRODUCTS_CE_REFERENCE_V1 as any[])
    .filter((p) =>
      p.targetDiseases?.some((td: string) =>
        td.includes(diseaseId.split('_')[0]) || diseaseId.includes(td.split('_')[0])
      ) && (organic ? p.organicCertified : true)
    )
    .slice(0, organic ? 2 : 3)
    .map((p: any) => ({
      ingredient: p.activeIngredient,
      fracCode:   p.fracCode,
      phiDays:    p.preHarvestIntervalDays,
      organic:    p.organicCertified,
      brands:     p.brandExamples?.slice(0, 2) ?? [],
    }));
}

function bestSprayWindow(forecast: any[]): WeatherWindow | undefined {
  const days = ['Dziś','Jutro','Poj.','Czw.','Pt.','Sob.','Nd.'];
  for (let i = 0; i < Math.min(7, forecast.length); i++) {
    const f    = forecast[i];
    const wind = f.wind ?? 0;
    const rain = f.rainMm ?? 0;
    const temp = f.high ?? 15;

    if (wind >= 3 && wind <= 10 && rain < 1 && temp > 8 && temp < 30) {
      return { day: days[i], status: 'ideal', note: `Wiatr ${wind} km/h, bez opadów` };
    }
    if (wind < 15 && rain < 3) {
      return { day: days[i], status: 'ok', note: `Wiatr ${wind} km/h, opady ${rain}mm — z ostrożnością` };
    }
  }
  return undefined;
}

function daysSince(treatments: LogEntry[], keywords: string[]): number | null {
  const found = treatments
    .filter((t) => keywords.some((k) => t.title.toLowerCase().includes(k.toLowerCase())))
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())[0];
  if (!found) return null;
  return Math.floor((Date.now() - new Date(found.date).getTime()) / 86400000);
}

// ── Main generator ─────────────────────────────────────────────────────────────

export function generateActions(
  profile:     VineyardProfile | null,
  diseases:    DiseaseRisk[],
  alerts:      string[],
  forecast:    any[],            // forecastDays from useWeather
  currentWeather: { temp: number; humidity: number; wind: number; rain1h: number } | null,
  recentLog:   LogEntry[],
  bbchOverride?: number | null
): SuggestedAction[] {
  if (!profile) return [];

  const now      = new Date();
  const month    = now.getMonth() + 1;
  const bbch     = bbchOverride ?? estimateBBCH(month, now.getDate());
  const stage    = closestBBCH(bbch);
  const varieties = profile.varieties ?? [];
  const isPIWI   = allVarietiesPIWI(varieties);
  const program  = isPIWI ? 'piwi-reduced' : 'conventional';
  const actions: SuggestedAction[] = [];

  const treatments   = recentLog.filter((e) => e.type === 'treatment');
  const observations = recentLog.filter((e) => e.type === 'observation');

  // ── 1. HIGH-PRESSURE SPRAY ACTIONS ─────────────────────────────────────────

  const highDiseases = diseases.filter((d) => d.level >= 55);
  const medDiseases  = diseases.filter((d) => d.level >= 35 && d.level < 55);

  const diseaseToId: Record<string, string> = {
    d1: 'downy_mildew', d2: 'powdery_mildew',
    d3: 'botrytis_bunch_rot', d4: 'black_rot',
    d5: 'phomopsis_cane_leaf_spot', d6: 'anthracnose',
  };

  for (const d of highDiseases) {
    const kbId    = diseaseToId[d.id] ?? d.id;
    const daysSpr = daysSince(treatments, ['oprysk','spray','miedź','siarka','fungicyd']);
    if (daysSpr !== null && daysSpr < 5) continue; // just sprayed

    const products  = getProducts(kbId, false);
    const orgProds  = getProducts(kbId, true);
    const window    = bestSprayWindow(forecast);
    const hasRain   = (forecast[0]?.rainMm ?? 0) > 3 || (forecast[1]?.rainMm ?? 0) > 5;
    const urgency: ActionUrgency = hasRain ? 'now' : 'today';

    const prodText = products[0]
      ? `${products[0].ingredient} (FRAC ${products[0].fracCode}${products[0].phiDays ? ', PHI ' + products[0].phiDays + 'd' : ''})`
      : 'sprawdź rejestr MRiRW';
    const orgText = orgProds[0] ? ` | Eko: ${orgProds[0].ingredient}` : '';

    actions.push({
      id:       `spray_high_${d.id}`,
      category: 'spray',
      urgency,
      title:    `Oprysk ochronny — ${d.namePL ?? d.name}`,
      reason:   `${d.namePL ?? d.name}: presja ${d.levelText.toLowerCase()} (score ${d.level}/100)${hasRain ? ' — deszcz w prognozie' : ''}`,
      detail:   `${d.description}\n\nProdukt: ${prodText}${orgText}\nRotacja FRAC: zmień grupę przy kolejnym zabiegu. Sprawdź rejestr MRiRW przed zakupem.`,
      products,
      weatherWindow: window,
      priority: 100 + d.level,
      doneKey:  `done_spray_${d.id}_${now.toISOString().split('T')[0]}`,
      logTemplate: {
        type:  'treatment',
        title: `Oprysk ochronny — ${d.namePL ?? d.name}`,
        notes: `Presja: ${d.levelText}. Zastosowano: ${products[0]?.ingredient ?? 'brak danych'} (FRAC ${products[0]?.fracCode ?? '?'}).`,
      },
    });
  }

  for (const d of medDiseases.slice(0, 2)) {
    const kbId   = diseaseToId[d.id] ?? d.id;
    const daysSpr = daysSince(treatments, ['oprysk','spray','miedź','siarka']);
    if (daysSpr !== null && daysSpr < 8) continue;

    const products = getProducts(kbId, false);
    const window   = bestSprayWindow(forecast);

    actions.push({
      id:       `spray_med_${d.id}`,
      category: 'spray',
      urgency:  'this-week',
      title:    `Profilaktyczny oprysk — ${d.namePL ?? d.name}`,
      reason:   `${d.namePL ?? d.name}: umiarkowana presja (${d.level}/100). Warto zadziałać zapobiegawczo przy ${stage.stagePL}.`,
      detail:   `${d.description}\n\nProdukt: ${products[0]?.ingredient ?? 'sprawdź rejestr'} (FRAC ${products[0]?.fracCode ?? '?'}).`,
      products,
      weatherWindow: window,
      priority: 50 + d.level,
      doneKey:  `done_spray_prev_${d.id}_${now.toISOString().split('T')[0]}`,
      logTemplate: {
        type:  'treatment',
        title: `Oprysk profilaktyczny — ${d.namePL ?? d.name}`,
        notes: `Presja umiarkowana (${d.level}/100). Produkt: ${products[0]?.ingredient ?? 'brak danych'}.`,
      },
    });
  }

  // ── 2. WEATHER ALERTS → SPRAY WINDOW ─────────────────────────────────────────

  if (alerts.length > 0 && !actions.some((a) => a.urgency === 'now')) {
    actions.push({
      id:       `weather_spray_window`,
      category: 'spray',
      urgency:  'today',
      title:    `Sprawdź harmonogram oprysków`,
      reason:   alerts[0],
      detail:   alerts.join('\n'),
      weatherWindow: bestSprayWindow(forecast),
      priority: 70,
      doneKey:  `done_weather_check_${now.toISOString().split('T')[0]}`,
      logTemplate: {
        type:  'note',
        title: 'Weryfikacja harmonogramu oprysków',
        notes: `Alert pogodowy: ${alerts[0]}`,
      },
    });
  }

  // ── 3. BBCH-BASED CANOPY MANAGEMENT ──────────────────────────────────────────

  if (bbch >= 13 && bbch <= 57) {
    const hasCanopyTask = recentLog.some((e) =>
      new Date(e.date).getTime() > Date.now() - 14 * 86400000 &&
      (e.title.toLowerCase().includes('pęd') || e.title.toLowerCase().includes('odlistni') ||
       e.title.toLowerCase().includes('canopy') || e.title.toLowerCase().includes('shoot'))
    );
    if (!hasCanopyTask) {
      actions.push({
        id:       `canopy_shoot_${bbch}`,
        category: 'canopy',
        urgency:  'this-week',
        title:    `Pozycjonowanie pędów i przerzedzanie`,
        reason:   `${stage.stagePL} (BBCH ${bbch}) — kluczowy moment dla przepływu powietrza i penetracji oprysków w strefę owocowania.`,
        detail:   `Usuń zbędne pędy przy podstawie, pozycjonuj pędy w druty. Dobre teraz, przed kwitnieniem. Otwarta korona = lepszy oprysk = mniejsze ryzyko chorób.`,
        priority: 40,
        doneKey:  `done_canopy_${bbch}_${now.toISOString().split('T')[0]}`,
        logTemplate: {
          type:  'treatment',
          title: `Pozycjonowanie pędów — BBCH ${bbch}`,
          notes: `${stage.stagePL}. Usunięto zbędne pędy, skorygowano pozycję w drutach.`,
        },
      });
    }
  }

  if (bbch >= 71 && bbch <= 79) {
    actions.push({
      id:       `leaf_removal_${bbch}`,
      category: 'canopy',
      urgency:  'this-week',
      title:    `Odlistnienie strefy owocowania`,
      reason:   `Jagody pea-size → bunch closure (BBCH ${bbch}) — teraz jest ostatni dobry moment na odlistnienie przed zamknięciem gronów.`,
      detail:   `Usuń 1-2 liście z każdej strony grona. Efekt: lepsza wentylacja gronów, mniejsze ryzyko szarej pleśni, lepsza barwa jagód. Nie usuwaj zbyt dużo w czasie upałów.`,
      priority: 45,
      doneKey:  `done_leaf_removal_${bbch}_${now.toISOString().split('T')[0]}`,
      logTemplate: {
        type:  'treatment',
        title: `Odlistnienie strefy owocowania — BBCH ${bbch}`,
        notes: 'Usunięto liście przy gronach dla lepszej wentylacji.',
      },
    });
  }

  // ── 4. MONITORING ACTIONS ─────────────────────────────────────────────────────

  const lastObservation = observations[0];
  const daysSinceObs = lastObservation
    ? Math.floor((Date.now() - new Date(lastObservation.date).getTime()) / 86400000)
    : 999;

  if (daysSinceObs >= 7) {
    // Variety-specific monitoring notes
    const varNotes = varieties
      .map((v) => {
        const detail = getVarietyDiseaseDetail(v);
        if (!detail) return '';
        const win = detail.criticalWindows?.find((w: any) => bbch >= w.bbchFrom && bbch <= w.bbchTo);
        return win ? `${v}: ${win.riskNote}` : '';
      })
      .filter(Boolean)
      .slice(0, 2)
      .join(' | ');

    actions.push({
      id:       `monitoring_weekly`,
      category: 'monitoring',
      urgency:  'today',
      title:    `Tygodniowy przegląd winnicy`,
      reason:   `Ostatnia obserwacja: ${daysSinceObs >= 999 ? 'brak wpisów' : daysSinceObs + ' dni temu'}. ${varNotes ? 'Uwaga: ' + varNotes : ''}`,
      detail:   `Sprawdź: spód liści (sporulacja?), pędy (plamy, nekrozy?), grona (pierwsze oznaki choroby?). ${varNotes}`,
      priority: 35,
      doneKey:  `done_monitoring_${now.toISOString().split('T')[0]}`,
      logTemplate: {
        type:  'observation',
        title: 'Tygodniowy przegląd winnicy',
        notes: `BBCH ${bbch} — ${stage.stagePL}. Sprawdzono stan liści, pędów i gronów.`,
      },
    });
  }

  // ── 5. SPRAY CALENDAR (current BBCH window) ────────────────────────────────────

  const spraySteps = SPRAY_PROGRAM_STEPS.filter(
    (s) => s.program === program && bbch >= s.bbchFrom && bbch <= s.bbchTo
  );
  for (const step of spraySteps.slice(0, 1)) {
    const alreadyCovered = actions.some((a) => a.category === 'spray' && a.urgency === 'now');
    if (alreadyCovered) continue;
    const daysSpr = daysSince(treatments, ['oprysk','spray','miedź','siarka','fungicyd']);
    if (daysSpr !== null && daysSpr < 7) continue;

    const products  = step.products?.conventional?.slice(0, 2).map((p) => ({ ingredient: p, fracCode: '?', phiDays: null, organic: false, brands: [] })) ?? [];
    const window    = bestSprayWindow(forecast);

    actions.push({
      id:       `calendar_${step.id}`,
      category: 'spray',
      urgency:  'this-week',
      title:    step.name + (isPIWI ? ' (PIWI — zredukowany)' : ''),
      reason:   `Kalendarz zabiegów dla BBCH ${bbch} (${stage.stagePL}).`,
      detail:   `${step.conditions}\n${step.notes}`,
      products,
      weatherWindow: window,
      priority: 30,
      doneKey:  `done_calendar_${step.id}_${now.toISOString().split('T')[0]}`,
      logTemplate: {
        type:  'treatment',
        title: step.name,
        notes: `BBCH ${bbch}. ${step.conditions}`,
      },
    });
  }

  // ── 6. HARVEST ESTIMATOR ──────────────────────────────────────────────────────

  if (varieties.length > 0 && bbch >= 75) {
    const harvests = estimateHarvest(varieties, bbchOverride, profile.coords?.lat ?? 52);
    for (const h of harvests.filter((x) => x.daysUntilFrom <= 45 && x.daysUntilFrom > 0)) {
      actions.push({
        id:       `harvest_${h.variety}`,
        category: 'harvest',
        urgency:  h.daysUntilFrom <= 14 ? 'this-week' : 'plan-ahead',
        title:    `${h.variety}: zaplanuj zbiór`,
        reason:   `Szacowany termin: ${h.estimatedFrom}–${h.estimatedTo} (${h.daysUntilFrom} dni). Cel: ${h.targetBrix}.`,
        detail:   `${h.note}\n\nCzęstotliwość pomiarów Brix: co 3-4 dni od teraz. Zaplanuj ekipę, pojemniki, chłodnię.`,
        priority: h.daysUntilFrom <= 14 ? 55 : 20,
        doneKey:  `done_harvest_plan_${h.variety}`,
        logTemplate: {
          type:  'note',
          title: `Plan zbioru — ${h.variety}`,
          notes: `Szacowany termin: ${h.estimatedFrom}–${h.estimatedTo}. Cel Brix: ${h.targetBrix}.`,
        },
      });
    }
  }

  // ── 7. SOIL / IRRIGATION ──────────────────────────────────────────────────────

  const isHot     = (forecast.slice(0, 4).find((f) => (f.high ?? 0) > 32) != null);
  const isDry     = forecast.slice(0, 5).reduce((s, f) => s + (f.rainMm ?? 0), 0) < 3;
  const hasIrrigation = profile.hasIrrigation;

  if (isHot && isDry && hasIrrigation) {
    actions.push({
      id:       `irrigation_check`,
      category: 'soil',
      urgency:  'today',
      title:    `Sprawdź nawadnianie — ryzyko stresu wodnego`,
      reason:   `Prognoza >32°C przy braku opadów w kolejnych dniach.`,
      detail:   `Sprawdź wilgotność gleby na głębokości 15-20cm. Jeśli sucho → uruchom nawadnianie. W czasie upałów nie nawadniaj w środku dnia (parowanie).`,
      priority: 60,
      doneKey:  `done_irrigation_${now.toISOString().split('T')[0]}`,
      logTemplate: {
        type:  'observation',
        title: 'Kontrola nawadniania i wilgotności gleby',
        notes: 'Sprawdzono wilgotność gleby przy upale.',
      },
    });
  }

  // Sort by priority desc, then by urgency
  const urgencyOrder: Record<ActionUrgency, number> = { now: 4, today: 3, 'this-week': 2, 'plan-ahead': 1 };
  return actions
    .sort((a, b) =>
      urgencyOrder[b.urgency] - urgencyOrder[a.urgency] ||
      b.priority - a.priority
    )
    .slice(0, 12);
}
