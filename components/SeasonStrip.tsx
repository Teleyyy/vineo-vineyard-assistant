import { View, Text, ScrollView, StyleSheet, Pressable, Modal } from 'react-native';
import { useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../constants/colors';
import { BBCH_GRAPEVINE } from '../data/kb_v2';
import { estimateBBCH, currentBBCHLabel } from '../services/weeklyTasks';

const MONTHS = [
  { num: 3,  short: 'Mar', event: 'Pąki' },
  { num: 4,  short: 'Kwi', event: 'Pąkowanie' },
  { num: 5,  short: 'Maj', event: 'Pędy' },
  { num: 6,  short: 'Cze', event: 'Kwitnienie' },
  { num: 7,  short: 'Lip', event: 'Jagody' },
  { num: 8,  short: 'Sie', event: 'Veraison' },
  { num: 9,  short: 'Wrz', event: 'Zbiór' },
  { num: 10, short: 'Paź', event: 'Po zbiorach' },
];

const KEY_BBCH_STAGES = BBCH_GRAPEVINE.filter((s) =>
  [0, 9, 53, 57, 65, 71, 81, 89, 97].includes(s.bbch)
);

interface Props {
  bbchOverride?: number | null;
  onBBCHChange: (bbch: number) => void;
}

export function SeasonStrip({ bbchOverride, onBBCHChange }: Props) {
  const [pickerVisible, setPickerVisible] = useState(false);
  const now   = new Date();
  const month = now.getMonth() + 1;
  const auto  = estimateBBCH(month, now.getDate());
  const bbch  = bbchOverride ?? auto;
  const stage = BBCH_GRAPEVINE.reduce((b, s) =>
    Math.abs(s.bbch - bbch) < Math.abs(b.bbch - bbch) ? s : b
  );

  return (
    <>
      {/* Strip */}
      <View style={styles.container}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.strip}>
          {MONTHS.map((m) => {
            const isActive = m.num === month;
            return (
              <View key={m.num} style={[styles.monthCol, isActive && styles.monthColActive]}>
                <Text style={[styles.monthShort, isActive && styles.monthShortActive]}>
                  {m.short}
                </Text>
                <Text style={[styles.monthEvent, isActive && styles.monthEventActive]}>
                  {m.event}
                </Text>
                {isActive && <View style={styles.monthDot} />}
              </View>
            );
          })}
        </ScrollView>

        {/* BBCH badge — tappable */}
        <Pressable style={styles.bbchBadge} onPress={() => setPickerVisible(true)}>
          <Text style={styles.bbchText}>BBCH {bbch}</Text>
          {bbchOverride != null && (
            <View style={styles.overrideDot} />
          )}
          <Ionicons name="chevron-down" size={11} color={Colors.wine} />
        </Pressable>
      </View>

      {/* BBCH picker modal */}
      <Modal visible={pickerVisible} animationType="slide" presentationStyle="pageSheet"
        onRequestClose={() => setPickerVisible(false)}>
        <View style={styles.pickerContainer}>
          <View style={styles.pickerHeader}>
            <Text style={styles.pickerTitle}>Faza wzrostu (BBCH)</Text>
            <Pressable onPress={() => {
              onBBCHChange(auto);
              setPickerVisible(false);
            }}>
              <Text style={styles.pickerReset}>Auto ({auto})</Text>
            </Pressable>
            <Pressable onPress={() => setPickerVisible(false)}>
              <Ionicons name="close" size={22} color={Colors.textPrimary} />
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={styles.pickerList}>
            {KEY_BBCH_STAGES.map((s) => (
              <Pressable
                key={s.bbch}
                style={[styles.pickerRow, s.bbch === bbch && styles.pickerRowActive]}
                onPress={() => { onBBCHChange(s.bbch); setPickerVisible(false); }}
              >
                <View style={styles.pickerLeft}>
                  <Text style={[styles.pickerBBCH, s.bbch === bbch && styles.pickerBBCHActive]}>
                    {s.bbch}
                  </Text>
                  <View>
                    <Text style={[styles.pickerStagePL, s.bbch === bbch && { color: Colors.wine }]}>
                      {s.stagePL}
                    </Text>
                    <Text style={styles.pickerDesc} numberOfLines={1}>{s.description}</Text>
                  </View>
                </View>
                {s.bbch === bbch && (
                  <Ionicons name="checkmark" size={16} color={Colors.wine} />
                )}
              </Pressable>
            ))}
          </ScrollView>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row', alignItems: 'center',
    marginBottom: 16, gap: 8,
  },
  strip: { gap: 4, paddingRight: 8 },
  monthCol: {
    alignItems: 'center', paddingHorizontal: 10, paddingVertical: 6,
    borderRadius: 8, minWidth: 52, position: 'relative',
  },
  monthColActive: { backgroundColor: Colors.wineFaded },
  monthShort:      { fontSize: 11, fontWeight: '600', color: Colors.textTertiary },
  monthShortActive:{ color: Colors.wine },
  monthEvent:      { fontSize: 9, color: Colors.textTertiary, marginTop: 1 },
  monthEventActive:{ color: Colors.wine },
  monthDot: {
    position: 'absolute', bottom: 3,
    width: 4, height: 4, borderRadius: 2, backgroundColor: Colors.wine,
  },

  bbchBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 3,
    backgroundColor: Colors.wineFaded, borderRadius: 10,
    paddingHorizontal: 9, paddingVertical: 6,
    borderWidth: 1, borderColor: Colors.wineBorder,
    flexShrink: 0,
  },
  bbchText:    { fontSize: 11, fontWeight: '700', color: Colors.wine },
  overrideDot: { width: 5, height: 5, borderRadius: 2.5, backgroundColor: Colors.amber },

  pickerContainer: { flex: 1, backgroundColor: Colors.background },
  pickerHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingVertical: 16,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  pickerTitle:  { fontSize: 16, fontWeight: '700', color: Colors.textPrimary, flex: 1 },
  pickerReset:  { fontSize: 13, color: Colors.amber, marginRight: 16 },
  pickerList:   { paddingHorizontal: 20, paddingVertical: 8 },
  pickerRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.borderLight,
  },
  pickerRowActive: { },
  pickerLeft:  { flexDirection: 'row', alignItems: 'center', gap: 14, flex: 1 },
  pickerBBCH: {
    fontSize: 15, fontWeight: '700', color: Colors.textTertiary,
    width: 36, textAlign: 'center',
  },
  pickerBBCHActive: { color: Colors.wine },
  pickerStagePL:    { fontSize: 14, fontWeight: '600', color: Colors.textPrimary },
  pickerDesc:       { fontSize: 12, color: Colors.textSecondary, marginTop: 1 },
});
