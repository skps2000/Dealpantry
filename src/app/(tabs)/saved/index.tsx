import { router } from 'expo-router';
import { useMemo } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';

import { useDeals } from '@/features/deals/use-deals';
import { CATEGORY_EMOJI } from '@/features/deals/labels';
import { openLink } from '@/features/deals/open-link';
import { Badges, SaveButton } from '@/features/deals/parts';
import { useSaved, type Saved } from '@/features/deals/saved';
import { agoText, won } from '@/lib/format';
import { Empty, showToast } from '@/ui/feedback';
import { Text } from '@/ui/text';
import { GUTTER, space, useColors } from '@/ui/theme';

function SavedRow({ entry, price, gone }: { entry: Saved; price: number | null; gone: boolean }) {
  const colors = useColors();
  const { at: _at, ...rest } = entry;
  return (
    <View style={styles.row}>
      <Pressable
        onPress={() => (entry.url ? void openLink(entry.url) : showToast('링크가 없는 상품이에요'))}
        accessibilityRole="link"
        accessibilityLabel={[entry.item, entry.mall, entry.title, price === null ? null : won(price), gone && '목록에서 내려간 딜'].filter(Boolean).join(', ')}
        style={({ pressed }) => [styles.link, { backgroundColor: pressed ? colors.fill : colors.background }]}>
        <View style={[styles.emoji, { backgroundColor: colors.fill }]}><Text style={styles.emojiText}>{entry.category ? CATEGORY_EMOJI[entry.category] : '🛒'}</Text></View>
        <View style={styles.body}>
          <View style={styles.top}>
            <Badges item={entry.item} mall={entry.mall} style={styles.badges} />
            <Text variant="caption" color="secondary" style={styles.ago}>{agoText(entry.at)} 담음</Text>
          </View>
          <Text numberOfLines={1}>{entry.title}</Text>
          <View style={styles.meta}>
            <Text variant={price === null ? 'caption' : 'price'} color={price === null ? 'secondary' : 'text'} tabular style={price !== null && styles.price}>{price === null ? '가격은 링크에서 확인' : won(price)}</Text>
            {gone && <Text variant="caption" color="secondary">목록에서 내려간 딜</Text>}
          </View>
        </View>
      </Pressable>
      <View style={styles.save}><SaveButton bare entry={() => rest} title={entry.title} /></View>
    </View>
  );
}

export default function SavedScreen() {
  const saved = useSaved();
  const { data } = useDeals();
  const rows = useMemo(() => [...saved].sort((a, b) => b.at - a.at).map((entry) => {
    // 아직 목록에 있는 딜은 지금 가격을 보여준다
    const live = entry.key.startsWith('d:') ? data?.deals.find((d) => `d:${d.id}` === entry.key) : undefined;
    return { entry, price: live ? live.price : entry.price, gone: entry.key.startsWith('d:') && !!data && !live };
  }), [saved, data]);

  return (
    <FlatList
      data={rows}
      keyExtractor={(row) => row.entry.key}
      contentInsetAdjustmentBehavior="automatic"
      renderItem={({ item }) => <SavedRow {...item} />}
      ListHeaderComponent={rows.length > 0 ? <Text variant="caption" color="secondary" style={styles.lead}>{rows.length}개 · 누르면 판매 페이지로 이동해요</Text> : undefined}
      ListEmptyComponent={<Empty title="아직 담은 상품이 없어요" message="핫딜이나 추천 상품의 담기를 누르면 여기에 모여요." action={{ title: '핫딜 보러 가기', onPress: () => router.navigate('/') }} />}
      ListFooterComponent={rows.length > 0 ? <Text variant="caption" color="secondary" style={styles.footer}>담은 상품은 이 기기에만 저장돼요. 목록에서 내려간 딜은 가격이나 품절 여부가 바뀌었을 수 있어요.</Text> : undefined}
    />
  );
}

const styles = StyleSheet.create({
  lead: { paddingHorizontal: GUTTER, paddingTop: space.sm, paddingBottom: space.sm },
  row: { flexDirection: 'row', alignItems: 'center' },
  link: { flex: 1, flexDirection: 'row', alignItems: 'flex-start', paddingLeft: GUTTER, paddingRight: space.xs, paddingVertical: 12 },
  emoji: { width: 44, height: 44, borderRadius: 6, alignItems: 'center', justifyContent: 'center', marginRight: space.md, marginTop: 2 },
  emojiText: { fontSize: 22, lineHeight: 28 },
  body: { flex: 1, gap: 3 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
  badges: { flex: 1, minWidth: 0 },
  ago: { fontSize: 12, flexShrink: 0 },
  price: { fontSize: 17, lineHeight: 22 },
  meta: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', columnGap: 6 },
  save: { paddingRight: GUTTER - 12 },
  footer: { paddingHorizontal: GUTTER, paddingVertical: space.xl },
});
