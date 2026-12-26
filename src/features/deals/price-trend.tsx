import { StyleSheet, View } from 'react-native';

import { pricePosition, trendPoints } from '../../../shared/insight';
import type { RankedDeal } from '../../../shared/types';
import { won } from '../../lib/format';
import { Text } from '../../ui/text';
import { useColors } from '../../ui/theme';

const LINE = { width: 48, height: 16 };

/** 지난 최저가와 최고가 사이의 지금 위치, 그리고 기록이 사흘치 이상이면 날짜별 최저가 추이. 기록이 모자라면 그리지 않는다 */
export function PriceTrend({ deal }: { deal: RankedDeal }) {
  const colors = useColors();
  const position = pricePosition(deal);
  if (!position) return null;
  const points = trendPoints(deal, LINE.width, LINE.height);
  const last = points?.[points.length - 1];
  return (
    <View style={styles.row} accessible={false} importantForAccessibility="no-hide-descendants">
      <Text style={styles.label} color="secondary" tabular numberOfLines={1}>최저 {won(position.low)}</Text>
      <View style={[styles.track, { backgroundColor: colors.line }]}>
        <View style={[styles.median, { left: `${position.median * 100}%`, backgroundColor: colors.secondary }]} />
        <View style={[styles.now, { left: `${position.now * 100}%`, backgroundColor: colors.accent, borderColor: colors.background }]} />
      </View>
      <Text style={styles.label} color="secondary" tabular numberOfLines={1}>최고 {won(position.high)}</Text>
      {points && last && (
        <View style={styles.line}>
          {points.slice(1).map((to, i) => {
            const from = points[i];
            const length = Math.hypot(to.x - from.x, to.y - from.y);
            return (
              <View
                key={to.x}
                style={[styles.segment, {
                  width: length + 1,
                  left: (from.x + to.x - length - 1) / 2,
                  top: (from.y + to.y - 1.5) / 2,
                  backgroundColor: colors.secondary,
                  transform: [{ rotate: `${Math.atan2(to.y - from.y, to.x - from.x)}rad` }],
                }]}
              />
            );
          })}
          <View style={[styles.end, { left: last.x - 2.5, top: last.y - 2.5, backgroundColor: colors.accent }]} />
        </View>
      )}
    </View>
  );
}

/** 막대를 보지 못하는 사람에게 읽어 줄 말 */
export function trendLabel(deal: RankedDeal): string | null {
  const position = pricePosition(deal);
  return position && `지난 가격 최저 ${won(position.low)}, 최고 ${won(position.high)}`;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 20 },
  label: { fontSize: 11, lineHeight: 15, flexShrink: 1 },
  track: { flex: 1, minWidth: 32, height: 4, borderRadius: 2, marginHorizontal: 3 },
  median: { position: 'absolute', top: -2, width: 1.5, height: 8, marginLeft: -0.75 },
  now: { position: 'absolute', top: -3.5, width: 11, height: 11, borderRadius: 5.5, borderWidth: 1.5, marginLeft: -5.5 },
  line: { ...LINE, marginHorizontal: 3 },
  segment: { position: 'absolute', height: 1.5, borderRadius: 1 },
  end: { position: 'absolute', width: 5, height: 5, borderRadius: 2.5 },
});
