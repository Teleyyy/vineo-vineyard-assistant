import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { View, Text, StyleSheet } from 'react-native';
import { Colors } from '../../constants/colors';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useState, useCallback } from 'react';
import { useFocusEffect } from 'expo-router';

function ScanTabIcon({ focused }: { focused: boolean }) {
  return (
    <View style={[styles.scanIcon, focused && styles.scanIconActive]}>
      <Ionicons name="camera" size={20} color={focused ? Colors.textInverse : Colors.textSecondary} />
    </View>
  );
}

function AlertTabIcon({ color, size, focused }: { color: string; size: number; focused: boolean }) {
  const [hasAlerts, setHasAlerts] = useState(false);

  useFocusEffect(useCallback(() => {
    AsyncStorage.getItem('vineyard_profile').then(async (d) => {
      if (!d) return;
      const prof = JSON.parse(d);
      if (!prof.coords) return;
      const key = `weather_cache_${prof.coords.lat.toFixed(3)}_${prof.coords.lon.toFixed(3)}`;
      const cached = await AsyncStorage.getItem(key);
      if (cached) {
        const parsed = JSON.parse(cached);
        setHasAlerts((parsed.data?.alerts?.length ?? 0) > 0);
      }
    });
  }, []));

  return (
    <View>
      <Ionicons name="notifications-outline" size={size} color={color} />
      {hasAlerts && <View style={styles.alertBadge} />}
    </View>
  );
}

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: Colors.wine,
        tabBarInactiveTintColor: Colors.textTertiary,
        tabBarStyle: styles.tabBar,
        tabBarLabelStyle: styles.tabLabel,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Główna',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="home-outline" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="scan"
        options={{
          title: 'Skanuj',
          tabBarIcon: ({ focused }) => <ScanTabIcon focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="ask"
        options={{
          title: 'Zapytaj',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="chatbubble-ellipses-outline" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="alerts"
        options={{
          title: 'Alerty',
          tabBarIcon: ({ color, size, focused }) => (
            <AlertTabIcon color={color} size={size} focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="log"
        options={{
          title: 'Dziennik',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="document-text-outline" size={size} color={color} />
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    backgroundColor: Colors.surface,
    borderTopColor: Colors.border,
    borderTopWidth: StyleSheet.hairlineWidth,
    height: 84,
    paddingBottom: 28,
    paddingTop: 8,
    elevation: 0,
  },
  tabLabel: { fontSize: 10, fontWeight: '500', marginTop: 2 },
  scanIcon: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: Colors.border,
    alignItems: 'center', justifyContent: 'center',
    marginTop: -4,
  },
  scanIconActive: { backgroundColor: Colors.wine },
  alertBadge: {
    position: 'absolute', top: 0, right: -2,
    width: 8, height: 8, borderRadius: 4,
    backgroundColor: Colors.danger,
    borderWidth: 1.5, borderColor: Colors.surface,
  },
});
