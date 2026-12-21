import { color } from '../ui';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { LedgerProvider } from '../state/ledger';

export default function Layout() {
  return (
    <LedgerProvider>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: color.canvas },
        }}
      />
    </LedgerProvider>
  );
}
