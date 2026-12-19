import * as Haptics from 'expo-haptics';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View, type PressableProps, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { Text } from './text';
import { radius, space, spring, useColors } from './theme';

export const haptic = {
  select: () => void Haptics.selectionAsync().catch(() => {}),
  success: () => void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}),
  medium: () => void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {}),
};

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** 누르면 살짝 들어가고, 키보드 포커스에는 테두리가 생긴다 */
export function Touchable({ style, onPressIn, onPressOut, onFocus, onBlur, children, ...props }: Omit<PressableProps, 'style' | 'children'> & { style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const colors = useColors();
  const scale = useSharedValue(1);
  const [focused, setFocused] = useState(false);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  return (
    <AnimatedPressable
      accessibilityRole="button"
      {...props}
      onPressIn={(e) => { scale.set(withSpring(0.97, spring)); onPressIn?.(e); }}
      onPressOut={(e) => { scale.set(withSpring(1, spring)); onPressOut?.(e); }}
      onFocus={(e) => { setFocused(true); onFocus?.(e); }}
      onBlur={(e) => { setFocused(false); onBlur?.(e); }}
      style={[style, animated, focused && { outlineWidth: 2, outlineOffset: 2, outlineColor: colors.text, outlineStyle: 'solid' }]}>
      {children}
    </AnimatedPressable>
  );
}

interface ButtonProps {
  title: string;
  onPress: () => void;
  kind?: 'primary' | 'secondary';
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  hint?: string;
}

export function Button({ title, onPress, kind = 'primary', loading = false, disabled = false, style, hint }: ButtonProps) {
  const colors = useColors();
  const primary = kind === 'primary';
  return (
    <Touchable
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityLabel={title}
      accessibilityHint={hint}
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      style={[styles.button, { backgroundColor: primary ? colors.accent : colors.background, borderColor: primary ? colors.accent : colors.line, opacity: disabled ? 0.35 : 1 }, style]}>
      {loading ? <ActivityIndicator color={primary ? colors.onAccent : colors.text} /> : <Text variant="heading" color={primary ? 'onAccent' : 'text'}>{title}</Text>}
    </Touchable>
  );
}

export function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const colors = useColors();
  return (
    <Touchable
      onPress={() => { haptic.select(); onPress(); }}
      accessibilityState={{ selected }}
      hitSlop={6}
      style={[styles.chip, { backgroundColor: selected ? colors.accent : 'transparent', borderColor: selected ? colors.accent : colors.line }]}>
      <Text variant="body" color={selected ? 'onAccent' : 'text'}>{label}</Text>
    </Touchable>
  );
}

export function ChipGroup<T extends string>({ options, value, onChange }: { options: { value: T; label: string }[]; value: T; onChange: (value: T) => void }) {
  return (
    <View style={styles.chips}>
      {options.map((option) => (
        <Chip key={option.value} label={option.label} selected={option.value === value} onPress={() => onChange(option.value)} />
      ))}
    </View>
  );
}

export function Stepper({ label, text, onStep, canDecrease = true }: { label: string; text: string; onStep: (direction: 1 | -1) => void; canDecrease?: boolean }) {
  const colors = useColors();
  const step = (direction: 1 | -1) => {
    if (direction === -1 && !canDecrease) return;
    haptic.select();
    onStep(direction);
  };
  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ text }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => step(e.nativeEvent.actionName === 'increment' ? 1 : -1)}
      style={[styles.stepper, { borderColor: colors.line }]}>
      <Touchable onPress={() => step(-1)} disabled={!canDecrease} style={[styles.step, { opacity: canDecrease ? 1 : 0.25 }]}><Text variant="title">−</Text></Touchable>
      <Text variant="heading" tabular style={styles.stepText}>{text}</Text>
      <Touchable onPress={() => step(1)} style={styles.step}><Text variant="title">+</Text></Touchable>
    </View>
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={{ gap: space.sm }}>
      <Text variant="label" color="secondary">{label}</Text>
      {children}
    </View>
  );
}

export function Input({ style, onFocus, onBlur, ...props }: TextInputProps) {
  const colors = useColors();
  const [focused, setFocused] = useState(false);
  return (
    <TextInput
      placeholderTextColor={colors.secondary}
      selectionColor={colors.text}
      maxFontSizeMultiplier={1.7}
      {...props}
      onFocus={(e) => { setFocused(true); onFocus?.(e); }}
      onBlur={(e) => { setFocused(false); onBlur?.(e); }}
      style={[styles.input, { color: colors.text, backgroundColor: colors.background, borderColor: focused ? colors.text : colors.line }, style]}
    />
  );
}

const styles = StyleSheet.create({
  button: { minHeight: 52, paddingHorizontal: space.lg, paddingVertical: space.md, borderRadius: radius.md, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  chip: { minHeight: 36, paddingHorizontal: 14, paddingVertical: 6, borderRadius: radius.sm, borderWidth: 1, justifyContent: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  stepper: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: radius.md, minHeight: 52 },
  step: { width: 56, minHeight: 50, alignItems: 'center', justifyContent: 'center' },
  stepText: { flex: 1, textAlign: 'center' },
  input: { minHeight: 52, borderWidth: 1, borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: space.md, fontSize: 16, fontWeight: '500' },
});
