import { useState, useEffect } from 'react';
import {
  View, Text, TextInput, Pressable, StyleSheet, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Colors } from '../constants/colors';
import { Coords, VineyardProfile } from '../types';

export default function PickLocationWeb() {
  const { returnTo } = { returnTo: undefined } as { returnTo?: string };

  const [lat, setLat] = useState('');
  const [lon, setLon] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    AsyncStorage.getItem('vineyard_profile').then((data) => {
      if (data) {
        const profile: VineyardProfile = JSON.parse(data);
        if (profile.coords) {
          setLat(profile.coords.lat.toString());
          setLon(profile.coords.lon.toString());
        }
      }
    });
  }, []);

  const handleConfirm = async () => {
    const latNum = parseFloat(lat);
    const lonNum = parseFloat(lon);
    if (isNaN(latNum) || isNaN(lonNum) || latNum < -90 || latNum > 90 || lonNum < -180 || lonNum > 180) {
      setError('Enter valid coordinates. Latitude: –90 to 90, Longitude: –180 to 180.');
      return;
    }
    const coords: Coords = { lat: latNum, lon: lonNum };
    setSaving(true);
    try {
      const stored = await AsyncStorage.getItem('vineyard_profile');
      if (stored) {
        const profile: VineyardProfile = JSON.parse(stored);
        await AsyncStorage.setItem('vineyard_profile', JSON.stringify({ ...profile, coords }));
      } else {
        await AsyncStorage.setItem('vineo_temp_coords', JSON.stringify({ coords, address: '' }));
      }
      router.back();
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Pressable style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={20} color={Colors.textPrimary} />
        </Pressable>
        <Text style={styles.title}>Set Vineyard Location</Text>
        <View style={{ width: 36 }} />
      </View>

      <View style={styles.content}>
        <View style={styles.infoBox}>
          <Ionicons name="information-circle-outline" size={18} color={Colors.wine} />
          <Text style={styles.infoText}>
            Map view is only available in the mobile app. Enter coordinates manually or find them on Google Maps (right-click → copy coordinates).
          </Text>
        </View>

        <Text style={styles.label}>Latitude</Text>
        <TextInput
          style={styles.input}
          value={lat}
          onChangeText={(v) => { setLat(v); setError(''); }}
          placeholder="e.g. 51.9356"
          placeholderTextColor={Colors.textTertiary}
          keyboardType="decimal-pad"
        />

        <Text style={styles.label}>Longitude</Text>
        <TextInput
          style={styles.input}
          value={lon}
          onChangeText={(v) => { setLon(v); setError(''); }}
          placeholder="e.g. 15.5062"
          placeholderTextColor={Colors.textTertiary}
          keyboardType="decimal-pad"
        />

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Text style={styles.hint}>
          Tip: open Google Maps, right-click your vineyard location, and copy the coordinates shown.
        </Text>

        <Pressable
          style={[styles.confirmButton, (!lat || !lon) && styles.confirmButtonDisabled]}
          onPress={handleConfirm}
          disabled={!lat || !lon || saving}
        >
          {saving ? (
            <ActivityIndicator color={Colors.textInverse} />
          ) : (
            <>
              <Ionicons name="checkmark" size={18} color={Colors.textInverse} />
              <Text style={styles.confirmButtonText}>Confirm Location</Text>
            </>
          )}
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container:  { flex: 1, backgroundColor: Colors.background },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 12,
    backgroundColor: Colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: Colors.border,
  },
  backBtn:    { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  title:      { fontSize: 16, fontWeight: '600', color: Colors.textPrimary },

  content: { padding: 24, maxWidth: 480, width: '100%', alignSelf: 'center' },

  infoBox: {
    flexDirection: 'row', gap: 10, alignItems: 'flex-start',
    backgroundColor: Colors.wineFaded, borderRadius: 12, padding: 14,
    borderWidth: 1, borderColor: Colors.wineBorder, marginBottom: 28,
  },
  infoText: { flex: 1, fontSize: 14, color: Colors.wine, lineHeight: 20 },

  label: {
    fontSize: 12, fontWeight: '600', color: Colors.textTertiary,
    letterSpacing: 0.6, textTransform: 'uppercase', marginBottom: 8,
  },
  input: {
    backgroundColor: Colors.surface, borderRadius: 12,
    borderWidth: 1, borderColor: Colors.border,
    paddingHorizontal: 14, paddingVertical: 13,
    fontSize: 16, color: Colors.textPrimary, marginBottom: 16,
  },
  error: { fontSize: 13, color: Colors.danger, marginBottom: 12 },
  hint:  { fontSize: 13, color: Colors.textTertiary, lineHeight: 19, marginBottom: 28 },

  confirmButton: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: Colors.wine, borderRadius: 14, paddingVertical: 16,
  },
  confirmButtonDisabled: { backgroundColor: Colors.textTertiary },
  confirmButtonText: { fontSize: 15, fontWeight: '600', color: Colors.textInverse },
});
