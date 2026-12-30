import { Listener } from '@/features/notifications/alerts';
import { router, Stack, usePathname } from 'expo-router';
import { ThemeProvider, useTheme } from '@/state/theme';
import { View, Text, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Access } from '@/features/auth/access';
import { Icon } from '@/components/ui';
import { Tour, TourProvider } from '@/features/onboarding/tour';

const links = [
  ['/', 'home', 'Início'],
  ['/extrato', 'list', 'Extrato'],
  ['/dashboard', 'chart', 'Dashboard'],
  ['/planejamento', 'target', 'Planejar'],
  ['/contas', 'bank', 'Contas'],
] as const;
export default function Layout() {
  return (
    <ThemeProvider>
      <Navigation />
    </ThemeProvider>
  );
}
function Navigation() {
  const { s, color } = useTheme();

  const path = usePathname();
  return (
    <Access>
      <TourProvider>
      <View style={s.page}>
        <Stack
          screenOptions={{
            headerShown: false,
            animation: 'none',
            contentStyle: { backgroundColor: color.canvas },
          }}
        />
        <Listener />
        <Tour />
        {path !== '/despesa' && (
          <SafeAreaView
            edges={['bottom', 'left', 'right']}
            style={[s.line, { backgroundColor: color.paper }]}
          >
            <View
              style={{
                flexDirection: 'row',
                maxWidth: 580,
                alignSelf: 'center',
                width: '100%',
              }}
            >
              {links.map(([href, icon, title]) => {
                const active = path === href,
                  tint = active ? color.brand : color.soft;
                return (
                  <Pressable
                    accessibilityRole="tab"
                    accessibilityState={{ selected: active }}
                    accessibilityLabel={title}
                    key={href}
                    onPress={() => {
                      if (!active) router.replace(href);
                    }}
                    style={{
                      flex: icon === 'chart' ? 1.3 : 1,
                      paddingTop: 10,
                      paddingBottom: 12,
                      alignItems: 'center',
                      gap: 5,
                    }}
                  >
                    {active && (
                      <View
                        style={{
                          position: 'absolute',
                          top: 0,
                          width: 34,
                          height: 3,
                          borderRadius: 3,
                          backgroundColor: color.brand,
                        }}
                      />
                    )}
                    <Icon name={icon} tint={tint} size={22} />
                    <Text
                      style={{
                        fontSize: 11,
                        color: tint,
                        fontWeight: active ? '700' : '500',
                      }}
                    >
                      {title}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </SafeAreaView>
        )}
      </View>
      </TourProvider>
    </Access>
  );
}
