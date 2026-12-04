/**
 * VINEO — Disease risk reason builders (A4)
 * Produces Polish reason strings for each risk contribution.
 */

export const RiskReasons = {
  highRH: (rh: number) => `Wysoka wilgotność powietrza (${rh}%) sprzyja infekcji`,
  rain:   (mm: number) => `Opady ${mm.toFixed(0)} mm w ostatnich 48h — warunki infekcyjne`,
  noRain: ()           => 'Brak opadów — warunki suche, ryzyko ograniczone',
  optimalTemp: (t: number) => `Temperatura ${t}°C w zakresie optymalnym dla choroby`,
  lowTemp: (t: number)     => `Temperatura ${t}°C poniżej progu infekcji`,
  bbchWindow: (bbch: number, from: number, to: number) =>
    `BBCH ${bbch} mieści się w oknie ryzyka (${from}–${to})`,
  outsideBBCH: (bbch: number) => `BBCH ${bbch} poza oknem ryzyka tej choroby`,
  susceptibleVariety: (name: string) => `Odmiana ${name} jest podatna`,
  resistantVariety:   (name: string) => `Odmiana ${name} ma zwiększoną odporność (PIWI)`,
  recentTreatment: (days: number, ingredient: string) =>
    `Ostatni zabieg ${ingredient} wykonano ${days} dni temu — ryzyko częściowo ograniczone`,
  seasonalHigh: () => `Typowo wysoka presja choroby w tym miesiącu w Polsce/CE`,
  leafWetness: (h: number) => `Szacowana wilgotność liści: ${h}h — sprzyja wtórnym infekcjom`,
  hotDry: () => 'Gorąco i sucho — warunki dla mączniaka właściwego',
};

export const RecommendedChecks = {
  leafUnderside: () =>
    'Sprawdź spód liści — szukaj białego nalotu sporulacji (mączniak rzekomy)',
  leafSurface: () =>
    'Sprawdź liście z góry — szukaj olejistych plam lub szarego nalotu (mączniaki)',
  clusters: () =>
    'Sprawdź grona — szukaj brązowienia, pleśni lub zwitych kwiatostanów',
  basalShoots: () =>
    'Sprawdź dolne pędy przy podstawie — szukaj nekroz i przebarwień (Phomopsis)',
  mummies: () =>
    'Sprawdź czy pod krzewami nie ma mumifikowanych jagód (czarna zgnilizna)',
  fruitZone: () =>
    'Sprawdź strefę owocowania — przepływ powietrza i wilgotność gronów (Botrytis)',
  soilMoisture: () =>
    'Sprawdź wilgotność gleby na 15 cm — sonda lub próba palcami',
  budTemperature: () =>
    'Sprawdź czy pąki/liście nie są uszkodzone mrozem — lekko brązowe tkanki',
};

export const DataLimitations = {
  noSensor: () =>
    'Wilgotność liści jest szacowana z pogody, nie mierzona czujnikiem.',
  noTreatmentDetail: () =>
    'Nie znamy pokrycia, dawki ani ewentualnego zmycia środka przez deszcz.',
  noCanopyData: () =>
    'Gęstość korony i stan sanitarny winnicy nie są znane — wpływają na ryzyko.',
  soilGrids: () =>
    'Dane gleby z SoilGrids 250 m — nie są pomiarem laboratoryjnym działki.',
  regionalCalendar: () =>
    'Sezonowość choroby pochodzi z regionalnych danych PL/CE, nie z pomiarów Twojej winnicy.',
};
