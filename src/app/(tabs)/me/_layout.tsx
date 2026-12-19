import { Stack } from 'expo-router';

import { useLargeHeader } from '@/ui/navigation';

export default function Layout() {
  return (
    <Stack screenOptions={useLargeHeader()}>
      <Stack.Screen name="index" options={{ title: '마이' }} />
      <Stack.Screen name="settings" options={{ title: '설정', headerLargeTitleEnabled: false }} />
    </Stack>
  );
}
