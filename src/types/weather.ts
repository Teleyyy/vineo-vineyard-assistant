/**
 * VINEO — Weather types (A3)
 */

export type WeatherSource = "openmeteo" | "openweather" | "imgw" | "ipma" | "mock";

export interface HourlyWeather {
  time:                 string;   // ISO datetime
  tempC:                number;
  relativeHumidityPct?: number;
  dewPointC?:           number;
  precipitationMm?:     number;
  rainMm?:              number;
  windSpeedKmh?:        number;
  windGustKmh?:         number;
  cloudCoverPct?:       number;
}

export interface RiskAssessment {
  level:      "low" | "medium" | "high";
  reasons:    string[];
  confidence: "low" | "medium" | "high";
}

export interface SprayWindowAssessment {
  status:                  "good" | "caution" | "bad";
  reasons:                 string[];
  nextBetterWindowHint?:   string;
  productLabelReminderPL:  string;
}

export interface VirtualWeatherStation {
  lat:          number;
  lon:          number;
  elevationM?:  number;
  source:       WeatherSource;
  sourceLabel:  string;
  fetchedAt:    string;
  current:      HourlyWeather;
  hourlyForecast: HourlyWeather[];
  dailySummary?: {
    date:         string;
    tempMinC?:    number;
    tempMaxC?:    number;
    rainTotalMm?: number;
    windMaxKmh?:  number;
  }[];
  derived: {
    estimatedLeafWetnessHours: number;
    rainRisk24h:               "low" | "medium" | "high";
    sprayWindow:               SprayWindowAssessment;
    frostRisk:                 RiskAssessment;
    heatRisk:                  RiskAssessment;
    diseaseWeatherFlags:       string[];
  };
  disclaimerPL: string;
}

export const VIRTUAL_STATION_DISCLAIMER_PL =
  "Wirtualna stacja VINEO korzysta z modelowanej prognozy dla lokalizacji winnicy. " +
  "To nie jest pomiar z fizycznej stacji w rzędzie winorośli. " +
  "Jeśli masz własny deszczomierz lub termometr, lokalny pomiar może być dokładniejszy.";
