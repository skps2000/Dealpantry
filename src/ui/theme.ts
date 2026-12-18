import { useColorScheme } from 'react-native';

const light = {
  background: '#FFFFFF',
  sheet: '#FFFFFF',
  fill: '#F6F6F6',
  pressed: '#EDEDED',
  line: '#EBEBEB',
  text: '#000000',
  secondary: '#6E6E6E',
  onText: '#FFFFFF',
  /** "평소보다 쌈"에만 쓴다 */
  deal: '#D6001C',
  warning: '#9A4B00',
};

const dark: typeof light = {
  background: '#000000',
  sheet: '#161616',
  fill: '#1F1F1F',
  pressed: '#2A2A2A',
  line: '#2C2C2C',
  text: '#FFFFFF',
  secondary: '#A6A6A6',
  onText: '#000000',
  deal: '#FF5C6C',
  warning: '#FFB35C',
};

export type Colors = typeof light;
export const useColors = (): Colors => (useColorScheme() === 'dark' ? dark : light);

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 40 } as const;
export const radius = { sm: 4, md: 6 } as const;
export const GUTTER = 16;
/** 시트 손잡이 아래 여백 */
export const SHEET_TOP = 32;
export const spring = { damping: 22, stiffness: 260, mass: 0.8 } as const;
