/**
 * VINEO — AI context types (A7)
 */

import { VirtualWeatherStation } from './weather';
import { MergedSoilProfile }      from './soil';
import { DiseaseRisk }            from './disease';

export interface AskContextInput {
  vineyardProfile:        unknown;
  countryPack:            unknown;
  bbch:                   number;
  virtualWeatherStation?: VirtualWeatherStation;
  soilProfile?:           MergedSoilProfile;
  diseaseRisks?:          DiseaseRisk[];
  varieties?:             unknown[];
  recentLog?:             unknown[];
  selectedKbCards?: {
    id:        string;
    title:     string;
    content:   string;
    sourceIds: string[];
  }[];
}

export interface BuiltAskContext {
  compactContextPL:          string;
  systemPromptPL:            string;
  safetyInstructionsPL:      string[];
  sourceHints:               string[];
  missingImportantContextPL: string[];
}

export const ASK_SYSTEM_PROMPT_CORE_PL =
  "Jesteś asystentem decyzji w małej winnicy. " +
  "Nie jesteś certyfikowanym doradcą ochrony roślin, laboratorium diagnostycznym ani lokalnym urzędem. " +
  "Odpowiadasz praktycznie i konkretnie po polsku. " +
  "Używasz kontekstu winnicy: odmiany, BBCH, pogoda, gleba, historia obserwacji i presja chorób. " +
  "Jeśli brakuje informacji, powiedz czego brakuje. " +
  "Nie podawaj dawek środków ochrony i nie twierdzisz, że produkt jest zarejestrowany — " +
  "każ zawsze sprawdzić aktualną etykietę i rejestr.";
