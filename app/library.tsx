import { useState } from 'react';
import {
  View, Text, ScrollView, Pressable, StyleSheet, TextInput, Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../constants/colors';
import { DISEASE_PROFILES, NUTRIENT_DEFICIENCIES_V1 } from '../data/kb_v2';

type Tab = 'diseases' | 'nutrients';

function DiseaseCard({ profile, onPress }: { profile: any; onPress: () => void }) {
  const isFungal = ['oomycete', 'fungus', 'fungal-complex'].includes((profile as any).pathogenType ?? '');
  return (
    <Pressable style={styles.listCard} onPress={onPress}>
      <View style={styles.listCardLeft}>
        <View style={[styles.pathogenBadge,
          { backgroundColor: isFungal ? Colors.amberLight : Colors.sageLight }]}>
          <Text style={[styles.pathogenText,
            { color: isFungal ? Colors.amber : Colors.sage }]}>
            {(profile as any).pathogenType === 'oomycete' ? 'Lęgniowce'
              : (profile as any).pathogenType === 'virus' ? 'Wirus'
              : (profile as any).pathogenType === 'phytoplasma' ? 'Fitoplazma'
              : 'Grzyb'}
          </Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.listCardName}>{profile.namePL ?? profile.name}</Text>
          <Text style={styles.listCardPathogen}>{profile.pathogen}</Text>
        </View>
      </View>
      <Ionicons name="chevron-forward" size={16} color={Colors.textTertiary} />
    </Pressable>
  );
}

function NutrientCard({ def, onPress }: { def: any; onPress: () => void }) {
  return (
    <Pressable style={styles.listCard} onPress={onPress}>
      <View style={styles.listCardLeft}>
        <View style={styles.symbolBadge}>
          <Text style={styles.symbolText}>{def.symbol}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.listCardName}>{def.nutrient}</Text>
          <Text style={styles.listCardPathogen} numberOfLines={1}>{def.leafSymptoms[0]}</Text>
        </View>
      </View>
      <Ionicons name="chevron-forward" size={16} color={Colors.textTertiary} />
    </Pressable>
  );
}

function DiseaseDetail({ profile, onClose }: { profile: any; onClose: () => void }) {
  return (
    <SafeAreaView style={styles.detailContainer}>
      <View style={styles.detailHeader}>
        <Pressable onPress={onClose} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={20} color={Colors.textPrimary} />
        </Pressable>
        <Text style={styles.detailTitle} numberOfLines={1}>{profile.namePL ?? profile.name}</Text>
        <View style={{ width: 36 }} />
      </View>
      <ScrollView contentContainerStyle={styles.detailContent}>
        <Text style={styles.detailPathogen}>{profile.pathogen}</Text>

        <Text style={styles.detailSection}>Objawy</Text>
        {profile.symptoms?.map((s: string, i: number) => (
          <View key={i} style={styles.bulletRow}>
            <Text style={styles.bullet}>·</Text>
            <Text style={styles.bulletText}>{s}</Text>
          </View>
        ))}

        <Text style={styles.detailSection}>Warunki sprzyjające</Text>
        <Text style={styles.detailBody}>{profile.favorableConditions?.notes}</Text>
        {profile.favorableConditions?.tempOptimalC && (
          <Text style={styles.detailMeta}>
            Temp. optymalna: {profile.favorableConditions.tempOptimalC}°C ·
            Min: {profile.favorableConditions.tempMinC}°C ·
            Wilg. min: {profile.favorableConditions.humidityMinPct}%
          </Text>
        )}

        {profile.confusionWith?.length > 0 && (
          <>
            <Text style={styles.detailSection}>Z czym można pomylić</Text>
            <Text style={styles.detailBody}>{profile.confusionWith.join(', ')}</Text>
          </>
        )}

        <Text style={styles.detailSection}>Zapobieganie</Text>
        {profile.prevention?.map((p: string, i: number) => (
          <View key={i} style={styles.bulletRow}>
            <Text style={[styles.bullet, { color: Colors.sage }]}>✓</Text>
            <Text style={styles.bulletText}>{p}</Text>
          </View>
        ))}

        <Text style={styles.detailSection}>Ochrona ekologiczna</Text>
        {profile.treatment?.organic?.slice(0, 4).map((o: string, i: number) => (
          <View key={i} style={styles.bulletRow}>
            <Text style={styles.bullet}>·</Text>
            <Text style={styles.bulletText}>{o}</Text>
          </View>
        ))}

        <Text style={styles.detailSection}>Ochrona konwencjonalna</Text>
        {profile.treatment?.conventional?.slice(0, 4).map((c: string, i: number) => (
          <View key={i} style={styles.bulletRow}>
            <Text style={styles.bullet}>·</Text>
            <Text style={styles.bulletText}>{c}</Text>
          </View>
        ))}
        {profile.treatment?.fracCodes?.length > 0 && (
          <Text style={styles.detailMeta}>FRAC: {profile.treatment.fracCodes.join(', ')}</Text>
        )}

        <View style={styles.cautionBox}>
          <Ionicons name="camera-outline" size={14} color={Colors.amber} />
          <Text style={styles.cautionText}>{profile.imageDiagnosisCaution}</Text>
        </View>
        <View style={{ height: 32 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

function NutrientDetail({ def, onClose }: { def: any; onClose: () => void }) {
  return (
    <SafeAreaView style={styles.detailContainer}>
      <View style={styles.detailHeader}>
        <Pressable onPress={onClose} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={20} color={Colors.textPrimary} />
        </Pressable>
        <Text style={styles.detailTitle}>{def.nutrient} ({def.symbol})</Text>
        <View style={{ width: 36 }} />
      </View>
      <ScrollView contentContainerStyle={styles.detailContent}>
        <Text style={styles.detailSection}>Objawy na liściu</Text>
        <Text style={styles.detailMeta}>Strefa: {def.affectedLeafZone} · {def.colorPattern}</Text>
        {def.leafSymptoms?.map((s: string, i: number) => (
          <View key={i} style={styles.bulletRow}>
            <Text style={styles.bullet}>·</Text>
            <Text style={styles.bulletText}>{s}</Text>
          </View>
        ))}

        <Text style={styles.detailSection}>Z czym można pomylić</Text>
        <Text style={styles.detailBody}>{def.confusionWith?.join(', ')}</Text>

        <Text style={styles.detailSection}>Odmiany szczególnie wrażliwe</Text>
        <Text style={styles.detailBody}>{def.varietiesMostAffected?.join(', ') || '—'}</Text>

        <Text style={styles.detailSection}>Kiedy pojawia się</Text>
        <Text style={styles.detailBody}>{def.seasonPeak}</Text>

        <Text style={styles.detailSection}>Predyspozycje glebowe</Text>
        <Text style={styles.detailBody}>{def.soilPredisposition}</Text>

        <Text style={styles.detailSection}>Korekta</Text>
        <Text style={styles.detailBody}>{def.correctionApproach}</Text>
        <View style={{ height: 32 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

export default function LibraryScreen() {
  const [tab, setTab]         = useState<Tab>('diseases');
  const [search, setSearch]   = useState('');
  const [selected, setSelected] = useState<any>(null);
  const [selType, setSelType]   = useState<Tab>('diseases');

  const diseases  = DISEASE_PROFILES
    .filter((d) => (d as any).pathogenType !== 'abiotic-or-generic')
    .filter((d) => !search || d.name.toLowerCase().includes(search.toLowerCase())
                            || (d.namePL ?? '').toLowerCase().includes(search.toLowerCase()));

  const nutrients = NUTRIENT_DEFICIENCIES_V1
    .filter((d: any) => !search || d.nutrient.toLowerCase().includes(search.toLowerCase())
                                 || d.symbol.toLowerCase().includes(search.toLowerCase()));

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={20} color={Colors.textPrimary} />
        </Pressable>
        <Text style={styles.screenTitle}>Biblioteka</Text>
        <View style={{ width: 36 }} />
      </View>

      {/* Search */}
      <View style={styles.searchBar}>
        <Ionicons name="search-outline" size={16} color={Colors.textTertiary} />
        <TextInput
          style={styles.searchInput}
          value={search}
          onChangeText={setSearch}
          placeholder="Szukaj chorób, niedoborów…"
          placeholderTextColor={Colors.textTertiary}
        />
        {search.length > 0 && (
          <Pressable onPress={() => setSearch('')}>
            <Ionicons name="close-circle" size={16} color={Colors.textTertiary} />
          </Pressable>
        )}
      </View>

      {/* Tabs */}
      <View style={styles.tabBar}>
        <Pressable
          style={[styles.tabBtn, tab === 'diseases' && styles.tabBtnActive]}
          onPress={() => setTab('diseases')}
        >
          <Text style={[styles.tabText, tab === 'diseases' && styles.tabTextActive]}>
            Choroby ({diseases.length})
          </Text>
        </Pressable>
        <Pressable
          style={[styles.tabBtn, tab === 'nutrients' && styles.tabBtnActive]}
          onPress={() => setTab('nutrients')}
        >
          <Text style={[styles.tabText, tab === 'nutrients' && styles.tabTextActive]}>
            Niedobory ({(nutrients as any[]).length})
          </Text>
        </Pressable>
      </View>

      {/* List */}
      <ScrollView contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}>
        {tab === 'diseases' && diseases.map((d: any) => (
          <DiseaseCard key={d.id} profile={d}
            onPress={() => { setSelected(d); setSelType('diseases'); }} />
        ))}
        {tab === 'nutrients' && (nutrients as any[]).map((d) => (
          <NutrientCard key={d.symbol} def={d}
            onPress={() => { setSelected(d); setSelType('nutrients'); }} />
        ))}
      </ScrollView>

      {/* Detail modal */}
      <Modal visible={!!selected} animationType="slide" onRequestClose={() => setSelected(null)}>
        {selected && selType === 'diseases' && (
          <DiseaseDetail profile={selected} onClose={() => setSelected(null)} />
        )}
        {selected && selType === 'nutrients' && (
          <NutrientDetail def={selected} onClose={() => setSelected(null)} />
        )}
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },

  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 12,
    backgroundColor: Colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: Colors.border,
  },
  backBtn:     { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  screenTitle: { fontSize: 17, fontWeight: '700', color: Colors.textPrimary },

  searchBar: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    margin: 16, paddingHorizontal: 12, paddingVertical: 10,
    backgroundColor: Colors.surface, borderRadius: 12,
    borderWidth: 1, borderColor: Colors.border,
  },
  searchInput: { flex: 1, fontSize: 14, color: Colors.textPrimary },

  tabBar: {
    flexDirection: 'row', marginHorizontal: 16, marginBottom: 8, gap: 8,
  },
  tabBtn: {
    flex: 1, paddingVertical: 9, borderRadius: 10,
    backgroundColor: Colors.surface, alignItems: 'center',
    borderWidth: 1, borderColor: Colors.border,
  },
  tabBtnActive: { backgroundColor: Colors.wineFaded, borderColor: Colors.wineBorder },
  tabText:      { fontSize: 13, color: Colors.textSecondary },
  tabTextActive:{ color: Colors.wine, fontWeight: '600' },

  list: { paddingHorizontal: 16, paddingBottom: 24, gap: 8 },

  listCard: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: Colors.surface, borderRadius: 12, padding: 14,
    borderWidth: StyleSheet.hairlineWidth, borderColor: Colors.border,
  },
  listCardLeft:    { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  pathogenBadge: { borderRadius: 6, paddingHorizontal: 7, paddingVertical: 3 },
  pathogenText:  { fontSize: 9, fontWeight: '700', letterSpacing: 0.4 },
  symbolBadge: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: Colors.wineFaded, alignItems: 'center', justifyContent: 'center',
  },
  symbolText:     { fontSize: 16, fontWeight: '800', color: Colors.wine },
  listCardName:   { fontSize: 14, fontWeight: '600', color: Colors.textPrimary },
  listCardPathogen: { fontSize: 11, color: Colors.textTertiary, marginTop: 1 },

  // Detail
  detailContainer: { flex: 1, backgroundColor: Colors.background },
  detailHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 12,
    backgroundColor: Colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: Colors.border,
  },
  detailTitle:   { flex: 1, fontSize: 15, fontWeight: '700', color: Colors.textPrimary, textAlign: 'center' },
  detailContent: { padding: 20, gap: 4 },
  detailPathogen:{ fontSize: 13, color: Colors.textTertiary, fontStyle: 'italic', marginBottom: 12 },
  detailSection: { fontSize: 11, fontWeight: '700', color: Colors.wine, letterSpacing: 0.6, textTransform: 'uppercase', marginTop: 16, marginBottom: 6 },
  detailBody:    { fontSize: 14, color: Colors.textSecondary, lineHeight: 21 },
  detailMeta:    { fontSize: 12, color: Colors.textTertiary, lineHeight: 18 },
  bulletRow:     { flexDirection: 'row', gap: 8, marginBottom: 5 },
  bullet:        { fontSize: 14, color: Colors.textTertiary, lineHeight: 21, width: 14 },
  bulletText:    { flex: 1, fontSize: 13, color: Colors.textPrimary, lineHeight: 20 },
  cautionBox: {
    flexDirection: 'row', gap: 8, backgroundColor: Colors.amberLight,
    borderRadius: 10, padding: 12, marginTop: 16,
    borderWidth: 1, borderColor: Colors.amberBorder,
  },
  cautionText: { flex: 1, fontSize: 12, color: Colors.amber, lineHeight: 18 },
});
