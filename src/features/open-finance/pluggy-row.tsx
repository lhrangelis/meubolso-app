import { Pressable, Text, View } from 'react-native';
import { useTheme } from '@/state/theme';
import { Icon } from '@/components/ui';

export function PluggyRow({ label, icon, press, disabled = false, expanded, primary = false }: {
  label: string;
  icon: 'bank' | 'list' | 'swap' | 'reset' | 'other';
  press: () => void;
  disabled?: boolean;
  expanded?: boolean;
  primary?: boolean;
}) {
  const { s, color } = useTheme();
  const tint = primary ? color.onBrand : color.dark;
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled, expanded }}
      disabled={disabled} onPress={press}
      style={({ pressed }) => [
        s.row,
        { minHeight: 50, gap: 10, paddingVertical: 10, borderRadius: 12 },
        primary && { backgroundColor: color.brand, paddingHorizontal: 14 },
        { opacity: disabled ? 0.55 : pressed ? 0.75 : 1 },
      ]}>
      <Icon name={icon} tint={tint} size={19} />
      <Text style={[s.body, { flex: 1, color: primary ? tint : color.ink }]}>{label}</Text>
      <View style={{ transform: [{ rotate: expanded ? '90deg' : '0deg' }] }}>
        <Icon name="right" tint={tint} size={16} />
      </View>
    </Pressable>
  );
}
