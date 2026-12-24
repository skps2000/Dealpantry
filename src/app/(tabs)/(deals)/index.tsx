import { useMemo, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';

import { CATEGORIES, CATEGORY_LABEL } from '../../../../shared/catalog';
import { mallName, mallOrder } from '../../../../shared/mall';
import { SOURCE_NOTE, type Category } from '../../../../shared/types';
import { DealRow } from '@/features/deals/deal-row';
import { CATEGORY_EMOJI } from '@/features/deals/labels';
import { MallFilter } from '@/features/deals/mall-filter';
import { Icon } from '@/features/deals/parts';
import { ProductGrid } from '@/features/deals/product-grid';
import { TodayDeals, todayDeals } from '@/features/deals/today-deals';
import { useDeals } from '@/features/deals/use-deals';
import { agoText } from '@/lib/format';
import { haptic } from '@/ui/controls';
import { Empty, Notice, RowSkeleton } from '@/ui/feedback';
import { Text } from '@/ui/text';
import { TextTabs } from '@/ui/text-tabs';
import { GUTTER, space, useColors } from '@/ui/theme';

type Sort = 'popular' | 'recent';
const SORTS: { value: Sort; label: string }[] = [{ value: 'recent', label: '최신순' }, { value: 'popular', label: '인기순' }];
const TABS = [{ value: 'all' as const, label: '전체' }, ...CATEGORIES.map((value) => ({ value, label: `${CATEGORY_EMOJI[value]} ${CATEGORY_LABEL[value]}` }))];

function Heading({ icon, title, note }: { icon: Parameters<typeof Icon>[0]['name']; title: string; note?: string }) {
  const colors = useColors();
  return (
    <View style={styles.head}>
      <View style={styles.headTitle}><Icon name={icon} size={19} color={colors.text} /><Text variant="title" accessibilityRole="header">{title}</Text></View>
      {note && <Text variant="caption" color="secondary">{note}</Text>}
    </View>
  );
}

export default function DealsScreen() {
  const colors = useColors();
  const { data, loading, failed, refresh } = useDeals();
  const [category, setCategory] = useState<Category | 'all'>('all');
  const [mall, setMall] = useState('all');
  const [sort, setSort] = useState<Sort>('recent');
  const [pulling, setPulling] = useState(false);

  const all = useMemo(() => data?.deals ?? [], [data]);
  const inCategory = useMemo(() => all.filter((d) => category === 'all' || d.category === category), [all, category]);
  const deals = useMemo(() => {
    const visible = inCategory.filter((d) => mall === 'all' || mallName(d.mall) === mall);
    // 서버가 인기순으로 보내 준다
    return sort === 'popular' ? visible : [...visible].sort((a, b) => b.postedAt - a.postedAt);
  }, [inCategory, mall, sort]);
  const malls = useMemo(() => {
    const counts = new Map<string, number>();
    for (const d of all) counts.set(mallName(d.mall), (counts.get(mallName(d.mall)) ?? 0) + 1);
    const shown = (name: string) => inCategory.filter((d) => mallName(d.mall) === name).length;
    return [{ name: 'all', count: inCategory.length }, ...mallOrder(counts).map((name) => ({ name, count: shown(name) }))];
  }, [all, inCategory]);
  const today = useMemo(() => todayDeals(all), [all]);
  const products = data?.products ?? [];

  const pull = async () => {
    setPulling(true);
    await refresh();
    setPulling(false);
  };

  const empty = !data ? (
    failed ? (
      <Empty title="불러오지 못했어요" message="인터넷 연결을 확인하고 다시 시도해 주세요." action={{ title: '다시 시도', onPress: refresh, loading }} />
    ) : (
      <RowSkeleton />
    )
  ) : mall !== 'all' ? (
    <Empty title={`${mall} 핫딜이 없어요`} message={`${category === 'all' ? '' : `${CATEGORY_LABEL[category]}에서 `}다른 판매처를 골라 보세요.`} action={{ title: '전체 판매처 보기', onPress: () => setMall('all') }} />
  ) : category === 'all' ? (
    <Empty title="지금은 핫딜이 없어요" message="새 핫딜이 올라오면 15분 안에 보여드려요." action={{ title: '새로고침', onPress: refresh, loading }} />
  ) : (
    <Empty title={`${CATEGORY_LABEL[category]} 핫딜이 없어요`} message="최근 48시간 안에 올라온 것만 보여드려요." action={{ title: '전체 보기', onPress: () => setCategory('all') }} />
  );

  return (
    <FlatList
      data={deals}
      keyExtractor={(deal) => deal.id}
      contentInsetAdjustmentBehavior="automatic"
      refreshControl={<RefreshControl refreshing={pulling} onRefresh={pull} tintColor={colors.accent} />}
      renderItem={({ item, index }) => <DealRow deal={item} rank={index + 1} />}
      ListEmptyComponent={empty}
      ListHeaderComponent={
        <>
          {failed && data && <Notice message="새로 불러오지 못해 마지막에 본 목록을 보여드려요." action={{ title: '다시 시도', onPress: refresh }} />}
          {today.length > 0 && (
            <>
              <Heading icon="flame" title="오늘의 딜" note="지난 24시간 인기" />
              <TodayDeals deals={today} />
              <View style={[styles.band, { backgroundColor: colors.fill }]} />
            </>
          )}
          {products.length > 0 && (
            <>
              <Heading icon="star" title="추천 상품" note="딜팬트리가 골랐어요" />
              <ProductGrid products={products} />
              <View style={[styles.band, { backgroundColor: colors.fill }]} />
            </>
          )}
          <Heading icon="clock" title="실시간 핫딜" note={data?.collectedAt ? `${agoText(data.collectedAt)} 갱신` : undefined} />
          <TextTabs tabs={TABS} value={category} onChange={setCategory} />
          {all.length > 0 && <MallFilter malls={malls} value={mall} onChange={setMall} />}
          {deals.length > 0 && (
            <View style={styles.sorts}>
              {SORTS.map(({ value, label }) => (
                <Pressable
                  key={value}
                  hitSlop={{ top: 12, bottom: 12, left: 6, right: 6 }}
                  accessibilityRole="button"
                  accessibilityState={{ selected: sort === value }}
                  onPress={() => { haptic.select(); setSort(value); }}
                  style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1 })}>
                  <Text variant={sort === value ? 'label' : 'caption'} color={sort === value ? 'text' : 'secondary'}>{label}</Text>
                </Pressable>
              ))}
            </View>
          )}
        </>
      }
      ListFooterComponent={
        deals.length > 0 ? (
          <Text variant="caption" color="secondary" style={styles.footer}>
            출처: {SOURCE_NOTE}의 공개 RSS. 제목, 가격, 링크만 가져오며 가격과 품절 여부는 링크에서 확인해 주세요. 역대 최저는 딜팬트리가 모은 기록 기준이며, 공산품은 같은 상품의 1개 가격, 신선식품은 같은 원산지·품목의 100g당 가격으로 비교해요.
          </Text>
        ) : undefined
      }
    />
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: space.md, paddingHorizontal: GUTTER, paddingTop: space.lg, paddingBottom: space.md },
  headTitle: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  band: { height: 8, marginTop: space.xl },
  sorts: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: GUTTER, paddingTop: space.md, paddingBottom: space.xs },
  footer: { paddingHorizontal: GUTTER, paddingVertical: space.xl },
});
