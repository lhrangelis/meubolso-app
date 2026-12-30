import { createContext, useContext, useState, type ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import { router, usePathname, type Href } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '@/state/theme';
import { LinkText } from '@/components/shared';
import { useLedger } from '@/state/ledger';

const steps: { path: string; href: Href; title: string; text: string }[] = [
  {
    path: '/',
    href: '/',
    title: 'Quanto posso gastar hoje?',
    text: 'O Início desconta contas, faturas e metas do saldo e mostra um valor por dia.',
  },
  {
    path: '/despesa',
    href: { pathname: '/despesa', params: { simulate: '1', example: '1' } },
    title: 'E se eu comprar?',
    text: 'Este exemplo divide R$ 450 em três parcelas. Veja o saldo mês a mês, sem salvar nada.',
  },
  {
    path: '/dashboard',
    href: '/dashboard',
    title: 'Para onde foi o dinheiro?',
    text: 'Compare meses e categorias. Em Análises, há relatório anual e PDF.',
  },
  {
    path: '/planejamento',
    href: '/planejamento',
    title: 'Limites e metas',
    text: 'Defina um teto por categoria e acompanhe o quanto falta para cada meta.',
  },
];
// null: fechado. -1: convite.
const TourContext = createContext<{
  step: number | null;
  go: (step: number | null) => void;
} | null>(null);
export function TourProvider({ children }: { children: ReactNode }) {
  const { privateMode, hidden, hide } = useLedger();
  const [step, move] = useState<number | null>(privateMode ? null : -1);
  function go(next: number | null) {
    move(next);
    if (next === null) return;
    if (hidden) hide(false);
    router.replace(steps[next].href);
  }
  return (
    <TourContext.Provider value={{ step, go }}>{children}</TourContext.Provider>
  );
}
export function useTour() {
  const context = useContext(TourContext);
  if (!context) throw Error('TourProvider ausente');
  return context;
}
export function Tour() {
  const { s, color } = useTheme();
  const { step, go } = useTour();
  const path = usePathname();
  if (step === null) return null;
  const item = steps[step];
  const away = !!item && path !== item.path;
  const last = step === steps.length - 1;
  return (
    <SafeAreaView
      edges={path === '/despesa' ? ['bottom', 'left', 'right'] : ['left', 'right']}
      style={[s.line, { backgroundColor: color.mint }]}
    >
      <View
        accessibilityLiveRegion="polite"
        style={{
          width: '100%',
          maxWidth: 580,
          alignSelf: 'center',
          paddingHorizontal: 20,
          paddingVertical: 12,
          gap: 6,
        }}
      >
        <View style={s.spread}>
          <Text style={[s.body, { flexShrink: 1 }]}>
            {item ? item.title : 'Conheça o MeuBolso em 4 passos'}
          </Text>
          {item && (
            <Text style={s.muted}>
              {step + 1} de {steps.length}
            </Text>
          )}
        </View>
        {item && <Text style={s.muted}>{item.text}</Text>}
        <View style={s.spread}>
          <LinkText
            label={item ? 'Fechar tour' : 'Agora não'}
            press={() => go(null)}
          />
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              if (away) go(step);
              else if (last) {
                go(null);
                router.replace('/');
              } else go(step + 1);
            }}
            style={({ pressed }) => [
              s.action,
              { minHeight: 44, paddingVertical: 8, paddingHorizontal: 20 },
              pressed && { backgroundColor: color.dark },
            ]}
          >
            <Text style={[s.label, { color: color.onBrand }]}>
              {!item
                ? 'Começar'
                : away
                  ? 'Voltar ao tour'
                  : last
                    ? 'Concluir'
                    : 'Próximo'}
            </Text>
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}
