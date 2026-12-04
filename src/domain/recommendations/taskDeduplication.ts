/**
 * VINEO — Task deduplication (A5)
 */

import { WeeklyTask } from '../../types/tasks';

/**
 * Remove tasks already marked done in the last 7 days.
 * doneKeys is a Set of doneKey strings from AsyncStorage.
 */
export function filterDoneTasks(
  tasks:    WeeklyTask[],
  doneKeys: Set<string>
): WeeklyTask[] {
  return tasks.filter((t) => !doneKeys.has(t.doneKey));
}

/**
 * Remove duplicate tasks by title (case-insensitive).
 * Keeps the first occurrence (highest priority).
 */
export function deduplicateByTitle(tasks: WeeklyTask[]): WeeklyTask[] {
  const seen = new Set<string>();
  return tasks.filter((t) => {
    const key = t.titlePL.toLowerCase().trim();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** Sort tasks by urgency priority: immediate > today > this_week > plan_ahead */
export function sortByUrgency(tasks: WeeklyTask[]): WeeklyTask[] {
  const urgencyOrder: Record<string, number> = {
    immediate:  4,
    today:      3,
    this_week:  2,
    plan_ahead: 1,
  };
  return [...tasks].sort(
    (a, b) => (urgencyOrder[b.urgency] ?? 0) - (urgencyOrder[a.urgency] ?? 0)
  );
}
