import { ScrollView, StyleSheet } from 'react-native';

import { haptic, Touchable } from '../../ui/controls';
import { Text } from '../../ui/text';
import { GUTTER, useColors } from '../../ui/theme';
import { Icon } from './parts';

/** 판매처 필터. 네이버·쿠팡·토스 다음 규모 순. 지금 고른 분류에 딜이 없는 곳은 흐리게 */
export function MallFilter({ malls, value, onChange }: { malls: { name: string; count: number }[]; value: string; onChange: (value: string) => void }) {
  const colors = useColors();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row} accessibilityLabel="판매처">
      {malls.map(({ name, count }) => {
        const on = name === value;
        return (
          <Touchable
            key={name}
            accessibilityLabel={`${name === 'all' ? '전체 판매처' : name} ${count}개`}
            accessibilityState={{ selected: on }}
            onPress={() => { if (!on) { haptic.select(); onChange(name); } }}
            style={[styles.chip, on ? { backgroundColor: colors.accent } : { borderWidth: 1, borderColor: colors.line }, !on && count === 0 && { opacity: 0.45 }]}>
            {name === 'all' && <Icon name="storefront" size={13} color={on ? colors.onAccent : colors.text} />}
            <Text variant="caption" color={on ? 'onAccent' : 'text'} style={{ fontWeight: '600' }}>{name === 'all' ? '전체 판매처' : name}</Text>
            <Text variant="caption" color={on ? 'onAccent' : 'secondary'} tabular style={on && { opacity: 0.7 }}>{count}</Text>
          </Touchable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { gap: 6, paddingHorizontal: GUTTER, paddingTop: 12, paddingBottom: 2 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 34, paddingHorizontal: 12, borderRadius: 17 },
});
