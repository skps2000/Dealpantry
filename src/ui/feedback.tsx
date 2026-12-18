import { useEffect, useSyncExternalStore } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown, useAnimatedStyle, useSharedValue, withRepeat, withTiming, Easing, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Touchable } from './controls';
import { Text } from './text';
import { GUTTER, radius, space, useColors } from './theme';

interface ToastState { id: number; message: string; undo?: () => void }
let toast: ToastState | null = null;
let nextId = 0;
const listeners = new Set<() => void>();
const setToast = (next: ToastState | null) => {
  toast = next;
  listeners.forEach((listener) => listener());
};

export function showToast(message: string, undo?: () => void) {
  setToast({ id: ++nextId, message, undo });
  AccessibilityInfo.announceForAccessibility(message);
}

export function ToastHost() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const current = useSyncExternalStore((l) => { listeners.add(l); return () => void listeners.delete(l); }, () => toast);
  useEffect(() => {
    if (!current) return;
    const timer = setTimeout(() => toast?.id === current.id && setToast(null), current.undo ? 7000 : 2500);
    return () => clearTimeout(timer);
  }, [current]);
  if (!current) return null;
  return (
    <View pointerEvents="box-none" style={[styles.host, { bottom: insets.bottom + 64 }]}>
      <Animated.View key={current.id} entering={FadeInDown.springify().damping(20)} exiting={FadeOutDown.duration(160)} style={[styles.toast, { backgroundColor: colors.text }]}>
        <Text color="onText" style={{ flex: 1 }}>{current.message}</Text>
        {current.undo && (
          <Touchable hitSlop={12} onPress={() => { current.undo?.(); setToast(null); }} accessibilityLabel="실행 취소">
            <Text variant="heading" color="onText" style={{ textDecorationLine: 'underline' }}>실행 취소</Text>
          </Touchable>
        )}
      </Animated.View>
    </View>
  );
}

export function Empty({ title, message, action }: { title: string; message: string; action?: { title: string; onPress: () => void; loading?: boolean } }) {
  return (
    <View style={styles.empty}>
      <Text variant="title" accessibilityRole="header">{title}</Text>
      <Text color="secondary">{message}</Text>
      {action && <Button {...action} style={{ marginTop: space.lg, alignSelf: 'flex-start', paddingHorizontal: space.xl }} />}
    </View>
  );
}

export function Notice({ message, action }: { message: string; action?: { title: string; onPress: () => void } }) {
  const colors = useColors();
  return (
    <View style={[styles.notice, { backgroundColor: colors.fill }]}>
      <Text variant="caption" style={{ flex: 1 }}>{message}</Text>
      {action && (
        <Touchable onPress={action.onPress} hitSlop={12}><Text variant="label" style={{ textDecorationLine: 'underline' }}>{action.title}</Text></Touchable>
      )}
    </View>
  );
}

export function RowSkeleton({ count = 6 }: { count?: number }) {
  const colors = useColors();
  const reduced = useReducedMotion();
  const opacity = useSharedValue(1);
  useEffect(() => {
    if (!reduced) opacity.set(withRepeat(withTiming(0.45, { duration: 800, easing: Easing.inOut(Easing.quad) }), -1, true));
  }, [opacity, reduced]);
  const style = useAnimatedStyle(() => ({ opacity: opacity.get() }));
  return (
    <Animated.View style={style} accessible accessibilityLabel="불러오는 중">
      {Array.from({ length: count }, (_, i) => (
        <View key={i} style={[styles.skeleton, { borderColor: colors.line }]}>
          {(['30%', '75%', '45%'] as const).map((width, j) => (
            <View key={width} style={{ width, height: j === 2 ? 24 : 14, backgroundColor: colors.fill, borderRadius: radius.sm }} />
          ))}
        </View>
      ))}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  host: { position: 'absolute', left: GUTTER, right: GUTTER },
  toast: { flexDirection: 'row', alignItems: 'center', gap: space.lg, paddingHorizontal: space.lg, paddingVertical: 14, borderRadius: radius.md },
  empty: { paddingHorizontal: GUTTER, paddingVertical: space.xxl, gap: space.sm },
  notice: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginHorizontal: GUTTER, marginVertical: space.sm, paddingHorizontal: space.md, paddingVertical: 10, borderRadius: radius.sm },
  skeleton: { paddingHorizontal: GUTTER, paddingVertical: 18, gap: 10, borderBottomWidth: StyleSheet.hairlineWidth },
});
