import { useState, useEffect, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  fetchCurrentWeather,
  fetchForecast,
  groupForecastByDay,
  calculateDiseaseRisk,
  overallRiskLevel,
  buildWeatherAlerts,
} from '../services/weather';
import { fetchSoilData, fetchElevation } from '../services/soildata';
import { LiveWeather, LiveForecastItem, DiseaseRisk, SoilData, Coords } from '../types';
import { getRealLogEntries } from './useLog';

const CACHE_TTL = 30 * 60 * 1000; // 30 minutes

function cacheKey(lat: number, lon: number) {
  return `weather_cache_${lat.toFixed(3)}_${lon.toFixed(3)}`;
}

interface WeatherState {
  current: LiveWeather | null;
  forecast: LiveForecastItem[];
  forecastDays: ReturnType<typeof groupForecastByDay>;
  diseases: DiseaseRisk[];
  riskLevel: 'low' | 'medium' | 'high';
  alerts: string[];
  loading: boolean;
  error: string | null;
  lastUpdated: number | null;
}

interface SoilState extends SoilData {}

export function useWeather(coords: Coords | null, varieties: string[] = []) {
  const [weather, setWeather] = useState<WeatherState>({
    current: null,
    forecast: [],
    forecastDays: [],
    diseases: [],
    riskLevel: 'low',
    alerts: [],
    loading: false,
    error: null,
    lastUpdated: null,
  });

  const load = useCallback(
    async (forceRefresh = false) => {
      if (!coords) return;

      // Try cache first
      if (!forceRefresh) {
        try {
          const cached = await AsyncStorage.getItem(cacheKey(coords.lat, coords.lon));
          if (cached) {
            const parsed = JSON.parse(cached);
            if (Date.now() - parsed.ts < CACHE_TTL) {
              setWeather({ ...parsed.data, loading: false, error: null });
              return;
            }
          }
        } catch {}
      }

      setWeather((prev) => ({ ...prev, loading: true, error: null }));
      try {
        const [current, forecastRaw] = await Promise.all([
          fetchCurrentWeather(coords.lat, coords.lon),
          fetchForecast(coords.lat, coords.lon),
        ]);
        const forecastDays = groupForecastByDay(forecastRaw);
        // Load recent treatments from log for feedback loop
        const logEntries = await getRealLogEntries();
        const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
        const recentTreatments = logEntries
          .filter((e) => e.type === 'treatment' && new Date(e.date).getTime() > sevenDaysAgo)
          .map((e) => e.title);
        const diseases = calculateDiseaseRisk(current, forecastRaw, varieties, recentTreatments);
        const riskLevel = overallRiskLevel(diseases);
        const alerts = buildWeatherAlerts(current, forecastRaw);

        const data: Omit<WeatherState, 'loading' | 'error'> = {
          current,
          forecast: forecastRaw,
          forecastDays,
          diseases,
          riskLevel,
          alerts,
          lastUpdated: Date.now(),
        };

        await AsyncStorage.setItem(cacheKey(coords.lat, coords.lon), JSON.stringify({ ts: Date.now(), data }));
        setWeather({ ...data, loading: false, error: null });
      } catch (e: any) {
        setWeather((prev) => ({
          ...prev,
          loading: false,
          error: e?.message ?? 'Failed to load weather data',
        }));
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [coords?.lat, coords?.lon, varieties.join(',')]
  );

  useEffect(() => {
    load();
  }, [load]);

  return { ...weather, refresh: () => load(true) };
}

const SOIL_CACHE_TTL = 30 * 24 * 60 * 60 * 1000; // 30 days — soil doesn't change

export function useSoilData(coords: Coords | null) {
  const [soil, setSoil] = useState<SoilData>({
    ph: null, clay: null, sand: null, silt: null,
    organicCarbon: null, elevationM: null, loading: false, error: null,
  });

  useEffect(() => {
    if (!coords) return;
    const key = `soil_cache_${coords.lat.toFixed(3)}_${coords.lon.toFixed(3)}`;

    // Try 30-day cache first
    AsyncStorage.getItem(key).then(async (cached) => {
      if (cached) {
        const { ts, data } = JSON.parse(cached);
        if (Date.now() - ts < SOIL_CACHE_TTL) {
          setSoil({ ...data, loading: false, error: null });
          return;
        }
      }
      setSoil((prev) => ({ ...prev, loading: true, error: null }));
      try {
        // Fetch soil and elevation in parallel
        const [soilResult, elevation] = await Promise.all([
          fetchSoilData(coords.lat, coords.lon),
          fetchElevation(coords.lat, coords.lon),
        ]);
        const data: Omit<SoilData, 'loading' | 'error'> = {
          ph: soilResult.ph ?? null,
          clay: soilResult.clay ?? null,
          sand: soilResult.sand ?? null,
          silt: soilResult.silt ?? null,
          organicCarbon: soilResult.organicCarbon ?? null,
          elevationM: elevation,
        };
        await AsyncStorage.setItem(key, JSON.stringify({ ts: Date.now(), data }));
        setSoil({ ...data, loading: false, error: null });
      } catch (e: any) {
        setSoil((prev) => ({ ...prev, loading: false, error: e?.message ?? 'Dane gleby niedostępne' }));
      }
    });
  }, [coords?.lat, coords?.lon]);

  return soil;
}
