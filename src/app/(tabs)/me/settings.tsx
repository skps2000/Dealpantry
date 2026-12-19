import { ScrollView, StyleSheet, View, useColorScheme } from 'react-native';

import { Icon } from '@/features/deals/parts';
import { haptic, Touchable } from '@/ui/controls';
import { Text } from '@/ui/text';
import { colorsFor, GUTTER, radius, setThemeChoice, space, THEMES, useColors, useTheme, type ThemeChoice } from '@/ui/theme';

function Option({ value, title, sub, swatches, selected }: { value: ThemeChoice; title: string; sub?: string; swatches: string[]; selected: boolean }) {
  const colors = useColors();
  return (
    <Touchable
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={[title, sub].filter(Boolean).join(', ')}
      onPress={() => {
        if (selected) return;
        haptic.select();
        setThemeChoice(value);
      }}
      style={[styles.option, { borderColor: selected ? colors.accent : colors.line, borderWidth: selected ? 2 : StyleSheet.hairlineWidth }]}>
      <View style={styles.swatches}>
        {swatches.map((c, i) => (
          <View key={c} style={[styles.swatch, { backgroundColor: c, marginLeft: i === 0 ? 0 : -12, borderColor: colors.background }]} />
        ))}
      </View>
      <View style={styles.optionBody}>
        <Text variant="heading">{title}</Text>
        {sub && <Text variant="caption" color="secondary">{sub}</Text>}
      </View>
      <Icon name={selected ? 'checkmark.circle.fill' : 'circle'} size={22} color={selected ? colors.accent : colors.line} />
    </Touchable>
  );
}

export default function SettingsScreen() {
  const colors = useColors();
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const { choice, current } = useTheme();
  const name = THEMES.find((t) => t.id === current)?.name ?? '';
  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
      <View style={styles.head}>
        <Text variant="heading">테마</Text>
        <Text color="secondary">배지, 선택된 필터, 탭에 쓰는 색이에요. 지금은 {name}이에요.</Text>
      </View>

      <View style={[styles.preview, { backgroundColor: colors.fill }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <View style={styles.previewRow}>
          <View style={[styles.badge, { backgroundColor: colors.accent }]}><Text style={styles.badgeText} color="onAccent">삼겹살</Text></View>
          <View style={[styles.badge, { borderWidth: 1, borderColor: colors.line, backgroundColor: colors.background }]}><Text style={styles.badgeText}>네이버쇼핑</Text></View>
        </View>
        <Text variant="price" tabular>15,900원</Text>
        <View style={[styles.badge, styles.chip, { backgroundColor: colors.accent }]}>
          <Icon name="trophy" size={11} color={colors.onAccent} />
          <Text style={styles.badgeText} color="onAccent">역대 최저가</Text>
        </View>
      </View>

      <View style={styles.options} accessibilityRole="radiogroup">
        <Option value="auto" title="매번 바꾸기" sub="앱을 열 때마다 다른 색으로 바뀌어요" swatches={THEMES.map((t) => colorsFor(t.id, scheme).accent)} selected={choice === 'auto'} />
        {THEMES.map((t) => (
          <Option key={t.id} value={t.id} title={`${t.name}로 고정`} swatches={[colorsFor(t.id, scheme).accent]} selected={choice === t.id} />
        ))}
      </View>
      <Text variant="caption" color="secondary" style={styles.note}>“평소보다 쌈” 표시는 테마와 상관없이 빨간색이에요.</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: space.xxl },
  head: { paddingHorizontal: GUTTER, paddingTop: space.lg, gap: space.xs },
  preview: { marginHorizontal: GUTTER, marginTop: space.lg, padding: space.lg, borderRadius: radius.md, gap: space.sm },
  previewRow: { flexDirection: 'row', gap: space.xs },
  badge: { borderRadius: radius.sm, paddingHorizontal: 6, paddingVertical: 2, alignSelf: 'flex-start' },
  badgeText: { fontSize: 11, lineHeight: 15, fontWeight: '700' },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  options: { paddingHorizontal: GUTTER, paddingTop: space.xl, gap: space.sm },
  option: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 64, paddingHorizontal: space.lg, paddingVertical: space.md, borderRadius: radius.md },
  swatches: { flexDirection: 'row', width: 72 },
  swatch: { width: 24, height: 24, borderRadius: 12, borderWidth: 2 },
  optionBody: { flex: 1, gap: 2 },
  note: { paddingHorizontal: GUTTER, paddingTop: space.lg },
});
