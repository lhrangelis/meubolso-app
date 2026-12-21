import { Pressable, StyleSheet, Text } from 'react-native';
import Svg, { Path } from 'react-native-svg';

const icons = {
  plus: 'M12 5v14M5 12h14',
  out: 'M5 19 19 5M6 5h13v13',
  bank: 'M2 9 12 3 22 9H2ZM5 12v6m7-6v6m7-6v6M3 21h18',
  back: 'M20 12H4m7-7-7 7 7 7',
  eye: 'M2 12Q12 -3 22 12Q12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  hidden: 'M3 3l18 18M3 10l-1 2q6 9 14 6m-8-12q8-3 14 6l-2 3',
};

export function Icon({
  name,
  color = '#15584B',
}: {
  name: keyof typeof icons;
  color?: string;
}) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24">
      <Path
        d={icons[name]}
        fill="none"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function Action({
  label,
  press,
  plus = false,
}: {
  label: string;
  press: () => void;
  plus?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={press}
      style={({ pressed }) => [s.action, { opacity: pressed ? 0.7 : 1 }]}
    >
      {plus && <Icon name="plus" color="#133D35" />}
      <Text style={{ fontSize: 17, fontWeight: '700', color: '#133D35' }}>
        {label}
      </Text>
    </Pressable>
  );
}

export const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F7F8F4' },
  wrap: {
    width: '100%',
    maxWidth: 540,
    alignSelf: 'center',
    padding: 20,
    gap: 22,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  spread: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: '#152F2B',
    letterSpacing: -0.6,
  },
  body: { fontSize: 16, fontWeight: '600', color: '#152F2B' },
  muted: { fontSize: 14, color: '#566863', lineHeight: 21 },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 17,
    backgroundColor: '#B6EF99',
    borderRadius: 16,
  },
  field: {
    padding: 16,
    fontSize: 18,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#CED8D1',
    color: '#143D35',
    backgroundColor: 'white',
  },
});
