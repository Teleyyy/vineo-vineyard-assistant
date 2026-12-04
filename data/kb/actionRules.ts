/**
 * VINEO — Action rules KB (A5)
 * Maps BBCH range + disease + season to concrete task parameters.
 */

import { TaskCategory, TaskUrgency } from '../../src/types/tasks';

export interface ActionRule {
  id:              string;
  titlePL:         string;
  category:        TaskCategory;
  bbchMin:         number;
  bbchMax:         number;
  monthMin?:       number;
  monthMax?:       number;
  triggerDiseases: string[];
  minDiseaseScore: number;     // trigger if any disease in list >= this score
  urgency:         TaskUrgency;
  whyNowTemplate: string;      // may contain {disease}, {bbch}, {temp} placeholders
  howToPL:         string;
  expectedOutcomePL: string;
  consequencesPL:    string;
  sourceIds:         string[];
}

export const ACTION_RULES: ActionRule[] = [
  {
    id:              'inspect_downy_after_rain',
    titlePL:         'Inspekcja liści po opadach — mączniak rzekomy',
    category:        'monitoring',
    bbchMin: 13, bbchMax: 79,
    triggerDiseases: ['downy_mildew'],
    minDiseaseScore: 35,
    urgency:         'today',
    whyNowTemplate:  'Presja mączniaka rzekomego: {diseaseLevel}. Wilgotność liści sprzyja zarodnikowaniu.',
    howToPL:         '1. Sprawdź spód liści na 10–15 krzewach z różnych rzędów. 2. Szukaj olejistych plam od góry i białego nalotu od spodu. 3. Zanotuj % dotkniętych liści i lokalizację ognisk.',
    expectedOutcomePL: 'Wczesne wykrycie ogniska infekcji zanim choroba przejdzie na grona.',
    consequencesPL:    'Pominięcie kontroli po wilgotnym okresie może pozwolić na kolejne cykle infekcji.',
    sourceIds:         ['Cornell_GrapeExt', 'InHort_PL_2026'],
  },
  {
    id:              'inspect_powdery_flowering',
    titlePL:         'Inspekcja kwiatostanów — mączniak właściwy',
    category:        'monitoring',
    bbchMin: 53, bbchMax: 75,
    triggerDiseases: ['powdery_mildew'],
    minDiseaseScore: 35,
    urgency:         'today',
    whyNowTemplate:  'Presja mączniaka właściwego: {diseaseLevel}. Kwitnienie i zawiązywanie to okno krytyczne.',
    howToPL:         '1. Sprawdź wierzchołki pędów, szypułki i grona. 2. Szukaj szarego mączystego nalotu. 3. Oceń czy objawy są punktowe czy się rozlewają.',
    expectedOutcomePL: 'Wykrycie pierwszych kolonii zanim grona zostaną porażone.',
    consequencesPL:    'Porażenie gronów przy kwitnieniu może prowadzić do pękania jagód i wtórnych zgnilizn.',
    sourceIds:         ['UCIPM_Grape'],
  },
  {
    id:              'inspect_botrytis_cluster',
    titlePL:         'Inspekcja gronów — szara pleśń',
    category:        'monitoring',
    bbchMin: 71, bbchMax: 89,
    triggerDiseases: ['botrytis'],
    minDiseaseScore: 35,
    urgency:         'today',
    whyNowTemplate:  'Presja szarej pleśni: {diseaseLevel}. Wilgotność i temperatura sprzyjają infekcji gronów.',
    howToPL:         '1. Rozchyl kiście — szukaj mięknących jagód, szarego nalotu. 2. Sprawdź strefę owocowania, szczególnie odmiany o zwartych gronach. 3. Usuń porażone jagody do pojemnika.',
    expectedOutcomePL: 'Ograniczenie ognisk przed rozwinięciem się w zamkniętych gronach.',
    consequencesPL:    'Botrytis wewnątrz grona jest niewidoczna z zewnątrz — można ją wykryć dopiero przy zbiorze.',
    sourceIds:         ['Cornell_GrapeExt'],
  },
  {
    id:              'shoot_positioning',
    titlePL:         'Pozycjonowanie pędów',
    category:        'canopy',
    bbchMin: 13, bbchMax: 57,
    triggerDiseases: [],
    minDiseaseScore: 0,
    urgency:         'this_week',
    whyNowTemplate:  'BBCH {bbch} — pędy rosną szybko, zanim zdrewnieją trudno je pozycjonować.',
    howToPL:         '1. Wkładaj pędy pionowo między druty. 2. Usuń pędy zbędne poniżej strefy owocowania. 3. Zostaw prześwity dla przepływu powietrza.',
    expectedOutcomePL: 'Równa ściana liści ułatwia oprysk i kontrolę.',
    consequencesPL:    'Splątane pędy dłużej utrzymują wilgoć — wyższe ryzyko mączniaków.',
    sourceIds:         ['InHort_PL_2026'],
  },
  {
    id:              'leaf_removal_fruit_zone',
    titlePL:         'Odlistnienie strefy owocowania',
    category:        'canopy',
    bbchMin: 71, bbchMax: 77,
    triggerDiseases: ['botrytis', 'sour_rot'],
    minDiseaseScore: 0,
    urgency:         'this_week',
    whyNowTemplate:  'BBCH {bbch} — jagody rosną, zamknięcie gronów zbliża się. To ostatnie dobre okno na odlistnienie.',
    howToPL:         '1. Usuń 1–3 liście od strony porannego słońca przy gronach. 2. Nie odsłaniaj całkowicie przy naważnych upałach. 3. Grona mają być przewiewne, nie spieczone.',
    expectedOutcomePL: 'Szybsze wysychanie gronów po deszczu, lepsza penetracja oprysku.',
    consequencesPL:    'Brak odlistnienia zwiększa wilgotność w strefie gron i ryzyko Botrytis.',
    sourceIds:         ['InHort_PL_2026', 'Agroscope_CH'],
  },
  {
    id:              'frost_preparation',
    titlePL:         'Przygotowanie na przymrozek',
    category:        'frost',
    bbchMin: 5, bbchMax: 55,
    monthMin: 3, monthMax: 5,
    triggerDiseases: ['frost'],
    minDiseaseScore: 40,
    urgency:         'immediate',
    whyNowTemplate:  'Prognozowany przymrozek. Zielone tkanki podatne na uszkodzenia już od {frostThreshold}°C.',
    howToPL:         '1. Umieść termometr na wysokości pąków. 2. Skoś trawę pod krzewami. 3. Przygotuj osłony lub świece. 4. Rano nie oceniaj uszkodzeń — poczekaj aż tkanki odmarzną.',
    expectedOutcomePL: 'Wykrycie realnego ryzyka w miejscu winnicy i reakcja przed wschodem słońca.',
    consequencesPL:    'Jedna mroźna noc może zniszczyć cały plon roku.',
    sourceIds:         ['MSU_GrapeExt', 'WSU_GrapeExt'],
  },
  {
    id:              'brix_check',
    titlePL:         'Pomiar Brix — ocena dojrzałości',
    category:        'harvest',
    bbchMin: 85, bbchMax: 89,
    triggerDiseases: [],
    minDiseaseScore: 0,
    urgency:         'this_week',
    whyNowTemplate:  'BBCH {bbch} — jagody miękną, dojrzewanie aktywne. Czas zacząć pomiary.',
    howToPL:         '1. Pobierz 50–100 jagód z różnych krzewów i rzędów. 2. Nie tylko te najładniejsze — bierz przeciętne. 3. Zmierz refraktometrem i zapisz Brix, datę i odmianę.',
    expectedOutcomePL: 'Reprezentatywny pomiar dojrzałości jako podstawa decyzji o zbiorze.',
    consequencesPL:    'Zbiór za wcześnie = zielony profil. Za późno = ryzyko gnicia i niższej jakości.',
    sourceIds:         ['Cornell_GrapeExt', 'OIV'],
  },
  {
    id:              'irrigation_heat_check',
    titlePL:         'Sprawdzenie nawadniania — ryzyko stresu wodnego',
    category:        'soil_water',
    bbchMin: 53, bbchMax: 89,
    triggerDiseases: ['water_stress'],
    minDiseaseScore: 35,
    urgency:         'today',
    whyNowTemplate:  'Prognoza upału i brak opadów. Ryzyko stresu wodnego dla winorośli.',
    howToPL:         '1. Sprawdź wilgotność gleby na 15 cm. 2. Obserwuj turgor liści w południe — więdnięcie = stres. 3. Jeśli nawadniasz: podlewaj głęboko rzadziej, nie powierzchownie.',
    expectedOutcomePL: 'Umiarkowany stres wodny bez zatrzymania dojrzewania.',
    consequencesPL:    'Długi stres wodny spowalnia dojrzewanie i może zatrzymać nalewanie jagód.',
    sourceIds:         ['UCIPM_Grape', 'Agroscope_CH'],
  },
];
