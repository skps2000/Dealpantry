import { Stack } from 'expo-router';

import { useLargeHeader } from '@/ui/navigation';

export default function Layout() {
  return (
    <Stack screenOptions={useLargeHeader()}>
      <Stack.Screen name="index" options={{ title: '딜팬트리' }} />
    </Stack>
  );
}
