import { useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { matchItem } from '../../../shared/catalog';
import { mallName } from '../../../shared/mall';
import type { Product } from '../../../shared/types';
import { won } from '../../lib/format';
import { Text } from '../../ui/text';
import { GUTTER, radius, space, useColors } from '../../ui/theme';
import { openLink } from './open-link';
import { Icon, SaveButton } from './parts';

const GAP = 10;

export const productEntry = (product: Product) => {
  const match = matchItem(product.title);
  return { key: `p:${product.id}`, url: product.url, title: product.title, item: match?.name ?? '추천', mall: mallName(product.mall), price: product.price, category: match?.category ?? null };
};

function ProductCard({ product, width }: { product: Product; width: number }) {
  const colors = useColors();
  const [broken, setBroken] = useState(false);
  const price = product.price === null ? '가격은 링크에서 확인' : won(product.price);
  return (
    <View style={{ width }}>
      <Pressable
        onPress={() => void openLink(product.url)}
        accessibilityRole="link"
        accessibilityLabel={[product.mall, product.title, price, product.shipping].filter(Boolean).join(', ')}
        style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
        <View style={[styles.image, { height: width, backgroundColor: colors.fill }]}>
          {product.imageUrl && !broken ? (
            <Image source={{ uri: product.imageUrl }} onError={() => setBroken(true)} resizeMode="cover" style={StyleSheet.absoluteFill} />
          ) : (
            <Text variant="heading" color="secondary" numberOfLines={1}>{product.mall}</Text>
          )}
        </View>
        <View style={styles.text}>
          <View style={styles.mall}><Icon name="storefront" size={12} color={colors.text} /><Text variant="label" numberOfLines={1}>{mallName(product.mall)}</Text></View>
          <Text variant="caption" numberOfLines={2} style={styles.title}>{product.title}</Text>
          <Text variant={product.price === null ? 'caption' : 'price'} color={product.price === null ? 'secondary' : 'text'} tabular>{price}</Text>
          {product.shipping && <Text variant="caption" color="secondary" numberOfLines={1}>{product.shipping}</Text>}
        </View>
      </Pressable>
      <SaveButton entry={() => productEntry(product)} title={product.title} compact />
    </View>
  );
}

/** 우리가 고른 상품. 한 줄로 놓고 좌우로 넘긴다. 다음 카드가 조금 보여 넘길 수 있다는 걸 알린다 */
export function ProductGrid({ products }: { products: Product[] }) {
  const { width } = useWindowDimensions();
  const card = Math.max(132, Math.floor((width - GUTTER * 2 - GAP * 2) / 2.4));
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      decelerationRate="fast"
      snapToInterval={card + GAP}
      snapToAlignment="start"
      contentContainerStyle={styles.row}>
      {products.map((product) => <ProductCard key={product.id} product={product} width={card} />)}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { gap: GAP, paddingHorizontal: GUTTER },
  image: { borderRadius: radius.md, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', padding: space.md },
  text: { paddingTop: 10, gap: 2 },
  mall: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  title: { lineHeight: 18 },
});
