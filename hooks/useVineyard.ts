import { useState, useEffect, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { VineyardProfile } from '../types';

const STORAGE_KEY = 'vineyard_profile';

export function useVineyard() {
  const [vineyard, setVineyard] = useState<VineyardProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then(data => {
        if (data) setVineyard(JSON.parse(data));
      })
      .finally(() => setLoading(false));
  }, []);

  const saveVineyard = useCallback(async (profile: VineyardProfile) => {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
    setVineyard(profile);
  }, []);

  const clearVineyard = useCallback(async () => {
    await AsyncStorage.removeItem(STORAGE_KEY);
    setVineyard(null);
  }, []);

  return { vineyard, loading, saveVineyard, clearVineyard };
}
