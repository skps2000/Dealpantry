import { Stack } from 'expo-router';

import { useLargeHeader } from '@/ui/navigation';

export default function Layout() {
  return (
    <Stack screenOptions={useLargeHeader()}>
      <Stack.Screen name="index" options={{ title: '담은 상품' }} />
    </Stack>
  );
}
