import { Image, Pressable, Text, View, type ImageSourcePropType } from 'react-native';
import { useTheme } from '@/state/theme';
import { Icon } from './ui';

// Open Finance Brasil via logos-bancos-br 0.8.7 (arquivos por ISPB).
const logos = new Map<string, ImageSourcePropType>([
  ['Nubank', require('../../assets/banks/18236120.png')],
  ['Itaú', require('../../assets/banks/60701190.png')],
  ['Inter', require('../../assets/banks/00416968.png')],
  ['Bradesco', require('../../assets/banks/60746948.png')],
  ['Santander', require('../../assets/banks/90400888.png')],
  ['Caixa', require('../../assets/banks/00360305.png')],
  ['Banco do Brasil', require('../../assets/banks/00000000.png')],
  ['C6 Bank', require('../../assets/banks/31872495.png')],
  ['Mercado Pago', require('../../assets/banks/10573521.png')],
  ['PicPay', require('../../assets/banks/22896431.png')],
  ['PagBank', require('../../assets/banks/08561701.png')],
  ['BTG Pactual', require('../../assets/banks/30306294.png')],
  ['Sicoob', require('../../assets/banks/02038232.png')],
  ['Sicredi', require('../../assets/banks/01181521.png')],
  ['Safra', require('../../assets/banks/58160789.png')],
]);

const institutions = [...logos.keys(), 'Outra'];
export const hasLogo = (name?: string) => logos.has(name ?? '');

export function BankLogo({ name, size = 42 }: { name: string; size?: number }) {
  const { color } = useTheme();
  const source = logos.get(name);
  const shape = { width: size, height: size, borderRadius: size * 0.28 };
  return source ? (
    <Image accessible={false} source={source} resizeMode="contain"
      style={[shape, { backgroundColor: '#fff' }]} />
  ) : (
    <View style={[shape, { backgroundColor: color.mint, alignItems: 'center', justifyContent: 'center' }]}>
      <Icon name="bank" tint={color.dark} size={size * 0.6} />
    </View>
  );
}

export function BankChoices({ items = institutions, value, change, disabled = false }: {
  items?: string[];
  disabled?: boolean;
  value: string;
  change: (name: string) => void;
}) {
  const { s, color } = useTheme();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {items.map((name) => {
        const selected = name === value;
        return (
          <Pressable
            key={name}
            accessibilityRole="radio"
            accessibilityLabel={name}
            disabled={disabled}
            accessibilityState={{ checked: selected, disabled }}
            onPress={() => change(name)}
            style={({ pressed }) => [
              s.row,
              {
                flexBasis: '47%', flexGrow: 1, minWidth: 128, gap: 7, padding: 8, borderRadius: 12,
                borderWidth: 1, borderColor: selected ? color.brand : color.line,
                backgroundColor: selected || pressed ? color.mint : color.paper,
              },
            ]}
          >
            <View>
              <BankLogo name={name} size={32} />
              {selected && (
                <View style={{
                  position: 'absolute', right: -4, bottom: -4, padding: 2,
                  borderRadius: 10, backgroundColor: color.brand,
                }}>
                  <Icon name="check" size={13} tint={color.onBrand} />
                </View>
              )}
            </View>
            <Text style={[s.body, { fontSize: 14, flex: 1, color: selected ? color.dark : color.ink }]}>
              {name}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
