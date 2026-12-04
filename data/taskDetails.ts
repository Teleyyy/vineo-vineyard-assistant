/**
 * Operational task details — research-backed, field-validated for Polish small vineyards.
 * Sources: InHort Program ochrony winorośli 2026, Agroscope, Cornell Grape Extension.
 */

export interface TaskDetail {
  taskId:          string;
  howTo:           string;
  expectedOutcome: string;
  consequences:    string;
  product?:        string;
  bbchMin?:        number;
  bbchMax?:        number;
}

export const TASK_DETAILS: TaskDetail[] = [

  {
    taskId:  'shoot-positioning',
    bbchMin: 13, bbchMax: 57,
    howTo:
      '1. Przejdź rząd po rzędzie i ustaw młode latorośle pionowo między drutami prowadzącymi, zanim zaczną drewnieć. 2. Wkładaj pędy luźno — nie zaginaj wierzchołka wzrostu, nie zaciskaj sznurka na tkance. 3. Usuń tylko pędy zbędne: wyrastające z pnia poniżej strefy owocowania, bardzo słabe lub rosnące do środka. 4. Zostaw prześwity w ścianie liści, żeby oprysk i powietrze mogły wejść do środka krzewu.',
    expectedOutcome:
      'Ściana liści jest równa, pionowa i przewiewna, a przyszła strefa gron nie jest ukryta w splątanych pędach. Krzew łatwiej opryskać i skontrolować od środka.',
    consequences:
      'Splątane pędy utrzymują wilgoć i zwiększają presję mączniaka rzekomego, mączniaka prawdziwego i szarej pleśni. Opóźnienie sprawi, że pędy zdrewnieją i będą się łamać przy prostowaniu.',
  },
  {
    taskId:  'leaf-removal-fruit-zone',
    bbchMin: 71, bbchMax: 77,
    howTo:
      '1. Zacznij po zawiązaniu owoców, gdy jagody są jeszcze małe — pracuj od strony porannego słońca. 2. Usuń 1–3 liście bezpośrednio zasłaniające grono oraz liście dotykające jagód lub zamykające wilgotną kieszeń. 3. Nie odsłaniaj całych gron od strony południowej lub zachodniej przed falą upałów. 4. Grona mają być widoczne i przewiewne, ale nadal częściowo chronione liśćmi.',
    expectedOutcome:
      'Strefa owocowania szybciej wysycha po deszczu i rosie, grona są łatwiejsze do kontroli i lepiej pokrywane opryskiem. Jagody stopniowo przyzwyczajają się do ekspozycji.',
    consequences:
      'Brak odlistnienia zwiększy wilgotność w strefie gron i ryzyko szarej pleśni oraz kwaśnej zgnilizny. Zbyt mocne lub spóźnione odlistnienie może wywołać oparzenia słoneczne jagód.',
  },
  // --- obciete do publicznego repozytorium ---
  // Pelna baza liczy 15 wpisow; tu zostaly 2 pierwsze, zeby pokazac
  // ksztalt danych. Typy powyzej opisuja komplet.
];

// Quick lookup by taskId
const _map = new Map(TASK_DETAILS.map((d) => [d.taskId, d]));
export function getTaskDetail(taskId: string): TaskDetail | undefined {
  return _map.get(taskId);
}

// Disease lookup — always returns detail (no strict BBCH blocking, just context)
export function getDetailForDisease(diseaseId: string, _bbch?: number): TaskDetail | undefined {
  const mapDisease: Record<string, string> = {
    downy_mildew:             'downy-mildew-inspection',
    powdery_mildew:           'powdery-mildew-inspection',
    botrytis_bunch_rot:       'botrytis-inspection',
    black_rot:                'black-rot-inspection',
    phomopsis_cane_leaf_spot: 'leaf-underside-check',
    anthracnose:              'leaf-underside-check',
    // Additional context diseases map to closest task
    esca_complex:             'weekly-monitoring',
    water_stress:             'irrigation-heat-check',
    sunburn_heat_damage:      'irrigation-heat-check',
    sour_rot:                 'botrytis-inspection',
    frost_damage:             'spring-frost-control',
  };
  const id = mapDisease[diseaseId];
  return id ? _map.get(id) : undefined;
}

// BBCH-aware detail lookup with comprehensive fallbacks for all phases
export function getDetailForBBCH(category: string, bbch: number): TaskDetail | undefined {
  if (category === 'canopy') {
    if (bbch >= 77)           return _map.get('pre-bunch-closure-spray')   ?? _map.get('cluster-thinning');
    if (bbch >= 71)           return _map.get('leaf-removal-fruit-zone')   ?? _map.get('shoot-positioning');
    if (bbch >= 13)           return _map.get('shoot-positioning');
    if (bbch <= 9)            return _map.get('remove-mummies');
  }
  if (category === 'spray') {
    if (bbch >= 77 && bbch <= 79) return _map.get('pre-bunch-closure-spray');
    if (bbch >= 85)               return _map.get('brix-measurement');      // near harvest, no more sprays
    return _map.get('preventive-spray');
  }
  if (category === 'observation') {
    if (bbch <= 9)  return _map.get('remove-mummies');
    if (bbch <= 15) return _map.get('spring-frost-control');
    if (bbch >= 85) return _map.get('brix-measurement');
    return _map.get('weekly-monitoring');
  }
  if (category === 'harvest') return _map.get('brix-measurement');
  if (category === 'soil')    return _map.get('irrigation-heat-check');
  if (category === 'variety') {
    if (bbch >= 71) return _map.get('leaf-removal-fruit-zone');
    if (bbch >= 13) return _map.get('shoot-positioning');
    return _map.get('weekly-monitoring');
  }
  // Ultimate fallback
  return _map.get('weekly-monitoring');
}
