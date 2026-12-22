import test from 'node:test';
import assert from 'node:assert/strict';
import { palettes, readMode, accentFor } from '../src/domain/theme.ts';

function luminance(hex) {
  const channels = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
}
function contrast(fg, bg) {
  const a = luminance(fg),
    b = luminance(bg);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}
test('a preferência reconhece os temas e preserva o claro como padrão', () => {
  assert.equal(readMode(null), 'light');
  assert.equal(readMode('invalid'), 'light');
  for (const mode of Object.keys(palettes)) assert.equal(readMode(mode), mode);
});
for (const [mode, c] of Object.entries(palettes)) {
  test('contraste de textos, botões e avisos no modo ' + mode, () => {
    for (const surface of [c.canvas, c.paper]) {
      for (const ink of [c.ink, c.soft, c.dark, c.income, c.expense, c.warning])
        assert.ok(contrast(ink, surface) >= 4.5, ink + ' em ' + surface);
    }
    for (const [text, bg] of [
      [c.onBrand, c.brand],
      [c.onBrand, c.dark],
      [c.dark, c.mint],
      [c.expense, c.paleRed],
    ])
      assert.ok(contrast(text, bg) >= 4.5, text + ' em ' + bg);
  });
  test('cores personalizadas continuam distinguíveis no modo ' + mode, () => {
    for (const tint of [
      '#145949',
      '#325BBA',
      '#B24435',
      '#8246AE',
      '#996000',
    ]) {
      const accent = accentFor(tint, mode);
      if (mode === 'light') assert.equal(accent, tint);
      assert.ok(contrast(accent, c.paper) >= 3);
      assert.ok(contrast(accent, c.mint) >= 3);
    }
  });
}
