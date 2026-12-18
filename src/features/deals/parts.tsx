import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { StyleSheet, View } from 'react-native';

import { Touchable } from '../../ui/controls';
import { Text } from '../../ui/text';
import { radius, space, useColors } from '../../ui/theme';
import type { History } from './labels';
import { toggleSaved, useSaved, type Saved } from './saved';

/** SF Symbol. 안드로이드에서는 비워 둔다 */
export function Icon({ name, size = 14, color }: { name: SymbolViewProps['name']; size?: number; color: string }) {
  return <SymbolView name={name} size={size} tintColor={color} weight="medium" style={{ width: size, height: size }} fallback={<View style={{ width: 0 }} />} />;
}

/** 제목 위 배지: 무엇(생수, 삼겹살)과 어디서(네이버쇼핑, 쿠팡) */
export function Badges({ item, mall }: { item: string; mall: string }) {
  const colors = useColors();
  return (
    <View style={styles.badges}>
      <View style={[styles.badge, { backgroundColor: colors.text }]}><Text style={styles.badgeText} color="onText">{item}</Text></View>
      <View style={[styles.badge, { borderWidth: 1, borderColor: colors.line }]}><Text style={[styles.badgeText, { fontWeight: '600' }]}>{mall}</Text></View>
    </View>
  );
}

export function HistoryLine({ history }: { history: History }) {
  const colors = useColors();
  if (history.kind === 'none') {
    return (
      <View style={styles.histMuted}>
        <Icon name="chart.bar" size={13} color={colors.secondary} />
        <Text variant="caption" color="secondary" style={{ flexShrink: 1 }}>{history.text}</Text>
      </View>
    );
  }
  const best = history.kind === 'best';
  return (
    <View style={[styles.hist, { backgroundColor: best ? colors.text : colors.fill }]}>
      <Icon name={best ? 'trophy' : 'chart.line.uptrend.xyaxis'} size={13} color={best ? colors.onText : colors.text} />
      {best ? (
        <Text variant="caption" color="onText" style={{ fontWeight: '700' }}>{history.text}</Text>
      ) : (
        <>
          <Text variant="caption">{history.text}</Text>
          <Text variant="caption" style={{ fontWeight: '700' }}>{history.more}</Text>
        </>
      )}
      <Text variant="caption" color={best ? 'onText' : 'secondary'} style={best && { opacity: 0.7 }}>{history.sub}</Text>
    </View>
  );
}

/** 즐겨찾기처럼 눌러서 담고, 다시 눌러 뺀다 */
export function SaveButton({ entry, title, compact }: { entry: () => Omit<Saved, 'at'>; title: string; compact?: boolean }) {
  const colors = useColors();
  const key = entry().key;
  const on = useSaved().some((s) => s.key === key);
  return (
    <Touchable
      hitSlop={8}
      accessibilityLabel={`${title} ${on ? '담기 취소' : '담기'}`}
      accessibilityState={{ selected: on }}
      onPress={() => toggleSaved(entry)}
      style={[compact ? styles.saveRow : styles.save]}>
      <Icon name={on ? 'bookmark.fill' : 'bookmark'} size={compact ? 17 : 21} color={on ? colors.text : colors.secondary} />
      <Text variant="label" color={on ? 'text' : 'secondary'} style={{ fontSize: 11 }}>{on ? '담음' : '담기'}</Text>
    </Touchable>
  );
}

const styles = StyleSheet.create({
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
  badge: { borderRadius: radius.sm, paddingHorizontal: 6, paddingVertical: 2 },
  badgeText: { fontSize: 11, lineHeight: 15, fontWeight: '700' },
  hist: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', alignSelf: 'flex-start', columnGap: 6, rowGap: 2, paddingHorizontal: space.sm, paddingVertical: 5, borderRadius: radius.sm },
  histMuted: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  save: { width: 44, alignItems: 'center', gap: 2, paddingVertical: 6 },
  saveRow: { flexDirection: 'row', alignItems: 'center', gap: space.xs, paddingVertical: 6, alignSelf: 'flex-start' },
});
