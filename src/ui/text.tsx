import { Text as RNText, type TextProps, type TextStyle } from 'react-native';

import { useColors, type Colors } from './theme';

const variants = {
  hero: { fontSize: 34, lineHeight: 41, fontWeight: '700', letterSpacing: -1 },
  price: { fontSize: 18, lineHeight: 24, fontWeight: '700', letterSpacing: -0.4 },
  title: { fontSize: 19, lineHeight: 26, fontWeight: '700', letterSpacing: -0.4 },
  heading: { fontSize: 16, lineHeight: 22, fontWeight: '600', letterSpacing: -0.3 },
  body: { fontSize: 15, lineHeight: 21, fontWeight: '400', letterSpacing: -0.2 },
  caption: { fontSize: 13, lineHeight: 18, fontWeight: '400', letterSpacing: -0.1 },
  label: { fontSize: 12, lineHeight: 16, fontWeight: '600', letterSpacing: -0.1 },
} satisfies Record<string, TextStyle>;

interface Props extends TextProps {
  variant?: keyof typeof variants;
  color?: keyof Colors;
  tabular?: boolean;
}

export function Text({ variant = 'body', color = 'text', tabular, style, ...props }: Props) {
  const colors = useColors();
  return (
    <RNText
      maxFontSizeMultiplier={variant === 'hero' ? 1.3 : 1.7}
      {...props}
      style={[variants[variant], { color: colors[color] }, tabular && { fontVariant: ['tabular-nums'] }, style]}
    />
  );
}
