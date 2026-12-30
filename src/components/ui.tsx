import { ActivityIndicator, Pressable, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import type { Category } from '@/domain/ledger';

import { useTheme } from '@/state/theme';
const paths = {
  bell: 'M18 9a6 6 0 0 0-12 0c0 7-3 7-3 8h18c0-1-3-1-3-8M10 21a3 3 0 0 0 4 0',
  moon: 'M20.5 14.3A9 9 0 0 1 9.7 3.5a9 9 0 1 0 10.8 10.8Z',
  sun: 'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 1v2m0 18v2M1 12h2m18 0h2M4.2 4.2l1.5 1.5m12.6 12.6 1.5 1.5M4.2 19.8l1.5-1.5M18.3 5.7l1.5-1.5',
  home: 'M3 10L12 3L21 10V21H15V14H9V21H3Z',
  list: 'M8 5H21M8 12H21M8 19H21M3 5h.2M3 12h.2M3 19h.2',
  chart: 'M4 20V10H8V20ZM10 20V4H14V20ZM16 20V13H20V20Z',
  target:
    'M21 12a9 9 0 1 1-18 0a9 9 0 1 1 18 0M17 12a5 5 0 1 1-10 0a5 5 0 1 1 10 0M12 12h.1',
  swap: 'M3 7H21L17 3M21 17H3L7 21',
  in: 'M19 5L5 19H18M5 19V6',
  left: 'M15 5L8 12L15 19',
  right: 'M9 5L16 12L9 19',
  star: 'M12 2L15 9L22 10L17 15L18 22L12 18L6 22L7 15L2 10L9 9Z',

  plus: 'M12 5v14M5 12h14',
  back: 'M20 12H4m7-7-7 7 7 7',
  bank: 'M2 9 12 3 22 9H2ZM5 12v6m7-6v6m7-6v6M3 21h18',
  eye: 'M2 12Q12 -3 22 12Q12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  hidden: 'M3 3l18 18M3 10l-1 2q6 9 14 6m-8-12q8-3 14 6l-2 3',
  food: 'M4 3v6q0 3 3 3t3-3V3M7 3v18M19 21V3q-5 3-5 11h5',
  bus: 'M5 17V6Q5 3 12 3T19 6V17H5ZM5 11h14M8 14h.2M16 14h.2M7 17l-2 4M17 17l2 4',
  bag: 'M4 8h16l1 13H3L4 8ZM8 10V6a4 4 0 0 1 8 0v4',
  other: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  check: 'M4 12l5 5L20 6',
  out: 'M5 19 19 5M6 5h13v13',
  reset: 'M4 4v6h6M4 10a8 8 0 1 1 1 7',
};
export function Icon({
  name,
  tint,
  size = 21,
}: {
  name: keyof typeof paths;
  tint?: string;
  size?: number;
}) {
  const { color } = useTheme();

  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d={paths[name]}
        fill="none"
        stroke={tint ?? color.ink}
        strokeWidth={1.9}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
function BrandMark({ size }: { size: number }) {
  const { color } = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 34 34">
      <Path
        fill={color.brand}
        d="M2 14Q2 10 6 8L30 0V8L2 18ZM2 21L25 13V21L2 29Z"
      />
      <Path fill="#56C6A3" d="M2 32L17 27V34H2Z" />
    </Svg>
  );
}

export function LoadingScreen() {
  const { s, color } = useTheme();
  return (
    <View style={[s.page, { alignItems: 'center', justifyContent: 'center', gap: 16 }]}>
      <BrandMark size={84} />
      <Text style={[s.title, { fontSize: 34, letterSpacing: -1.2 }]}>MeuBolso</Text>
      <ActivityIndicator
        style={{ marginTop: 12 }}
        color={color.brand}
        accessibilityLabel="Carregando MeuBolso"
      />
    </View>
  );
}

export function Brand({ badge = 'Demonstração', children }: { badge?: string; children?: React.ReactNode }) {
  const { s, color, mode, toggle } = useTheme();
  const { width, fontScale } = useWindowDimensions();
  const compact = width / fontScale < 370;
  const tight = compact || (!!children && width / fontScale < 410);
  const status =
    tight && badge === 'Demonstração'
      ? 'Demo'
      : compact && badge === 'Acesso pessoal'
        ? 'Acesso'
        : badge;

  return (
    <View style={[s.spread, { flexWrap: fontScale > 1.2 ? 'wrap' : 'nowrap' }]}>
      <View style={[s.row, { gap: 9 }]}>
        <BrandMark size={34} />
        <Text style={[s.title, { fontSize: compact ? 21 : 24 }]}>MeuBolso</Text>
      </View>
      <View style={[s.row, { gap: 8, flexShrink: 1 }]}>
        {(!children || !compact) && <Text
          accessibilityLabel={badge}
          style={[
            s.badge,
            { flexShrink: 1, textAlign: 'center', paddingHorizontal: 7 },
          ]}
        >
          {status}
        </Text>}
        {children}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            mode === 'dark' ? 'Ativar modo claro' : 'Ativar modo escuro'
          }
          onPress={toggle}
          style={({ pressed }) => [
            s.square,
            {
              borderRadius: 22,
              backgroundColor: pressed ? color.mint : color.paper,
              borderColor: color.line,
              borderWidth: 1,
              width: 44,
              height: 44,
            },
          ]}
        >
          <Icon
            name={mode === 'dark' ? 'sun' : 'moon'}
            tint={color.dark}
            size={21}
          />
        </Pressable>
      </View>
    </View>
  );
}
const categories: Record<
  Category,
  { name: keyof typeof paths; bg: string; fg: string }
> = {
  Alimentação: { name: 'food', bg: '#FCEDDE', fg: '#974D1F' },
  Transporte: { name: 'bus', bg: '#E8EFFF', fg: '#3559A4' },
  Compras: { name: 'bag', bg: '#F1EAFB', fg: '#795299' },
  Moradia: { name: 'home', bg: '#DEF4EE', fg: '#087F68' },
  Lazer: { name: 'star', bg: '#FFF1DC', fg: '#95611A' },
  Outros: { name: 'other', bg: '#EDF0F4', fg: '#596779' },
};
export function categoryStyle(
  name: string,
  color: ReturnType<typeof useTheme>['color'],
  mode: 'light' | 'dark',
) {
  if (mode === 'dark') {
    const data = Object.hasOwn(categories, name)
      ? categories[name]
      : categories.Outros;
    const shades: Record<string, [string, string]> = {
      food: ['#412F23', '#FFB982'],
      bus: ['#213651', '#9EC1FF'],
      bag: ['#392D4F', '#D9B3FF'],
      star: ['#43351F', '#FFD080'],
      home: [color.mint, color.dark],
      other: [color.line, color.soft],
    };
    const [bg, fg] = shades[data.name];
    return { name: data.name, bg, fg };
  }
  return Object.hasOwn(categories, name)
    ? categories[name]
    : { name: 'other' as const, bg: color.mint, fg: color.dark };
}
export function Action({
  label,
  press,
  plus = false,
  disabled = false,
}: {
  label: string;
  press: () => void;
  plus?: boolean;
  disabled?: boolean;
}) {
  const { s, color } = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      accessibilityState={{ disabled }}
      onPress={press}
      style={({ pressed }) => [
        s.action,
        disabled && { backgroundColor: color.soft },
        pressed && { backgroundColor: color.dark },
      ]}
    >
      <Icon name={plus ? 'plus' : 'check'} tint={color.onBrand} />
      <Text style={[s.body, { color: color.onBrand, fontWeight: '700' }]}>
        {label}
      </Text>
    </Pressable>
  );
}
