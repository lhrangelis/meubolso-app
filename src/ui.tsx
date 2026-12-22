import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import type { Category } from './domain/ledger';

export const color = {
  canvas: '#F7F8FA',
  paper: '#FFFFFF',
  ink: '#17212B',
  soft: '#596779',
  brand: '#087F68',
  dark: '#056551',
  mint: '#E0F4EC',
  line: '#E3E8EB',
  expense: '#C24141',
  income: '#16803C',
  paleRed: '#FDEDED',
};

const paths = {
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
  tint = color.ink,
  size = 21,
}: {
  name: keyof typeof paths;
  tint?: string;
  size?: number;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d={paths[name]}
        fill="none"
        stroke={tint}
        strokeWidth={1.9}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
export function Brand({ badge = 'Demonstração' }: { badge?: string }) {
  return (
    <View style={s.spread}>
      <View style={[s.row, { gap: 9 }]}>
        <Svg width={34} height={34} viewBox="0 0 34 34">
          <Path
            fill={color.brand}
            d="M2 14Q2 10 6 8L30 0V8L2 18ZM2 21L25 13V21L2 29Z"
          />
          <Path fill="#56C6A3" d="M2 32L17 27V34H2Z" />
        </Svg>
        <Text style={[s.title, { fontSize: 24 }]}>MeuBolso</Text>
      </View>
      <Text style={s.badge}>{badge}</Text>
    </View>
  );
}
export const categories: Record<
  Category,
  { name: keyof typeof paths; bg: string; fg: string }
> = {
  Alimentação: { name: 'food', bg: '#FCEDDE', fg: '#974D1F' },
  Transporte: { name: 'bus', bg: '#E8EFFF', fg: '#3559A4' },
  Compras: { name: 'bag', bg: '#F1EAFB', fg: '#795299' },
  Moradia: { name: 'home', bg: '#DEF4EE', fg: '#087F68' },
  Lazer: { name: 'star', bg: '#FFF1DC', fg: '#95611A' },
  Outros: { name: 'other', bg: '#EDF0F4', fg: color.soft },
};
export function categoryStyle(name: string) {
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
      <Icon name={plus ? 'plus' : 'check'} tint="white" />
      <Text style={[s.body, { color: 'white', fontWeight: '700' }]}>
        {label}
      </Text>
    </Pressable>
  );
}
export const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.canvas },
  wrap: {
    width: '100%',
    maxWidth: 580,
    alignSelf: 'center',
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 36,
    gap: 20,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  spread: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
  },
  title: {
    fontSize: 21,
    fontWeight: '700',
    letterSpacing: -0.65,
    color: color.ink,
  },
  body: {
    fontSize: 16,
    fontWeight: '600',
    color: color.ink,
    letterSpacing: -0.2,
  },
  muted: { fontSize: 14, color: color.soft, lineHeight: 20 },
  badge: {
    fontSize: 12,
    fontWeight: '600',
    color: color.dark,
    backgroundColor: color.mint,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    overflow: 'hidden',
  },
  card: {
    backgroundColor: color.paper,
    borderRadius: 16,
    borderColor: color.line,
    borderWidth: 1,
    overflow: 'hidden',
  },
  square: {
    height: 42,
    width: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: color.mint,
  },
  amount: {
    fontVariant: ['tabular-nums'],
    fontWeight: '700',
    letterSpacing: -0.4,
    color: color.ink,
    fontSize: 16,
  },
  action: {
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
    minHeight: 54,
    padding: 14,
    backgroundColor: color.brand,
    borderRadius: 12,
  },
  field: {
    backgroundColor: color.paper,
    color: color.ink,
    padding: 16,
    fontSize: 16,
    borderRadius: 12,
    borderColor: '#CDD5DB',
    borderWidth: 1,
  },
  line: { borderTopWidth: 1, borderColor: color.line },
  label: { fontSize: 14, fontWeight: '600', color: color.ink },
});
