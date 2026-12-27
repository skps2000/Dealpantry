import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Touchable } from '../../ui/controls';
import { Text } from '../../ui/text';
import { radius, space, useColors } from '../../ui/theme';
import type { History } from './labels';
import { openLink } from './open-link';
import { toggleSaved, useSaved, type Saved } from './saved';

/** SF Symbol. 안드로이드에서는 비워 둔다 */
export function Icon({ name, size = 14, color }: { name: SymbolViewProps['name']; size?: number; color: string }) {
  return <SymbolView name={name} size={size} tintColor={color} weight="medium" style={{ width: size, height: size }} fallback={<View style={{ width: 0 }} />} />;
}

/** 제목 위 배지: 무엇(생수, 삼겹살)과 어디서(네이버쇼핑, 쿠팡) */
export function Badges({ item, mall, style }: { item: string; mall: string; style?: StyleProp<ViewStyle> }) {
  const colors = useColors();
  return (
    <View style={[styles.badges, style]}>
      <View style={[styles.badge, { backgroundColor: colors.accent }]}><Text style={styles.badgeText} color="onAccent">{item}</Text></View>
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
    <View style={[styles.hist, { backgroundColor: best ? colors.accent : colors.fill }]}>
      <Icon name={best ? 'trophy' : 'chart.line.uptrend.xyaxis'} size={13} color={best ? colors.onAccent : colors.text} />
      {best ? (
        <Text variant="caption" color="onAccent" style={{ fontWeight: '700' }}>{history.text}</Text>
      ) : (
        <>
          <Text variant="caption">{history.text}</Text>
          <Text variant="caption" style={{ fontWeight: '700' }}>{history.more}</Text>
        </>
      )}
      <Text variant="caption" color={best ? 'onAccent' : 'secondary'} style={best && { opacity: 0.7 }}>{history.sub}</Text>
    </View>
  );
}

/** 목록 행 가격 옆에 붙는 짧은 칩. 비교할 기록이 없으면 아무것도 그리지 않는다. 빨강은 "평소보다 쌈"에만 쓴다 */
export function HistoryChips({ history, saving }: { history: History; saving: number | null }) {
  const colors = useColors();
  const best = history.kind === 'best';
  return (
    <>
      {history.kind !== 'none' && (
        <View style={[styles.chip, { backgroundColor: best ? colors.accent : colors.fill }]}>
          <Icon name={best ? 'trophy' : 'chart.line.uptrend.xyaxis'} size={11} color={best ? colors.onAccent : colors.secondary} />
          <Text style={styles.chipText} color={best ? 'onAccent' : 'secondary'} tabular>
            {best ? '역대 최저가' : history.more === '최저가 수준' ? '역대 최저가 수준' : `역대가 ${history.more}`}
          </Text>
        </View>
      )}
      {saving !== null && (
        <View style={[styles.chip, { borderWidth: 1, borderColor: colors.deal, paddingVertical: 1 }]}>
          <Icon name="arrow.down.right" size={11} color={colors.deal} />
          <Text style={styles.chipText} color="deal" tabular>평소보다 {saving}%↓</Text>
        </View>
      )}
    </>
  );
}

/** 실제로 잰 사이에 늘어난 조회·댓글 수 */
export function MomentumChip({ text }: { text: string }) {
  const colors = useColors();
  return (
    <View style={[styles.chip, { backgroundColor: colors.fill }]}>
      <Icon name="eye" size={11} color={colors.text} />
      <Text style={styles.chipText} tabular>{text}</Text>
    </View>
  );
}

/** 행을 누르면 판매처로 바로 가므로, 댓글과 설명이 있는 커뮤니티 글은 이 버튼으로 연다 */
export function PostButton({ url, source, title }: { url: string; source: string; title: string }) {
  return (
    <Touchable accessibilityRole="link" accessibilityLabel={`${title} ${source} 원문 보기`} onPress={() => void openLink(url)} style={styles.post}>
      <Text variant="label" color="secondary" style={{ fontSize: 11 }}>원문</Text>
    </Touchable>
  );
}

/** 즐겨찾기처럼 눌러서 담고, 다시 눌러 뺀다. bare는 글자 없이 아이콘만 (터치 영역 44pt 유지) */
export function SaveButton({ entry, title, compact, bare }: { entry: () => Omit<Saved, 'at'>; title: string; compact?: boolean; bare?: boolean }) {
  const colors = useColors();
  const key = entry().key;
  const on = useSaved().some((s) => s.key === key);
  return (
    <Touchable
      hitSlop={8}
      accessibilityLabel={`${title} ${on ? '담기 취소' : '담기'}`}
      accessibilityState={{ selected: on }}
      onPress={() => toggleSaved(entry)}
      style={[bare ? styles.saveBare : compact ? styles.saveRow : styles.save]}>
      <Icon name={on ? 'bookmark.fill' : 'bookmark'} size={compact || bare ? 19 : 21} color={on ? colors.accent : colors.secondary} />
      {!bare && <Text variant="label" color={on ? 'text' : 'secondary'} style={{ fontSize: 11 }}>{on ? '담음' : '담기'}</Text>}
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
  saveBare: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  post: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 3, borderRadius: radius.sm, paddingHorizontal: 6, paddingVertical: 2 },
  chipText: { fontSize: 11, lineHeight: 15, fontWeight: '700' },
  saveRow: { flexDirection: 'row', alignItems: 'center', gap: space.xs, paddingVertical: 6, alignSelf: 'flex-start' },
});
