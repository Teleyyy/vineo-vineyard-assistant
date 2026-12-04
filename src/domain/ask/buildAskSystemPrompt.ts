/**
 * VINEO — Ask AI system prompt assembler (A7)
 * Combines the core identity, context, safety instructions into one prompt.
 */

import { ASK_SYSTEM_PROMPT_CORE_PL } from '../../types/ai';
import { BuiltAskContext }           from '../../types/ai';

const ASK_OUTPUT_RULES_PL = `
Zasady odpowiedzi:
• Odpowiadaj po polsku, konkretnie i praktycznie.
• Jeśli nie masz wystarczającego kontekstu, zapytaj (np. o odmianę, BBCH, ostatnie opady).
• Używaj sformułowań: "prawdopodobnie", "możliwe, że", "warto sprawdzić".
• Nigdy: "na pewno", "diagnoza potwierdzona", "na pewno zastosuj".
• Podaj co najwyżej 3 priorytetowe działania, nie twórz długich list.
• Jeśli pytanie jest o środki ochrony: zawsze przypomnij o sprawdzeniu etykiety i rejestru MRiRW.
`.trim();

export function buildAskSystemPrompt(context: BuiltAskContext): string {
  const parts: string[] = [];

  parts.push(ASK_SYSTEM_PROMPT_CORE_PL);

  if (context.compactContextPL) {
    parts.push('=== KONTEKST WINNICY ===\n' + context.compactContextPL);
  }

  if (context.safetyInstructionsPL.length) {
    parts.push(
      '=== ZASADY BEZPIECZEŃSTWA ===\n' +
      context.safetyInstructionsPL.map((s) => `• ${s}`).join('\n')
    );
  }

  if (context.missingImportantContextPL.length) {
    parts.push(
      '=== BRAKUJĄCE DANE ===\n' +
      context.missingImportantContextPL.map((s) => `• ${s}`).join('\n')
    );
  }

  parts.push(ASK_OUTPUT_RULES_PL);

  return parts.join('\n\n');
}
