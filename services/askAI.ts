import { Platform } from 'react-native';
import { VineyardProfile, DiseaseRisk } from '../types';
import { isPIWIVariety } from '../data/varietyData';
import { estimateBBCH } from './weeklyTasks';
import { buildAskPrompt } from '../src/services/ai/askPromptBuilder';
import { AskContextInput } from '../src/types/ai';

const OPENAI_KEY   = process.env.EXPO_PUBLIC_OPENAI_KEY  ?? '';
const OPENAI_MODEL = process.env.EXPO_PUBLIC_OPENAI_MODEL ?? 'gpt-4o';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  imageUri?: string;
  timestamp: number;
}


async function imageUriToDataUrl(uri: string): Promise<string> {
  const mime = uri.toLowerCase().endsWith('.png') ? 'image/png' : 'image/jpeg';
  if (Platform.OS === 'web') {
    const response = await fetch(uri);
    const blob = await response.blob();
    return new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }
  const FS = await import('expo-file-system/legacy');
  const b64 = await (FS as any).readAsStringAsync(uri, { encoding: 'base64' });
  return `data:${mime};base64,${b64}`;
}

export async function sendAskMessage(
  userText: string,
  history: ChatMessage[],
  profile: VineyardProfile | null,
  diseases: DiseaseRisk[],
  alerts: string[],
  imageUri?: string,
  logContext?: { treatments: string[]; observations: string[]; notes: string[] },
  bbchOverride?: number | null
): Promise<string> {
  if (!OPENAI_KEY || OPENAI_KEY === 'WKLEJ_NOWY_KLUCZ_TUTAJ') {
    throw new Error('OpenAI API key not configured.');
  }

  // Build A7 context from available data
  const now  = new Date();
  const bbch = bbchOverride ?? estimateBBCH(now.getMonth() + 1, now.getDate());
  const a7Input: AskContextInput = {
    vineyardProfile: profile,
    countryPack:     { countryCode: 'PL' },
    bbch,
    varieties:       (profile?.varieties ?? []).map((name) => ({ name, isPIWI: isPIWIVariety(name) })),
    diseaseRisks:    diseases.map((d) => ({
      diseaseId:           d.id as any,
      namePL:              d.namePL ?? d.name,
      score:               d.level,
      level:               d.level >= 60 ? 'high' as const : d.level >= 35 ? 'medium' as const : 'low' as const,
      confidence:          'extension_rule' as const,
      reasonsPL:           [d.description],
      recommendedChecksPL: [],
      dataLimitationsPL:   [],
      sourceIds:           [],
    })),
    recentLog: logContext ? [
      ...logContext.treatments.map((t) => ({ date: '', type: 'treatment' as const, comment: t })),
      ...logContext.observations.map((o) => ({ date: '', type: 'observation' as const, comment: o })),
    ] : [],
  };
  const { systemPrompt } = buildAskPrompt(a7Input);

  // Build history (last 8 exchanges = 16 messages)
  const historyMessages = history.slice(-16).map((m) => ({
    role: m.role,
    content: m.text,
  }));

  // Build current user message content
  const userContent: any[] = [{ type: 'text', text: userText }];
  if (imageUri) {
    const dataUrl = await imageUriToDataUrl(imageUri);
    userContent.push({ type: 'image_url', image_url: { url: dataUrl, detail: 'high' } });
  }

  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method:  'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${OPENAI_KEY}` },
    body: JSON.stringify({
      model:      OPENAI_MODEL,
      max_tokens: 800,
      messages: [
        { role: 'system', content: systemPrompt },
        ...historyMessages,
        { role: 'user', content: userContent },
      ],
    }),
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error((err as any)?.error?.message ?? `API error ${response.status}`);
  }

  const data = await response.json();
  return data.choices?.[0]?.message?.content ?? 'No response received.';
}
