// Gera em dist/ a demonstração publicada no GitHub Pages.
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const baseUrl = '/meubolso-app'; // Nome do repositório
const original = readFileSync('app.json', 'utf8');
const config = JSON.parse(original);
config.expo.experiments = { ...config.expo.experiments, baseUrl };

// O subcaminho vale só para este site. O app.json volta ao original no fim.
writeFileSync('app.json', JSON.stringify(config, null, 2));
try {
  execSync('npx expo export --platform web --output-dir dist --clear', {
    stdio: 'inherit',
    // Ignora o .env.local para não incluir o Supabase pessoal no site.
    env: {
      ...process.env,
      EXPO_NO_DOTENV: '1',
      EXPO_PUBLIC_SUPABASE_URL: '',
      EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: '',
    },
  });
} finally {
  writeFileSync('app.json', original);
}

const html = readFileSync('dist/index.html', 'utf8').replace(
  '<html lang="en">',
  '<html lang="pt-BR">',
);
writeFileSync('dist/index.html', html);
// O Pages usa 404.html ao recarregar uma rota interna, como /extrato.
writeFileSync('dist/404.html', html);
// Endereços públicos exigidos pelas lojas respondem sem erro 404.
for (const page of ['privacidade', 'termos']) writeFileSync(`dist/${page}.html`, html);
