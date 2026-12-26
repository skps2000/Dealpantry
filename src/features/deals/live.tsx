import { useEffect } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';
import Animated, { Easing, FadeInDown, FadeOutDown, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { haptic, Touchable } from '../../ui/controls';
import { Text } from '../../ui/text';
import { radius, useColors } from '../../ui/theme';
import { Icon } from './parts';

/** 수집이 돌고 있다는 표시. 오래 멈췄으면 부르는 쪽에서 그리지 않는다 */
export function LiveDot() {
  const colors = useColors();
  const reduced = useReducedMotion();
  const wave = useSharedValue(0);
  useEffect(() => {
    if (!reduced) wave.set(withRepeat(withTiming(1, { duration: 1800, easing: Easing.out(Easing.cubic) }), -1));
  }, [reduced, wave]);
  const style = useAnimatedStyle(() => ({ opacity: 0.5 * (1 - wave.get()), transform: [{ scale: 1 + wave.get() * 1.6 }] }));
  return (
    <View style={styles.live}>
      <Animated.View style={[styles.dot, StyleSheet.absoluteFill, { backgroundColor: colors.accent }, style]} />
      <View style={[styles.dot, { backgroundColor: colors.accent }]} />
    </View>
  );
}

/** 방금 들어온 행을 잠깐 물들였다가 지운다 */
export function ArrivalGlow() {
  const colors = useColors();
  const reduced = useReducedMotion();
  const opacity = useSharedValue(reduced ? 0 : 0.16);
  useEffect(() => {
    opacity.set(withTiming(0, { duration: 2200, easing: Easing.inOut(Easing.cubic) }));
  }, [opacity]);
  const style = useAnimatedStyle(() => ({ opacity: opacity.get() }));
  return <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: colors.accent }, style]} />;
}

/** 읽는 중에 목록이 밀리지 않게, 새 딜은 눌렀을 때 넣는다 */
export function NewDealsPill({ count, onPress }: { count: number; onPress: () => void }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  useEffect(() => {
    if (count > 0) AccessibilityInfo.announceForAccessibility(`새 딜 ${count}개가 올라왔어요`);
  }, [count]);
  if (count === 0) return null;
  return (
    <View pointerEvents="box-none" style={[styles.host, { bottom: insets.bottom + 64 }]}>
      <Animated.View entering={FadeInDown.springify().damping(18)} exiting={FadeOutDown.duration(160)}>
        <Touchable accessibilityLabel={`새 딜 ${count}개 보기`} onPress={() => { haptic.select(); onPress(); }} style={[styles.pill, { backgroundColor: colors.accent }]}>
          <Icon name="arrow.up" size={13} color={colors.onAccent} />
          <Text variant="heading" color="onAccent" tabular>새 딜 {count}개</Text>
        </Touchable>
      </Animated.View>
    </View>
  );
}

export function NewBadge() {
  const colors = useColors();
  return <View style={[styles.badge, { borderColor: colors.accent }]}><Text style={styles.badgeText} color="accent">NEW</Text></View>;
}

const styles = StyleSheet.create({
  live: { width: 7, height: 7 },
  dot: { width: 7, height: 7, borderRadius: 3.5 },
  host: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, paddingHorizontal: 18, borderRadius: 22, shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 6 },
  badge: { borderWidth: 1, borderRadius: radius.sm, paddingHorizontal: 4, paddingVertical: 1 },
  badgeText: { fontSize: 10, lineHeight: 13, fontWeight: '800' },
});
