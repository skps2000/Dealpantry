import { useRef, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, withSpring } from 'react-native-reanimated';

import { haptic } from './controls';
import { Text } from './text';
import { GUTTER, spring, useColors } from './theme';

interface Props<T extends string> {
  tabs: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}

/** 밑줄이 따라 움직이는 가로 글자 탭 */
export function TextTabs<T extends string>({ tabs, value, onChange }: Props<T>) {
  const colors = useColors();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const [layouts, setLayouts] = useState<Partial<Record<T, { x: number; width: number }>>>({});
  const active = layouts[value];
  const line = useAnimatedStyle(() => ({
    opacity: active ? 1 : 0,
    width: withSpring(active?.width ?? 0, spring),
    transform: [{ translateX: withSpring(active?.x ?? GUTTER, spring) }],
  }));
  return (
    <View style={{ borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.line }}>
      <ScrollView ref={scroll} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.content} accessibilityRole="tablist">
        {tabs.map((tab) => (
          <Pressable
            key={tab.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: tab.value === value }}
            onLayout={({ nativeEvent: { layout } }) => setLayouts((prev) => ({ ...prev, [tab.value]: { x: layout.x, width: layout.width } }))}
            onPress={() => {
              if (tab.value === value) return;
              haptic.select();
              onChange(tab.value);
              scroll.current?.scrollTo({ x: Math.max(0, (layouts[tab.value]?.x ?? 0) - 120) });
            }}
            style={({ pressed }) => [styles.tab, { opacity: pressed ? 0.5 : 1 }]}>
            <Text variant="heading" color={tab.value === value ? 'text' : 'secondary'}>{tab.label}</Text>
          </Pressable>
        ))}
        <Animated.View style={[styles.line, { backgroundColor: colors.accent }, line]} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: GUTTER, gap: 20 },
  tab: { minHeight: 46, justifyContent: 'center' },
  line: { position: 'absolute', left: 0, bottom: 0, height: 2 },
});
