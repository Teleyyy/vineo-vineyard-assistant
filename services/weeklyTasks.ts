import { DiseaseRisk, VineyardProfile } from '../types';
import { BBCH_GRAPEVINE, SPRAY_PROGRAM_STEPS, VARIETY_GROUP_TASKS_V1, DISEASE_PROFILES } from '../data/kb_v2';
import { getDetailForDisease, getDetailForBBCH } from '../data/taskDetails';
import {
  allVarietiesPIWI, isPIWIVariety,
  classifyVarietyGroup, getVarietyDiseaseDetail,
  VarietyGroup,
} from '../data/varietyData';
import { Colors } from '../constants/colors';
import { generateWeeklyTasks as generateWeeklyTasksA5 } from '../src/domain/recommendations/generateWeeklyTasks';
import type { DiseaseRisk as NewDiseaseRisk } from '../src/types/disease';

export interface GeneratedTask {
  id:            string;
  title:         string;
  note?:         string;
  priority:      'urgent' | 'normal' | 'low';
  priorityColor: string;
  done:          boolean;
  category:      string;
  source:        'disease' | 'weather' | 'phenology' | 'spray' | 'variety';
  doneKey?:      string;   // shared with actions tab for cross-tab sync — set at return
  howTo?:        string;
  expectedOutcome?: string;
  consequences?: string;
  product?:      string;
}

// ── BBCH estimation ───────────────────────────────────────────────────────────
export function estimateBBCH(month: number, day: number): number {
  if (month <= 2)                  return 0;
  if (month === 3 && day < 10)     return 1;
  if (month === 3 && day < 25)     return 5;
  if (month === 3)                 return 7;
  if (month === 4 && day < 5)      return 9;
  if (month === 4 && day < 15)     return 11;
  if (month === 4 && day < 25)     return 13;
  if (month === 4)                 return 15;
  if (month === 5 && day < 10)     return 19;
  if (month === 5 && day < 20)     return 53;
  if (month === 5)                 return 57;
  if (month === 6 && day < 5)      return 61;
  if (month === 6 && day < 15)     return 65;
  if (month === 6 && day < 25)     return 69;
  if (month === 6)                 return 71;
  if (month === 7 && day < 15)     return 73;
  if (month === 7)                 return 75;
  if (month === 8 && day < 10)     return 77;
  if (month === 8 && day < 20)     return 81;
  if (month === 8)                 return 83;
  if (month === 9 && day < 10)     return 85;
  if (month === 9 && day < 20)     return 89;
  if (month === 9)                 return 91;
  if (month === 10)                return 93;
  if (month === 11)                return 95;
  return 97;
}

function closestBBCHStage(bbch: number) {
  return BBCH_GRAPEVINE.reduce((best, s) =>
    Math.abs(s.bbch - bbch) < Math.abs(best.bbch - bbch) ? s : best
  );
}

export function currentBBCHLabel(): string {
  const now   = new Date();
  const bbch  = estimateBBCH(now.getMonth() + 1, now.getDate());
  const stage = closestBBCHStage(bbch);
  return `BBCH ${bbch} — ${stage.stagePL}`;
}

export function bbchLabel(bbch: number): string {
  const stage = closestBBCHStage(bbch);
  return `BBCH ${bbch} — ${stage.stagePL}`;
}

// Polish task titles keyed by (varietyGroup, urgency)
const POLISH_TASK_TITLES: Record<string, Record<string, string>> = {
  'piwi-high-resistance': {
    immediate:   'Inspekcja winnicy — odmiany odporne, sprawdź przebicia odporności',
    'this-week': 'Monitoring tygodniowy — kontrola liści i pędów (odmiany PIWI)',
    'plan-ahead':'Planowanie zabiegów — program zredukowany dla odmian odpornych',
  },
  'piwi-moderate': {
    immediate:   'Pilna kontrola winnicy — odmiany PIWI, umiarkowana odporność',
    'this-week': 'Monitoring tygodniowy — sprawdź objawy chorób (PIWI umiarkowane)',
    'plan-ahead':'Zaplanuj program ochrony dostosowany do odmian PIWI',
  },
  'classic-susceptible': {
    immediate:   'Pilna inspekcja — odmiany klasyczne, wysoka podatność na choroby',
    'this-week': 'Monitoring tygodniowy — kontrola objawów chorób (odmiany klasyczne)',
    'plan-ahead':'Zaplanuj pełny program ochrony dla odmian klasycznych',
  },
  'compact-bunch': {
    immediate:   'Pilna kontrola gronów — ryzyko szarej pleśni (grona zwarte)',
    'this-week': 'Sprawdź stan gronów i przepływ powietrza w strefie owocowania',
    'plan-ahead':'Zaplanuj usuwanie liści i zarządzanie koroną dla gronów zwartych',
  },
  'loose-bunch': {
    immediate:   'Inspekcja winnicy — kontrola zdrowia liści i pędów',
    'this-week': 'Monitoring tygodniowy — ocena stanu winorośli i warunków',
    'plan-ahead':'Planowanie prac agrotechnicznych na kolejny tydzień',
  },
};

// BBCH-based Polish task suffix
function bbchTaskNote(bbch: number, group: VarietyGroup): string {
  if (bbch <= 9)  return 'Sprawdź stare drewno, urazy zimowe i rany po cięciu.';
  if (bbch <= 19) return 'Chroń młode pędy przy wilgotnej pogodzie — krytyczny moment dla Phomopsis.';
  if (bbch <= 57) return 'Przed kwitnieniem: kluczowy okres ochrony przed mączniakami i czarną zgnilizną.';
  if (bbch <= 68) return 'Kwitnienie: najważniejszy moment ochrony — choroba i warunki decydują o jakości zbiorów.';
  if (bbch <= 77) return 'Po kwitnieniu: ochrona owoców, zarządzanie koroną, kontrola wilgotności gronów.';
  if (bbch <= 85) return 'Veraison: ryzyko szarej pleśni rośnie — kontroluj stan owoców po opadach.';
  return 'Dojrzewanie: minimalizuj zabiegi ochronne, obserwuj stan zdrowotny przed zbiorem.';
}

// ── Variety group tasks from KB v2 ───────────────────────────────────────────
function getVarietyGroupTasks(group: VarietyGroup, bbch: number): GeneratedTask[] {
  const matching = VARIETY_GROUP_TASKS_V1.filter(
    (t) => t.varietyGroup === group && bbch >= t.bbchFrom && bbch <= t.bbchTo
  );
  // Keep only ONE task per urgency level to prevent duplicate titles
  const byUrgency = new Map<string, typeof matching[0]>();
  for (const t of matching) {
    if (!byUrgency.has(t.urgency)) byUrgency.set(t.urgency, t);
  }
  const dedupedMatching = [...byUrgency.values()];

  return dedupedMatching.slice(0, 3).map((t, i) => {
    const polishTitle = POLISH_TASK_TITLES[group]?.[t.urgency] ?? t.task;
    return {
      id:            `vgt_${group}_${t.bbchFrom}_${i}`,
      title:         polishTitle,
      note:          bbchTaskNote(bbch, group),
      priority:      t.urgency === 'immediate' ? 'urgent'
                   : t.urgency === 'this-week' ? 'normal' : 'low',
      priorityColor: t.urgency === 'immediate' ? Colors.danger
                   : t.urgency === 'this-week' ? Colors.amber : Colors.textTertiary,
      done:          false,
      category:      'variety',
      source:        'variety' as const,
    };
  });
}

// ── Variety-specific critical window alert ────────────────────────────────────
const DISEASE_NAME_PL: Record<string, string> = {
  downy_mildew:          'mączniak rzekomy',
  powdery_mildew:        'mączniak właściwy',
  botrytis_bunch_rot:    'szara pleśń',
  black_rot:             'czarna zgnilizna',
  phomopsis_cane_leaf_spot: 'zgorzel pędów',
};

function getCriticalWindowAlert(varietyName: string, bbch: number): GeneratedTask | null {
  const detail = getVarietyDiseaseDetail(varietyName);
  if (!detail) return null;
  const window = detail.criticalWindows.find(
    (w) => bbch >= w.bbchFrom && bbch <= w.bbchTo
  );
  if (!window) return null;
  const diseasePL = DISEASE_NAME_PL[window.disease.split('/')[0]] ?? window.disease.replace(/_/g, ' ');
  return {
    id:            `crit_${varietyName}_${window.bbchFrom}`,
    title:         `Krytyczne okno dla ${varietyName}: ${diseasePL}`,
    note:          window.riskNote,
    priority:      'urgent',
    priorityColor: Colors.danger,
    done:          false,
    category:      'observation',
    source:        'variety' as const,
  };
}

// Polish spray step names
function translateSprayStep(name: string): string {
  const map: Record<string, string> = {
    'Early shoot protection: Phomopsis / black rot base':   'Ochrona wczesnych pędów: Phomopsis / czarna zgnilizna',
    'Immediate pre-bloom core protection':                  'Ochrona przedkwitnieniowa — kluczowy zabieg',
    'Bloom Botrytis decision':                              'Decyzja o ochronie przed szarą pleśnią w kwitnieniu',
    'Post-bloom critical fruit protection':                 'Ochrona owoców po kwitnieniu — krytyczny okres',
    'Bunch closure Botrytis / canopy hygiene':              'Zamykanie gronów — szara pleśń / higiena korony',
    'Veraison to harvest disease hygiene':                  'Veraison do zbioru — higiena fitosanitarna',
    'Organic early protection':                             'Ochrona wczesnosezonowa (ekologiczna)',
    'Organic pre-bloom/bloom core protection':              'Ochrona przedkwitnieniowa (ekologiczna)',
    'Organic post-bloom protection':                        'Ochrona pokwitnieniowa (ekologiczna)',
    'PIWI early scouting and optional protection':          'PIWI — wczesny monitoring, ewentualny zabieg',
    'PIWI pre-bloom safety check':                         'PIWI — kontrola bezpieczeństwa przed kwitnieniem',
    'PIWI late-season rot and canopy check':               'PIWI — kontrola zgnilizny i korony, późny sezon',
  };
  return map[name] ?? name;
}

// ── Main generator ────────────────────────────────────────────────────────────
export function generateWeeklyTasks(
  profile:          VineyardProfile | null,
  diseases:         DiseaseRisk[],
  alerts:           string[],
  selectedVariety?: string | null,
  bbchOverride?:    number | null
): GeneratedTask[] {
  const now  = new Date();
  const bbch = bbchOverride ?? estimateBBCH(now.getMonth() + 1, now.getDate());
  const tasks: GeneratedTask[] = [];
  const seen     = new Set<string>();

  const varieties  = profile?.varieties ?? [];
  const targetVars = selectedVariety ? [selectedVariety] : varieties;
  const allPIWI    = allVarietiesPIWI(targetVars);
  const program    = allPIWI ? 'piwi-reduced' : 'conventional';

  // 1 ─ Variety-specific KB v2 tasks ─────────────────────────────────────────
  if (selectedVariety) {
    const group = classifyVarietyGroup(selectedVariety);
    const critAlert = getCriticalWindowAlert(selectedVariety, bbch);
    if (critAlert) tasks.push(critAlert);
    getVarietyGroupTasks(group, bbch).forEach((t) => tasks.push(t));
  } else {
    // Aggregate: collect for each unique group in the vineyard
    const groups = new Set(targetVars.map((v) => classifyVarietyGroup(v)));
    for (const g of groups) {
      getVarietyGroupTasks(g, bbch).slice(0, 2).forEach((t) => tasks.push(t));
    }
  }

  // 2 ─ Disease-driven tasks ──────────────────────────────────────────────────
  const highRisk = diseases.filter((d) => d.level >= 60);
  const medRisk  = diseases.filter((d) => d.level >= 35 && d.level < 60);

  for (const d of highRisk) {
    const namePL = d.namePL ?? d.name;
    tasks.push({
      id:            `dis_high_${d.id}`,
      title:         `Inspekcja${selectedVariety ? ` (${selectedVariety})` : ''}: ${namePL} — WYSOKIE ryzyko`,
      note:          d.description,
      priority:      'urgent',
      priorityColor: Colors.danger,
      done:          false,
      category:      'observation',
      source:        'disease' as const,
    });
  }
  for (const d of medRisk.slice(0, 2)) {
    const namePL = d.namePL ?? d.name;
    tasks.push({
      id:            `dis_med_${d.id}`,
      title:         `Monitoring: ${namePL} — średnie ryzyko`,
      note:          d.description,
      priority:      'normal',
      priorityColor: Colors.amber,
      done:          false,
      category:      'observation',
      source:        'disease' as const,
    });
  }

  // 3 ─ Spray calendar fallback (if no variety-group tasks matched well) ──────
  if (tasks.filter((t) => t.source === 'spray').length === 0) {
    const spraySteps = SPRAY_PROGRAM_STEPS.filter(
      (s) => s.program === program && bbch >= s.bbchFrom && bbch <= s.bbchTo
    );
    for (const step of spraySteps.slice(0, 1)) {
      const highPrio = step.targetDiseases.some(
        (td) => (diseases.find((d) => d.id === td)?.level ?? 0) >= 35
      );
      tasks.push({
        id:            `spray_${step.id}`,
        title:         translateSprayStep(step.name) + (allPIWI ? ' (PIWI — program zredukowany)' : ''),
        note:          step.conditions,
        priority:      highPrio ? 'urgent' : 'normal',
        priorityColor: highPrio ? Colors.amber : Colors.textTertiary,
        done:          false,
        category:      'spray',
        source:        'spray' as const,
      });
    }
  }

  // 4 ─ Weather alert task ────────────────────────────────────────────────────
  if (alerts.length > 0) {
    tasks.push({
      id:            'weather_alert',
      title:         'Sprawdź harmonogram oprysków — aktywny alert pogodowy',
      note:          alerts[0],
      priority:      'urgent',
      priorityColor: Colors.amber,
      done:          false,
      category:      'spray',
      source:        'weather' as const,
    });
  }

  // 5 ─ Phenology fallback ────────────────────────────────────────────────────
  if (tasks.length === 0) {
    const stage = closestBBCHStage(bbch);
    tasks.push({
      id:            'fallback_scout',
      title:         'Tygodniowy przegląd winnicy',
      note:          `${stage.stagePL} (BBCH ${bbch}) — sprawdź liście, pędy i grona`,
      priority:      'normal',
      priorityColor: Colors.textTertiary,
      done:          false,
      category:      'observation',
      source:        'phenology' as const,
    });
  }

  // Deduplicate + cap + enrich with details + add doneKey
  const today = now.toISOString().split('T')[0];
  const idMap: Record<string, string> = {
    d1: 'downy_mildew', d2: 'powdery_mildew', d3: 'botrytis_bunch_rot',
    d4: 'black_rot',    d5: 'phomopsis_cane_leaf_spot', d6: 'anthracnose',
  };

  // ── A5 ACTION_RULES bridge ────────────────────────────────────────────────
  // Convert old DiseaseRisk[] → approximate new DiseaseRisk[] for A5 engine
  const OLD_TO_A5_ID: Record<string, string> = {
    d1: 'downy_mildew', d2: 'powdery_mildew', d3: 'botrytis',
    d4: 'black_rot', d5: 'phomopsis', d6: 'anthracnose',
    d8: 'water_stress', d9: 'sunburn', d10: 'sour_rot', d11: 'frost',
  };
  const a5DiseaseRisks: NewDiseaseRisk[] = diseases
    .filter((d) => OLD_TO_A5_ID[d.id])
    .map((d) => ({
      diseaseId:           OLD_TO_A5_ID[d.id] as any,
      namePL:              d.namePL ?? d.name,
      score:               d.level,
      level:               d.level >= 60 ? 'high' as const : d.level >= 35 ? 'medium' as const : 'low' as const,
      confidence:          'extension_rule' as const,
      reasonsPL:           [d.description],
      recommendedChecksPL: [],
      dataLimitationsPL:   [],
      sourceIds:           [],
    }));

  const a5Varieties = (profile?.varieties ?? []).map((name) => ({ name, isPIWI: isPIWIVariety(name) }));
  const a5Tasks = generateWeeklyTasksA5({
    bbch,
    month: new Date().getMonth() + 1,
    varieties: a5Varieties,
    diseaseRisks: a5DiseaseRisks,
    bbchOverride,
  });

  // Merge A5 tasks (as GeneratedTask) if not already covered
  const existingTitles = new Set(tasks.map((t) => t.title.toLowerCase().trim()));
  for (const a5 of a5Tasks) {
    if (!existingTitles.has(a5.titlePL.toLowerCase().trim())) {
      tasks.push({
        id:            a5.id,
        title:         a5.titlePL,
        note:          a5.whyNowPL,
        priority:      a5.urgency === 'immediate' ? 'urgent' : a5.urgency === 'today' ? 'normal' : 'low',
        priorityColor: a5.urgency === 'immediate' ? Colors.danger : a5.urgency === 'today' ? Colors.amber : Colors.sage,
        done:          false,
        category:      a5.category,
        source:        'phenology' as const,
        doneKey:       a5.doneKey,
        howTo:         a5.howToPL,
        expectedOutcome: a5.expectedOutcomePL,
        consequences:  a5.consequencesPL,
      });
    }
  }

  const seenTitles = new Set<string>();
  return tasks
    .filter((t) => {
      if (seen.has(t.id))       return false; seen.add(t.id);
      if (seenTitles.has(t.title)) return false; seenTitles.add(t.title);
      return true;
    })
    .slice(0, 5)
    .map((t) => {
      // Resolve detail for task
      let detail = (t as any)._detail ?? null;
      if (!detail) {
        if (t.source === 'disease') {
          const kbId = idMap[t.id.replace('dis_high_','').replace('dis_med_','')] ?? null;
          detail = kbId ? getDetailForDisease(kbId, bbch) : null;
        } else {
          detail = getDetailForBBCH(t.category, bbch) ?? null;
        }
      }
      return {
        ...t,
        doneKey:        `done_task_${t.id}_${today}`,
        howTo:          detail?.howTo,
        expectedOutcome:detail?.expectedOutcome,
        consequences:   detail?.consequences,
        product:        detail?.product,
      } as GeneratedTask;
    });
}
