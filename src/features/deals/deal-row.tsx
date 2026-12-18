import { Pressable, StyleSheet, View } from 'react-native';

import { mallName } from '../../../shared/mall';
import { SOURCE_LABEL, type RankedDeal } from '../../../shared/types';
import { agoText, shippingText, won } from '../../lib/format';
import { Text } from '../../ui/text';
import { GUTTER, radius, space, useColors } from '../../ui/theme';
import { CATEGORY_EMOJI, compareText, historyOf } from './labels';
import { openLink } from './open-link';
import { Badges, HistoryLine, Icon, SaveButton } from './parts';
import { savingOf } from './use-deals';

export const dealEntry = (deal: RankedDeal) => ({
  key: `d:${deal.id}`, url: deal.url, title: deal.product, item: deal.itemName, mall: mallName(deal.mall), price: deal.price, category: deal.category,
});

export function DealRow({ deal, rank }: { deal: RankedDeal; rank: number }) {
  const colors = useColors();
  const saving = savingOf(deal);
  const mall = mallName(deal.mall);
  const price = deal.price === null ? '가격은 링크에서 확인' : won(deal.price);
  const unit = deal.comparison ? compareText(deal.comparison) : null;
  const shipping = shippingText(deal.shipping);
  const history = historyOf(deal);
  const tag = saving ? `평소보다 ${saving}% 저렴` : null;
  const source = SOURCE_LABEL[deal.source] ?? '커뮤니티';
  return (
    <View style={styles.row}>
      <Pressable
        onPress={() => void openLink(deal.url)}
        accessibilityRole="link"
        accessibilityLabel={[`${rank}번`, deal.itemName, mall, deal.product, price, unit, history.text, tag, `출처 ${source}`, shipping].filter(Boolean).join(', ')}
        style={({ pressed }) => [styles.link, { backgroundColor: pressed ? colors.fill : colors.background }]}>
        <Text variant="heading" tabular color={rank <= 3 ? 'text' : 'secondary'} style={styles.rank}>{rank}</Text>
        <View style={[styles.emoji, { backgroundColor: colors.fill }]}><Text style={styles.emojiText}>{CATEGORY_EMOJI[deal.category]}</Text></View>
        <View style={styles.body}>
          <Badges item={deal.itemName} mall={mall} />
          <Text numberOfLines={2}>{deal.product}</Text>
          <View style={styles.prices}>
            <Text variant={deal.price === null ? 'caption' : 'price'} color={deal.price === null ? 'secondary' : 'text'} tabular>{price}</Text>
            {unit && <Text variant="caption" color="secondary" tabular>{unit}</Text>}
          </View>
          <HistoryLine history={history} />
          {tag && (
            <View style={[styles.tag, { borderColor: colors.deal }]}>
              <Icon name="arrow.down.right" size={12} color={colors.deal} />
              <Text variant="label" color="deal">{tag}</Text>
            </View>
          )}
          <View style={styles.meta}>
            <View style={styles.metaItem}><Icon name="link" size={12} color={colors.text} /><Text variant="caption" style={{ fontWeight: '600' }}>{source}</Text></View>
            <View style={styles.metaItem}><Icon name="shippingbox" size={12} color={colors.secondary} /><Text variant="caption" color="secondary">{shipping}</Text></View>
            <View style={styles.metaItem}><Icon name="clock" size={12} color={colors.secondary} /><Text variant="caption" color="secondary">{agoText(deal.postedAt)}</Text></View>
          </View>
        </View>
      </Pressable>
      <View style={styles.save}><SaveButton entry={() => dealEntry(deal)} title={deal.product} /></View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  link: { flex: 1, flexDirection: 'row', alignItems: 'flex-start', paddingLeft: GUTTER, paddingRight: space.sm, paddingVertical: 14 },
  rank: { width: 24, paddingTop: 8 },
  emoji: { width: 38, height: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginRight: space.md },
  emojiText: { fontSize: 21, lineHeight: 26 },
  body: { flex: 1, gap: 5 },
  prices: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', columnGap: space.sm },
  tag: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 3, borderWidth: 1, borderRadius: radius.sm, paddingHorizontal: 7, paddingVertical: 3 },
  meta: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 10, rowGap: 3 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  save: { paddingRight: GUTTER - 4, paddingTop: 14 },
});
