import { useState, useEffect } from 'react';
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import MapView, { Marker, Region } from 'react-native-maps';
import * as Location from 'expo-location';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Colors } from '../constants/colors';
import { Coords, VineyardProfile } from '../types';

const DEFAULT_REGION: Region = {
  latitude: 52.0,
  longitude: 19.0,
  latitudeDelta: 8,
  longitudeDelta: 8,
};

export default function PickLocationScreen() {
  const { returnTo } = useLocalSearchParams<{ returnTo?: string }>();

  const [coords, setCoords] = useState<Coords | null>(null);
  const [region, setRegion] = useState<Region>(DEFAULT_REGION);
  const [locating, setLocating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [address, setAddress] = useState<string | null>(null);

  useEffect(() => {
    // Try to load existing vineyard coords
    AsyncStorage.getItem('vineyard_profile').then((data) => {
      if (data) {
        const profile: VineyardProfile = JSON.parse(data);
        if (profile.coords) {
          const { lat, lon } = profile.coords;
          setCoords({ lat, lon });
          setRegion({ latitude: lat, longitude: lon, latitudeDelta: 0.02, longitudeDelta: 0.02 });
        }
      }
    });
  }, []);

  const reverseGeocode = async (lat: number, lon: number) => {
    try {
      const results = await Location.reverseGeocodeAsync({ latitude: lat, longitude: lon });
      if (results[0]) {
        const r = results[0];
        const parts = [r.street, r.city, r.region].filter(Boolean);
        setAddress(parts.join(', '));
      }
    } catch {
      setAddress(null);
    }
  };

  const handleMapPress = (e: any) => {
    const { latitude, longitude } = e.nativeEvent.coordinate;
    setCoords({ lat: latitude, lon: longitude });
    reverseGeocode(latitude, longitude);
  };

  const handleDragEnd = (e: any) => {
    const { latitude, longitude } = e.nativeEvent.coordinate;
    setCoords({ lat: latitude, lon: longitude });
    reverseGeocode(latitude, longitude);
  };

  const handleUseMyLocation = async () => {
    setLocating(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Brak dostępu', 'Dostęp do lokalizacji jest wymagany do wykrycia pozycji winnicy.');
        return;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const { latitude, longitude } = pos.coords;
      setCoords({ lat: latitude, lon: longitude });
      setRegion({ latitude, longitude, latitudeDelta: 0.02, longitudeDelta: 0.02 });
      reverseGeocode(latitude, longitude);
    } catch {
      Alert.alert('Błąd', 'Nie można wykryć lokalizacji. Ustaw pinezkę ręcznie.');
    } finally {
      setLocating(false);
    }
  };

  const handleConfirm = async () => {
    if (!coords) {
      Alert.alert('Brak lokalizacji', 'Kliknij na mapie lub użyj swojej lokalizacji.');
      return;
    }
    setSaving(true);
    try {
      if (returnTo === 'onboarding') {
        // Save to temp key — onboarding picks it up on focus
        await AsyncStorage.setItem(
          'vineo_temp_coords',
          JSON.stringify({ coords, address: address ?? '' })
        );
      } else {
        // Update existing vineyard profile directly
        const stored = await AsyncStorage.getItem('vineyard_profile');
        if (stored) {
          const profile: VineyardProfile = JSON.parse(stored);
          const updated: VineyardProfile = {
            ...profile,
            coords,
            location: address ?? profile.location,
          };
          await AsyncStorage.setItem('vineyard_profile', JSON.stringify(updated));
        }
      }
      router.back();
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={20} color={Colors.textPrimary} />
        </Pressable>
        <Text style={styles.title}>Ustaw lokalizację winnicy</Text>
        <View style={{ width: 36 }} />
      </View>

      {/* Map */}
      <MapView
        style={styles.map}
        region={region}
        onRegionChangeComplete={setRegion}
        onPress={handleMapPress}
        showsUserLocation
        showsMyLocationButton={false}
      >
        {coords && (
          <Marker
            coordinate={{ latitude: coords.lat, longitude: coords.lon }}
            draggable
            onDragEnd={handleDragEnd}
            pinColor={Colors.wine}
          />
        )}
      </MapView>

      {/* Bottom panel */}
      <View style={styles.panel}>
        {/* GPS button */}
        <Pressable style={styles.gpsButton} onPress={handleUseMyLocation} disabled={locating}>
          {locating ? (
            <ActivityIndicator size="small" color={Colors.wine} />
          ) : (
            <Ionicons name="locate" size={18} color={Colors.wine} />
          )}
          <Text style={styles.gpsButtonText}>
            {locating ? 'Wykrywam lokalizację…' : 'Użyj mojej aktualnej lokalizacji'}
          </Text>
        </Pressable>

        {/* Hint */}
        <Text style={styles.hint}>
          {coords
            ? `📍 ${coords.lat.toFixed(5)}, ${coords.lon.toFixed(5)}`
            : 'Kliknij na mapie lub przesuń pinezkę, aby ustawić lokalizację winnicy'}
        </Text>
        {address ? <Text style={styles.addressText}>{address}</Text> : null}

        {/* Confirm */}
        <Pressable
          style={[styles.confirmButton, !coords && styles.confirmButtonDisabled]}
          onPress={handleConfirm}
          disabled={!coords || saving}
        >
          {saving ? (
            <ActivityIndicator color={Colors.textInverse} />
          ) : (
            <>
              <Ionicons name="checkmark" size={18} color={Colors.textInverse} />
              <Text style={styles.confirmButtonText}>Potwierdź lokalizację</Text>
            </>
          )}
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: Colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  backBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 16, fontWeight: '600', color: Colors.textPrimary },

  map: { flex: 1 },

  panel: {
    backgroundColor: Colors.surface,
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 32,
    gap: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
  },

  gpsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.wineFaded,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: Colors.wineBorder,
  },
  gpsButtonText: { fontSize: 14, fontWeight: '600', color: Colors.wine },

  hint: { fontSize: 13, color: Colors.textTertiary, textAlign: 'center' },
  addressText: { fontSize: 13, color: Colors.textSecondary, textAlign: 'center', marginTop: -4 },

  confirmButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: Colors.wine,
    borderRadius: 14,
    paddingVertical: 16,
    shadowColor: Colors.wine,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 4,
  },
  confirmButtonDisabled: { backgroundColor: Colors.textTertiary, shadowOpacity: 0 },
  confirmButtonText: { fontSize: 15, fontWeight: '600', color: Colors.textInverse },
});
