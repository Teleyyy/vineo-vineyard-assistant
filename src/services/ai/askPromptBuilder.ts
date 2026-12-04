/**
 * VINEO — Ask AI prompt builder service (A7)
 * Orchestrates buildAskContext + buildAskSystemPrompt into a ready-to-send prompt.
 */

import { AskContextInput, BuiltAskContext } from '../../types/ai';
import { buildAskContext }                  from '../../domain/ask/buildAskContext';
import { buildAskSystemPrompt }             from '../../domain/ask/buildAskSystemPrompt';

export interface BuiltAskPrompt {
  systemPrompt:  string;
  context:       BuiltAskContext;
}

export function buildAskPrompt(input: AskContextInput): BuiltAskPrompt {
  const context     = buildAskContext(input);
  const systemPrompt = buildAskSystemPrompt(context);
  context.systemPromptPL = systemPrompt;   // back-fill for callers that need it

  return { systemPrompt, context };
}
