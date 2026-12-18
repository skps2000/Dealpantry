import { router } from 'expo-router';
import { useRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import ReanimatedSwipeable, { type SwipeableMethods } from 'react-native-gesture-handler/ReanimatedSwipeable';
import Animated, { LinearTransition } from 'react-native-reanimated';

import { STORAGE_LABEL } from '../../../shared/catalog';
import { amountText, expiryText } from '../../lib/format';
import { haptic } from '../../ui/controls';
import { showToast } from '../../ui/feedback';
import { Text } from '../../ui/text';
import { GUTTER, space, useColors } from '../../ui/theme';
import { consume, discard, removeItem } from './actions';
import { portionOf, type PantryView } from './forecast';

export function eat(item: PantryView) {
  const amount = Math.min(item.amount, portionOf(item));
  const undo = consume(item, amount);
  haptic.success();
  showToast(item.amount - amount < 0.01 ? `${item.name} 다 먹었어요` : `${item.name} ${amountText({ basis: item.basis, amount })} 먹었어요`, undo);
}

export function throwAway(item: PantryView) {
  const undo = discard(item);
  haptic.medium();
  showToast(`${item.name} 버린 것으로 기록했어요`, undo);
}

export function remove(item: PantryView) {
  const undo = removeItem(item);
  haptic.medium();
  showToast(`${item.name} 삭제했어요`, undo);
}

export function PantryRow({ item }: { item: PantryView }) {
  const colors = useColors();
  const swipe = useRef<SwipeableMethods>(null);
  const finished = item.urgency === 'finished';
  const ratio = item.initialAmount > 0 ? Math.min(1, item.amount / item.initialAmount) : 0;
  const open = () => router.push({ pathname: '/item/[id]', params: { id: item.id } });
  const expiry = item.expiresAt !== null && !finished ? expiryText(item.expiresAt) : null;
  const status = finished ? '다 먹음' : (expiry ?? (item.daysLeft ? `약 ${item.daysLeft}일치` : ''));
  const details = [STORAGE_LABEL[item.storage], !finished && amountText(item), expiry && item.daysLeft && `약 ${item.daysLeft}일치`].filter(Boolean).join(' · ');

  const action = (title: string, background: string, color: 'text' | 'onText', onPress: () => void) => (
    <Pressable accessibilityRole="button" onPress={() => { swipe.current?.close(); onPress(); }} style={({ pressed }) => [styles.action, { backgroundColor: background, opacity: pressed ? 0.7 : 1 }]}>
      <Text variant="heading" color={color}>{title}</Text>
    </Pressable>
  );

  return (
    <Animated.View layout={LinearTransition.springify().damping(24)}>
      <ReanimatedSwipeable
        ref={swipe}
        friction={1.6}
        leftThreshold={72}
        rightThreshold={48}
        overshootRight={false}
        enabled={!finished}
        renderLeftActions={() => (
          <View style={[styles.eat, { backgroundColor: colors.text }]}><Text variant="heading" color="onText">먹었어요</Text></View>
        )}
        renderRightActions={() => (
          <View style={{ flexDirection: 'row' }}>
            {action('버렸어요', colors.fill, 'text', () => throwAway(item))}
            {action('삭제', colors.text, 'onText', () => remove(item))}
          </View>
        )}
        onSwipeableWillOpen={(direction) => {
          // 오른쪽으로 끝까지 밀면 버튼을 누르지 않아도 한 번 먹은 양을 뺀다
          if (direction === 'right') {
            swipe.current?.close();
            eat(item);
          }
        }}>
        <Pressable
          onPress={open}
          onLongPress={() => { haptic.medium(); open(); }}
          accessibilityRole="button"
          accessibilityLabel={`${item.name}, ${details}, ${status}`}
          accessibilityActions={finished ? [] : [{ name: 'eat', label: '먹었어요' }, { name: 'discard', label: '버렸어요' }, { name: 'delete', label: '삭제' }]}
          onAccessibilityAction={({ nativeEvent: { actionName } }) => (actionName === 'eat' ? eat : actionName === 'discard' ? throwAway : remove)(item)}
          style={({ pressed }) => [styles.row, { backgroundColor: pressed ? colors.pressed : colors.background, borderColor: colors.line }]}>
          <View style={styles.top}>
            <Text variant="heading" numberOfLines={1} color={finished ? 'secondary' : 'text'} style={{ flex: 1 }}>{item.name}</Text>
            <Text variant="heading" tabular color={item.urgency === 'expiring' ? 'warning' : finished ? 'secondary' : 'text'}>{status}</Text>
          </View>
          <Text variant="caption" color="secondary">{details}</Text>
          {!finished && (
            <View style={[styles.track, { backgroundColor: colors.line }]}><View style={{ height: 2, width: `${ratio * 100}%`, backgroundColor: colors.text }} /></View>
          )}
        </Pressable>
      </ReanimatedSwipeable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: { paddingHorizontal: GUTTER, paddingVertical: 15, gap: space.xs },
  top: { flexDirection: 'row', gap: space.md, alignItems: 'baseline' },
  track: { height: 2, marginTop: space.sm },
  eat: { width: 120, justifyContent: 'center', paddingLeft: GUTTER },
  action: { width: 84, alignItems: 'center', justifyContent: 'center' },
});
