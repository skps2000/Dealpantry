import { Pressable, StyleSheet, View } from 'react-native';

import { mallName } from '../../../shared/mall';
import { linkOf, momentumText, NEW_MS, reactionText } from '../../../shared/insight';
import { SOURCE_LABEL, type RankedDeal } from '../../../shared/types';
import { agoText, shippingText, won } from '../../lib/format';
import { Text } from '../../ui/text';
import { GUTTER, radius, space, useColors } from '../../ui/theme';
import { CATEGORY_EMOJI, compareText, historyOf } from './labels';
import { ArrivalGlow, NewBadge } from './live';
import { openLink } from './open-link';
import { Badges, HistoryChips, MomentumChip, PostButton, SaveButton } from './parts';
import { PriceTrend, trendLabel } from './price-trend';
import { savingOf } from './use-deals';

export const dealEntry = (deal: RankedDeal) => ({
  key: `d:${deal.id}`, url: linkOf(deal), title: deal.product, item: deal.itemName, mall: mallName(deal.mall), price: deal.price, category: deal.category,
});

/** 압축 행: 배지·시간 / 제목 / 가격·단위가격·칩 / (기록이 있으면) 가격 위치와 추이. 순위는 썸네일 모서리에 겹친다 */
export function DealRow({ deal, rank, now, arrived }: { deal: RankedDeal; rank: number; now: number; arrived: boolean }) {
  const colors = useColors();
  const saving = savingOf(deal);
  const mall = mallName(deal.mall);
  const price = deal.price === null ? '가격은 링크에서 확인' : won(deal.price);
  const unit = deal.comparison ? compareText(deal.comparison) : null;
  const shipping = shippingText(deal.shipping);
  // 무료배송과 "별도 확인"은 줄을 늘릴 만한 정보가 아니라 행에서 뺀다
  const showShipping = deal.shipping.kind === 'fee' || deal.shipping.kind === 'conditional';
  const history = historyOf(deal);
  const tag = saving ? `평소보다 ${saving}% 저렴` : null;
  const source = SOURCE_LABEL[deal.source] ?? '커뮤니티';
  const ago = agoText(deal.postedAt, now);
  const isNew = now - deal.postedAt < NEW_MS;
  const momentum = momentumText(deal.momentum);
  const reaction = reactionText(deal);
  return (
    <View style={styles.row}>
      <Pressable
        onPress={() => void openLink(linkOf(deal))}
        accessibilityRole="link"
        accessibilityLabel={[`${rank}번`, isNew ? '새 글' : null, deal.itemName, mall, deal.product, price, unit, history.text, trendLabel(deal), tag, momentum, reaction, `출처 ${source}`, shipping, ago].filter(Boolean).join(', ')}
        style={({ pressed }) => [styles.link, { backgroundColor: pressed ? colors.fill : colors.background }]}>
        <View style={[styles.thumb, { backgroundColor: colors.fill }]}>
          <Text style={styles.emojiText}>{CATEGORY_EMOJI[deal.category]}</Text>
          <View style={[styles.rank, { backgroundColor: rank <= 3 ? colors.accent : colors.background, borderColor: rank <= 3 ? colors.accent : colors.line }]}>
            <Text style={styles.rankText} color={rank <= 3 ? 'onAccent' : 'secondary'} tabular>{rank}</Text>
          </View>
        </View>
        <View style={styles.body}>
          <View style={styles.top}>
            <Badges item={deal.itemName} mall={mall} style={styles.badges} />
            {isNew && <NewBadge />}
            <Text variant="caption" color="secondary" style={styles.ago}>{source} · {ago}</Text>
          </View>
          <Text numberOfLines={1}>{deal.product}</Text>
          <View style={styles.prices}>
            <Text variant={deal.price === null ? 'caption' : 'price'} color={deal.price === null ? 'secondary' : 'text'} tabular style={deal.price !== null && styles.price}>{price}</Text>
            {unit && <Text variant="caption" color="secondary" tabular>{unit}</Text>}
            <HistoryChips history={history} saving={saving || null} />
            {showShipping && <Text variant="caption" color="secondary">{shipping}</Text>}
            {momentum && <MomentumChip text={momentum} />}
            {reaction && <Text variant="caption" color="secondary" tabular>{reaction}</Text>}
          </View>
          <PriceTrend deal={deal} />
        </View>
      </Pressable>
      <View style={styles.save}><SaveButton bare entry={() => dealEntry(deal)} title={deal.product} />{deal.buyUrl && <PostButton url={deal.url} source={source} title={deal.product} />}</View>
      {arrived && <ArrivalGlow />}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  link: { flex: 1, flexDirection: 'row', alignItems: 'flex-start', paddingLeft: GUTTER, paddingRight: space.xs, paddingVertical: 12 },
  thumb: { width: 44, height: 44, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', marginRight: space.md, marginTop: 2 },
  emojiText: { fontSize: 22, lineHeight: 28 },
  rank: { position: 'absolute', top: -5, left: -5, minWidth: 19, height: 19, borderRadius: 10, borderWidth: 1, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center' },
  rankText: { fontSize: 11, lineHeight: 14, fontWeight: '700' },
  body: { flex: 1, gap: 3 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
  badges: { flex: 1, minWidth: 0 },
  ago: { fontSize: 12, flexShrink: 0 },
  prices: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', columnGap: 6, rowGap: 3 },
  price: { fontSize: 17, lineHeight: 22 },
  save: { paddingRight: GUTTER - 12 },
});
