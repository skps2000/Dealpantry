import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { CATEGORY_LABEL } from '../../../shared/catalog';
import { mallName } from '../../../shared/mall';
import { SOURCE_LABEL, type RankedDeal } from '../../../shared/types';
import { agoText, DAY, won } from '../../lib/format';
import { Text } from '../../ui/text';
import { GUTTER, radius, space, useColors } from '../../ui/theme';
import { CATEGORY_EMOJI, compareText, historyOf } from './labels';
import { openLink } from './open-link';
import { Badges, HistoryLine, Icon } from './parts';

const WIDTH = 236;

/** 지난 24시간 안에 올라온 딜 중 반응과 가격을 합친 점수가 높은 5개 (서버가 인기순으로 보낸다) */
export function todayDeals(deals: RankedDeal[], now = Date.now()) {
  return deals.filter((d) => now - d.postedAt < DAY && d.price !== null).slice(0, 5);
}

export function TodayDeals({ deals }: { deals: RankedDeal[] }) {
  const colors = useColors();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} decelerationRate="fast" snapToInterval={WIDTH + 10} contentContainerStyle={styles.row}>
      {deals.map((d, i) => (
        <Pressable
          key={d.id}
          onPress={() => void openLink(d.url)}
          accessibilityRole="link"
          accessibilityLabel={[`오늘의 딜 ${i + 1}위`, d.itemName, mallName(d.mall), d.product, d.price === null ? null : won(d.price)].filter(Boolean).join(', ')}
          style={({ pressed }) => [styles.card, { borderColor: colors.line, backgroundColor: pressed ? colors.fill : colors.background, transform: [{ scale: pressed ? 0.98 : 1 }] }]}>
          <View style={styles.top}>
            <View style={[styles.emoji, { backgroundColor: colors.fill }]}><Text style={styles.emojiText}>{CATEGORY_EMOJI[d.category]}</Text></View>
            <Text variant="label">{i + 1}위 · {CATEGORY_LABEL[d.category]}</Text>
          </View>
          <Badges item={d.itemName} mall={mallName(d.mall)} />
          <Text numberOfLines={2} style={styles.title}>{d.product}</Text>
          <View style={styles.prices}>
            <Text variant="price" tabular>{won(d.price ?? 0)}</Text>
            {d.comparison && <Text variant="caption" color="secondary" tabular>{compareText(d.comparison)}</Text>}
          </View>
          <HistoryLine history={historyOf(d)} />
          <View style={styles.meta}>
            <Icon name="link" size={12} color={colors.text} /><Text variant="caption" style={{ fontWeight: '600' }}>{SOURCE_LABEL[d.source] ?? '커뮤니티'}</Text>
            <Icon name="clock" size={12} color={colors.secondary} /><Text variant="caption" color="secondary">{agoText(d.postedAt)}</Text>
          </View>
        </Pressable>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { gap: 10, paddingHorizontal: GUTTER, paddingBottom: space.xs },
  card: { width: WIDTH, gap: space.sm, padding: space.lg, borderWidth: 1, borderRadius: radius.md },
  top: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  emoji: { width: 44, height: 44, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  emojiText: { fontSize: 25, lineHeight: 30 },
  title: { minHeight: 42 },
  prices: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', columnGap: space.sm },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 3 },
});
