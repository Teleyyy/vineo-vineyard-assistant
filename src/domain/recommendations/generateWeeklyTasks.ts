/**
 * VINEO — Weekly tasks generator V1 (A5)
 * Generates max 5 concrete tasks from context.
 */

import { WeeklyTask, TaskUrgency } from '../../types/tasks';
import { DiseaseRisk }             from '../../types/disease';
import { VirtualWeatherStation }   from '../../types/weather';
import { MergedSoilProfile }       from '../../types/soil';
import { ACTION_RULES }            from '../../../data/kb/actionRules';
import { sortByUrgency, deduplicateByTitle } from './taskDeduplication';

export interface WeeklyTasksInput {
  bbch:            number;
  month:           number;
  varieties:       { name: string; isPIWI?: boolean }[];
  diseaseRisks:    DiseaseRisk[];
  weatherStation?: VirtualWeatherStation;
  soilProfile?:    MergedSoilProfile;
  recentLog?:      { date: string; type: string; comment?: string }[];
  doneKeys?:       Set<string>;
  countryCode?:    'PL' | 'PT';
  bbchOverride?:   number | null;
}

const MAX_TASKS = 5;

function formatWhyNow(
  template: string,
  bbch:     number,
  disease?: DiseaseRisk
): string {
  return template
    .replace('{bbch}',         String(bbch))
    .replace('{disease}',      disease?.namePL ?? '')
    .replace('{diseaseLevel}', disease?.level === 'high' ? 'wysokie' : disease?.level === 'medium' ? 'średnie' : 'niskie')
    .replace('{frostThreshold}', bbch <= 9 ? '-4°C' : '-2°C');
}

export function generateWeeklyTasks(input: WeeklyTasksInput): WeeklyTask[] {
  const { bbch, month, diseaseRisks, doneKeys = new Set() } = input;
  const tasks: WeeklyTask[] = [];

  for (const rule of ACTION_RULES) {
    if (tasks.length >= MAX_TASKS * 2) break;   // collect more, trim later

    // BBCH window
    if (bbch < rule.bbchMin || bbch > rule.bbchMax) continue;

    // Month window
    if (rule.monthMin && month < rule.monthMin) continue;
    if (rule.monthMax && month > rule.monthMax) continue;

    // Skip if already done
    if (doneKeys.has(rule.id)) continue;

    // Disease trigger
    let triggerDisease: DiseaseRisk | undefined;
    if (rule.triggerDiseases.length > 0) {
      triggerDisease = diseaseRisks.find(
        (d) => rule.triggerDiseases.includes(d.diseaseId) && d.score >= rule.minDiseaseScore
      );
      if (!triggerDisease) continue;
    }

    const sprayWindow = input.weatherStation?.derived.sprayWindow;
    const task: WeeklyTask = {
      id:                rule.id,
      titlePL:           rule.titlePL,
      category:          rule.category,
      urgency:           rule.urgency,
      whyNowPL:          formatWhyNow(rule.whyNowTemplate, bbch, triggerDisease),
      howToPL:           rule.howToPL,
      expectedOutcomePL: rule.expectedOutcomePL,
      consequencesPL:    rule.consequencesPL,
      confidence:        triggerDisease ? triggerDisease.confidence : 'extension_rule',
      relatedDiseases:   rule.triggerDiseases,
      relatedVarieties:  input.varieties.map((v) => v.name),
      weatherWindow:     rule.category === 'spray_window' ? sprayWindow : undefined,
      sourceIds:         rule.sourceIds,
      doneKey:           `task_${rule.id}_${new Date().toISOString().split('T')[0]}`,
    };
    tasks.push(task);
  }

  // If no rules triggered and BBCH is defined, add a default monitoring task
  if (tasks.length === 0) {
    tasks.push({
      id:                'default_monitoring',
      titlePL:           'Tygodniowy przegląd winnicy',
      category:          'monitoring',
      urgency:           'this_week',
      whyNowPL:          `BBCH ${bbch} — regularna kontrola jest podstawą zarządzania winnicą.`,
      howToPL:           '1. Przejdź wszystkie rzędy. 2. Sprawdź liście, pędy i grona. 3. Zapisz obserwacje w dzienniku.',
      expectedOutcomePL: 'Aktualny obraz stanu zdrowotnego winnicy.',
      consequencesPL:    'Bez regularnych przeglądów problemy są wykrywane zbyt późno.',
      confidence:        'extension_rule',
      relatedDiseases:   [],
      relatedVarieties:  input.varieties.map((v) => v.name),
      sourceIds:         ['InHort_PL_2026'],
      doneKey:           `task_default_monitoring_${new Date().toISOString().split('T')[0]}`,
    });
  }

  return sortByUrgency(deduplicateByTitle(tasks)).slice(0, MAX_TASKS);
}
