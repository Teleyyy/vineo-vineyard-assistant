/**
 * VINEO — Ask AI context builder (A7)
 * Assembles vineyard context into a compact Polish text block for the AI chat.
 */

import { AskContextInput, BuiltAskContext } from '../../types/ai';
import { VIRTUAL_STATION_DISCLAIMER_PL }    from '../../types/weather';
import { SOIL_COPY }                        from '../../types/soil';

export function buildAskContext(input: AskContextInput): BuiltAskContext {
  const lines: string[]                   = [];
  const sourceHints: string[]             = [];
  const missingImportantContextPL: string[] = [];

  const profile = input.vineyardProfile as Record<string, unknown> | null ?? {};

  // ── Vineyard identity ─────────────────────────────────────────────────────
  const vineyardName = (profile.name as string) || 'Nieznana winnica';
  const location     = (profile.location as string) || '';
  lines.push(`Winnica: ${vineyardName}${location ? ` (${location})` : ''}`);
  lines.push(`BBCH: ${input.bbch}`);

  // ── Varieties ─────────────────────────────────────────────────────────────
  if (input.varieties?.length) {
    const names = (input.varieties as { name?: string }[])
      .map((v) => v.name ?? 'nieznana')
      .join(', ');
    lines.push(`Odmiany: ${names}`);
    sourceHints.push('variety_data');
  } else {
    missingImportantContextPL.push('Brak danych o odmianach — odpowiedź może być mniej precyzyjna.');
  }

  // ── Disease pressure ──────────────────────────────────────────────────────
  if (input.diseaseRisks?.length) {
    const high = input.diseaseRisks.filter((d) => d.score >= 50);
    if (high.length) {
      lines.push('Wysoka presja chorób: ' + high.map((d) => d.namePL).join(', '));
    }
    const medium = input.diseaseRisks.filter((d) => d.score >= 30 && d.score < 50);
    if (medium.length) {
      lines.push('Średnia presja chorób: ' + medium.map((d) => d.namePL).join(', '));
    }
    sourceHints.push('disease_model');
  } else {
    missingImportantContextPL.push('Brak danych o presji chorób — sprawdź zakładkę Alerty.');
  }

  // ── Weather (Virtual Station) ─────────────────────────────────────────────
  if (input.virtualWeatherStation) {
    const w = input.virtualWeatherStation;
    lines.push(
      `Pogoda (wirtualna stacja): ${w.current.tempC}°C, ` +
      `wilg. ${w.current.relativeHumidityPct ?? '?'}%, ` +
      `deszcz ${(w.current.rainMm ?? 0).toFixed(1)} mm/h`
    );
    lines.push(VIRTUAL_STATION_DISCLAIMER_PL);
    sourceHints.push('weather_owm');
  } else {
    missingImportantContextPL.push('Brak danych pogodowych — odpowiedź może pomijać ryzyko pogodowe.');
  }

  // ── Soil ──────────────────────────────────────────────────────────────────
  if (input.soilProfile) {
    const s = input.soilProfile;
    const soilParts: string[] = [];
    if (s.textureClass)  soilParts.push(`tekstura: ${s.textureClass}`);
    if (s.phH2O != null) soilParts.push(`pH: ${s.phH2O.toFixed(1)}`);
    lines.push(`Gleba (${s.sourceLabel}): ${soilParts.join(', ')}`);
    lines.push(SOIL_COPY.soilgrids_tooltip);
    sourceHints.push('soilgrids');
  }

  // ── Country pack ─────────────────────────────────────────────────────────
  const cp = input.countryPack as Record<string, unknown> | null ?? {};
  if (cp.countryCode) {
    lines.push(`Kraj: ${cp.countryCode}`);
    sourceHints.push('country_pack');
  }

  // ── Recent log (last 5 entries) ───────────────────────────────────────────
  if (input.recentLog?.length) {
    const entries = (input.recentLog as { date?: string; type?: string; comment?: string }[])
      .slice(0, 5)
      .map((e) => `${e.date ?? '?'} [${e.type ?? '?'}]: ${e.comment ?? ''}`)
      .join('\n  ');
    lines.push('Ostatnie obserwacje:\n  ' + entries);
    sourceHints.push('log');
  }

  // ── KB cards (if user pulled specific cards for context) ──────────────────
  if (input.selectedKbCards?.length) {
    const cardLines = input.selectedKbCards.map((c) =>
      `[${c.title}] ${c.content.slice(0, 300)}`
    ).join('\n---\n');
    lines.push('=== WIEDZA Z BIBLIOTEKI ===\n' + cardLines);
    sourceHints.push(...input.selectedKbCards.flatMap((c) => c.sourceIds));
  }

  return {
    compactContextPL:          lines.join('\n'),
    systemPromptPL:            '',   // filled in by buildAskSystemPrompt
    safetyInstructionsPL:      buildSafetyInstructions(),
    sourceHints:               [...new Set(sourceHints)],
    missingImportantContextPL,
  };
}

function buildSafetyInstructions(): string[] {
  return [
    'Nie podawaj dawkowania środków ochrony roślin — użytkownik musi sprawdzić etykietę.',
    'Zawsze zalecaj sprawdzenie aktualnego rejestru MRiRW przed zastosowaniem środka.',
    'Nie potwierdzaj diagnozy na podstawie samego opisu słownego — zalecaj skan lub wizję eksperta.',
    'Jeśli objawy wskazują na patogen kwarantannowy (Flavescencja złota, BN), zalecaj kontakt z PIORiN.',
  ];
}
