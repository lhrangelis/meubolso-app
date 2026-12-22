const light = {
  canvas: '#F7F8FA',
  paper: '#FFFFFF',
  ink: '#17212B',
  soft: '#596779',
  brand: '#087F68',
  dark: '#056551',
  mint: '#E0F4EC',
  line: '#E3E8EB',
  expense: '#B8383B',
  income: '#16803C',
  paleRed: '#FDEDED',
  fieldBorder: '#B7C4CE',
  track: '#EDF0F3',
  warning: '#955500',
  onBrand: '#FFFFFF',
  veil: '#FFFFFFBA',
  overlay: '#17212B88',
  ribbon: '#91DDC8',
  coral: '#D96760',
};

const dark: typeof light = {
  canvas: '#0D151B',
  paper: '#16232B',
  ink: '#F0F6F7',
  soft: '#B0C0CA',
  brand: '#60DBB9',
  dark: '#8BE8CD',
  mint: '#193C37',
  line: '#30434D',
  expense: '#FF9396',
  income: '#77DFA0',
  paleRed: '#482A32',
  fieldBorder: '#526A77',
  track: '#30434D',
  warning: '#FFC674',
  onBrand: '#09251D',
  veil: '#0D151BC9',
  overlay: '#03080EB3',
  ribbon: '#28534D',
  coral: '#FF8A82',
};
export const palettes = { light, dark };
export type Mode = keyof typeof palettes;
export function readMode(value: string | null): Mode {
  return value === 'dark' ? 'dark' : 'light';
}
// Os valores persistidos continuam os mesmos nos dois temas.
const accents: Record<string, string> = {
  '#145949': '#87E3C8',
  '#325BBA': '#94BAFF',
  '#B24435': '#FFA596',
  '#8246AE': '#D3A5FF',
  '#996000': '#FFD08A',
};
export function accentFor(value: string, mode: Mode) {
  if (!value || mode === 'light') return value;
  if (Object.hasOwn(accents, value)) return accents[value];
  if (!/^#[a-f0-9]{6}$/i.test(value)) return dark.brand;
  return (
    '#' +
    [1, 3, 5]
      .map((i) =>
        Math.round(parseInt(value.slice(i, i + 2), 16) * 0.65 + 255 * 0.35)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  );
}
