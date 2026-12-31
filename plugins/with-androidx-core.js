const { withAppBuildGradle } = require('expo/config-plugins');

// O androidx.core 1.18 e 1.19 informam que não há leitor de digital até o Android 10.
// Remover quando as dependências já pedirem a 1.20.0 ou superior.
const version = '1.20.0';

module.exports = (config) =>
  withAppBuildGradle(config, (mod) => {
    const line = `    implementation("androidx.core:core-ktx:${version}")`;
    if (mod.modResults.contents.includes(line)) return mod;
    const contents = mod.modResults.contents.replace(/^dependencies \{$/m, (start) => `${start}\n${line}`);
    if (!contents.includes(line)) throw new Error('with-androidx-core: bloco dependencies não encontrado');
    mod.modResults.contents = contents;
    return mod;
  });
