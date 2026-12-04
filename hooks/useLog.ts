import { useState, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { LogEntry } from '../types';
import { SAMPLE_LOG } from '../data/mock';

const LOG_KEY = 'vineyard_log';

export async function loadLog(): Promise<LogEntry[]> {
  const raw = await AsyncStorage.getItem(LOG_KEY);
  if (raw) return JSON.parse(raw);
  // First load: return sample entries (not saved yet)
  return SAMPLE_LOG;
}

export async function saveLog(entries: LogEntry[]): Promise<void> {
  await AsyncStorage.setItem(LOG_KEY, JSON.stringify(entries));
}

export async function addLogEntry(entry: LogEntry): Promise<LogEntry[]> {
  const current = await loadLog();
  // First real entry: purge all sample entries
  const withoutSamples = current.filter((e) => !e.isSample);
  const updated = [entry, ...withoutSamples];
  await saveLog(updated);
  return updated;
}

export async function getRealLogEntries(): Promise<LogEntry[]> {
  const all = await loadLog();
  return all.filter((e) => !e.isSample);
}

// Returns recent real entries for AI context (last N days)
export async function getRecentEntriesForContext(days = 14): Promise<{
  treatments: string[];
  observations: string[];
  notes: string[];
}> {
  const entries = await getRealLogEntries();
  const cutoff  = Date.now() - days * 24 * 60 * 60 * 1000;
  const recent  = entries.filter((e) => new Date(e.date).getTime() > cutoff);

  return {
    treatments:   recent.filter((e) => e.type === 'treatment').map(
      (e) => `${e.date}: ${e.title}${e.notes ? ' — ' + e.notes.slice(0, 80) : ''}`
    ),
    observations: recent.filter((e) => e.type === 'observation').map(
      (e) => `${e.date}: ${e.title}${e.notes ? ' — ' + e.notes.slice(0, 80) : ''}`
    ),
    notes:        recent.filter((e) => e.type === 'note').map(
      (e) => `${e.date}: ${e.title}${e.notes ? ' — ' + e.notes.slice(0, 80) : ''}`
    ),
  };
}

export async function deleteLogEntry(id: string): Promise<LogEntry[]> {
  const current = await loadLog();
  const updated = current.filter((e) => e.id !== id);
  await saveLog(updated);
  return updated;
}

export function useLog() {
  const [entries, setEntries] = useState<LogEntry[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const data = await loadLog();
    setEntries(data);
    setLoading(false);
  }, []);

  const addEntry = useCallback(async (entry: LogEntry) => {
    const updated = await addLogEntry(entry);
    setEntries(updated);
    return updated;
  }, []);

  const deleteEntry = useCallback(async (id: string) => {
    const updated = await deleteLogEntry(id);
    setEntries(updated);
  }, []);

  return { entries, loading, load, addEntry, deleteEntry };
}
