import type { ErrorBoundaryProps } from 'expo-router';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Empty } from './feedback';
import { useColors } from './theme';

export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  const colors = useColors();
  console.error(error);
  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <SafeAreaView>
        <Empty title="화면을 열지 못했어요" message="창고에 저장한 내용은 그대로 남아 있어요." action={{ title: '다시 열기', onPress: () => void retry() }} />
      </SafeAreaView>
    </View>
  );
}
