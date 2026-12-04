/**
 * VINEO — Virtual Weather Station assembler (A3)
 * Fetches weather data and derives viticulture-specific indicators.
 * This is a MODELLED station, not a physical one.
 */

import {
  VirtualWeatherStation,
  HourlyWeather,
  VIRTUAL_STATION_DISCLAIMER_PL,
} from '../../types/weather';
import {
  calculateLeafWetnessHours,
  calculateRainRisk24h,
  calculateSprayWindow,
  calculateFrostRisk,
  calculateHeatRisk,
  buildDiseaseWeatherFlags,
} from '../../domain/weatherIndicators/deriveWeatherIndicators';

const OWM_KEY = (typeof process !== 'undefined' && process.env?.EXPO_PUBLIC_OWM_KEY) ?? '';
const BASE     = 'https://api.openweathermap.org/data/2.5';

interface OWMCurrent { main: { temp: number; feels_like: number; humidity: number; pressure: number }; wind: { speed: number }; weather: { description: string; icon: string }[]; rain?: { '1h': number }; dt: number; name: string }
interface OWMForecastItem { dt: number; dt_txt: string; main: { temp: number; humidity: number; feels_like: number }; weather: { description: string; icon: string }[]; wind: { speed: number }; rain?: { '3h': number }; pop: number }

function owmToHourly(item: OWMForecastItem): HourlyWeather {
  return {
    time:                 item.dt_txt,
    tempC:                Math.round(item.main.temp),
    relativeHumidityPct:  item.main.humidity,
    precipitationMm:      item.rain?.['3h'] ?? 0,
    rainMm:               item.rain?.['3h'] ?? 0,
    windSpeedKmh:         Math.round((item.wind.speed ?? 0) * 3.6),
  };
}

export async function buildVirtualStation(
  lat:       number,
  lon:       number,
  elevationM?: number,
  bbch?:     number
): Promise<VirtualWeatherStation> {
  if (!OWM_KEY) throw new Error('EXPO_PUBLIC_OWM_KEY not set');

  const [currentResp, forecastResp] = await Promise.all([
    fetch(`${BASE}/weather?lat=${lat}&lon=${lon}&appid=${OWM_KEY}&units=metric&lang=pl`),
    fetch(`${BASE}/forecast?lat=${lat}&lon=${lon}&appid=${OWM_KEY}&units=metric&lang=pl`),
  ]);

  if (!currentResp.ok)  throw new Error(`OWM current: ${currentResp.status}`);
  if (!forecastResp.ok) throw new Error(`OWM forecast: ${forecastResp.status}`);

  const cData: OWMCurrent = await currentResp.json();
  const fData: { list: OWMForecastItem[] } = await forecastResp.json();

  const current: HourlyWeather = {
    time:                new Date(cData.dt * 1000).toISOString(),
    tempC:               Math.round(cData.main.temp),
    relativeHumidityPct: cData.main.humidity,
    windSpeedKmh:        Math.round((cData.wind.speed ?? 0) * 3.6),
    rainMm:              cData.rain?.['1h'] ?? 0,
    precipitationMm:     cData.rain?.['1h'] ?? 0,
  };

  const hourlyForecast = fData.list.map(owmToHourly);
  const next6h         = hourlyForecast.slice(0, 2);

  // Derived indicators
  const leafWetness = calculateLeafWetnessHours(hourlyForecast);
  const rainRisk24h = calculateRainRisk24h(hourlyForecast);
  const sprayWindow = calculateSprayWindow(current, next6h);
  const frostRisk   = calculateFrostRisk(hourlyForecast, bbch ?? 50);
  const heatRisk    = calculateHeatRisk(hourlyForecast);
  const diseaseWeatherFlags = buildDiseaseWeatherFlags(current, leafWetness, rainRisk24h);

  return {
    lat, lon, elevationM,
    source:      'openweather',
    sourceLabel: 'OpenWeatherMap (modelowana prognoza)',
    fetchedAt:   new Date().toISOString(),
    current,
    hourlyForecast,
    derived: {
      estimatedLeafWetnessHours: leafWetness,
      rainRisk24h,
      sprayWindow,
      frostRisk,
      heatRisk,
      diseaseWeatherFlags,
    },
    disclaimerPL: VIRTUAL_STATION_DISCLAIMER_PL,
  };
}
