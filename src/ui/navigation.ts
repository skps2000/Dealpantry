import { Platform } from 'react-native';

import { useColors } from './theme';

/** 세 탭이 함께 쓰는 큰 제목 헤더 */
export function useLargeHeader() {
  const colors = useColors();
  return {
    headerLargeTitleEnabled: true,
    headerLargeTitleShadowVisible: false,
    headerShadowVisible: false,
    headerTintColor: colors.text,
    // iOS 26은 큰 제목을 스크롤 영역 안에 그린다. 헤더에 배경색을 주면 제목이 가려진다
    ...(Platform.OS === 'ios'
      ? { headerTransparent: true, headerLargeStyle: { backgroundColor: 'transparent' } }
      : { headerStyle: { backgroundColor: colors.background } }),
    headerTitleStyle: { fontWeight: '600' as const, color: colors.text },
    headerLargeTitleStyle: { fontWeight: '700' as const, color: colors.text },
    contentStyle: { backgroundColor: colors.background },
  };
}

export function useSheetOptions(detents: number[]) {
  const colors = useColors();
  return {
    presentation: Platform.OS === 'ios' ? ('formSheet' as const) : ('modal' as const),
    headerShown: false,
    sheetAllowedDetents: detents,
    sheetGrabberVisible: true,
    contentStyle: { backgroundColor: colors.sheet },
  };
}
