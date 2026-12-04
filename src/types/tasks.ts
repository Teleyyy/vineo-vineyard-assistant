/**
 * VINEO — Weekly task types (A5)
 */

import { KnowledgeConfidence }   from '../../data/kb/confidence';
import { SprayWindowAssessment } from './weather';

export type TaskUrgency = "immediate" | "today" | "this_week" | "plan_ahead";

export type TaskCategory =
  | "monitoring"
  | "canopy"
  | "spray_window"
  | "soil_water"
  | "harvest"
  | "frost"
  | "log";

export interface WeeklyTask {
  id:                  string;
  titlePL:             string;
  category:            TaskCategory;
  urgency:             TaskUrgency;
  whyNowPL:            string;       // concrete reason (weather, BBCH, disease pressure)
  howToPL:             string;       // step-by-step instructions
  expectedOutcomePL:   string;       // what you're looking for / what success looks like
  consequencesPL:      string;       // what happens if skipped
  confidence:          KnowledgeConfidence;
  relatedDiseases:     string[];
  relatedVarieties:    string[];
  weatherWindow?:      SprayWindowAssessment;
  sourceIds:           string[];
  doneKey:             string;       // stable unique key for done-tracking
}
