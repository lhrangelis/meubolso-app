// Gera o APK de teste neste computador, sem enviar o código. Requisitos em docs/qa/build-android.md.
// Uso: npm run build:apk [-- arquiteturas], por exemplo x86_64 para o emulador.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseEnv } from 'node:util';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const tools = process.env.MEUBOLSO_ANDROID ?? 'C:/veste-android';
// Pasta curta e sem acento: o Windows limita caminhos e o NDK falha com acentos.
const copy = process.env.MEUBOLSO_COPIA ?? 'C:/m';
const keys = process.env.MEUBOLSO_CHAVE ?? join(homedir(), 'Documents', 'MeuBolso-chave');
const abis = process.argv[2] ?? 'arm64-v8a,armeabi-v7a';
const started = Date.now();
const tmp = join(tools, 'tmp');
const env = {
  ...process.env, JAVA_HOME: join(tools, 'jdk17'), ANDROID_HOME: join(tools, 'sdk'),
  GRADLE_USER_HOME: join(tools, 'gradle'), TEMP: tmp, TMP: tmp, NODE_ENV: 'production', CI: '1', EXPO_NO_GIT_STATUS: '1',
};
const read = (path) => readFileSync(path, 'utf8');
function stop(message) { throw new Error(message); }
function run(command, cwd, extra = {}) {
  if (spawnSync(command, { cwd, env: { ...env, ...extra }, shell: true, stdio: 'inherit' }).status !== 0) stop('Falhou: ' + command);
}

for (const item of ['jdk17', 'sdk']) if (!existsSync(join(tools, item))) stop('Não encontrei ' + join(tools, item));
for (const item of ['google-services.json', '.env.local']) if (!existsSync(join(root, item))) stop('Falta ' + item + ' na raiz do projeto');
mkdirSync(tmp, { recursive: true });
mkdirSync(copy, { recursive: true });

// Só entram arquivos que o Git conhece ou não ignora, além da configuração do Firebase.
const listed = spawnSync('git', ['ls-files', '-co', '--exclude-standard', '-z'], { cwd: root, encoding: 'utf8' });
if (listed.status !== 0) stop('Não foi possível listar os arquivos do projeto');
for (const folder of ['src', 'plugins', 'assets']) rmSync(join(copy, folder), { recursive: true, force: true });
for (const name of [...listed.stdout.split('\0'), 'google-services.json']) {
  if (!name || /^(docs|tests|supabase\/migrations|\.github)\//.test(name) || !existsSync(join(root, name))) continue;
  mkdirSync(dirname(join(copy, name)), { recursive: true });
  copyFileSync(join(root, name), join(copy, name));
}

const lock = read(join(copy, 'package-lock.json'));
const lockMark = join(copy, 'node_modules', '.meubolso-lock');
if (!existsSync(lockMark) || read(lockMark) !== lock) {
  run('npm ci --no-audit --no-fund', copy, { NODE_ENV: 'development' });
  writeFileSync(lockMark, lock);
}

// O projeto nativo só é refeito quando muda algo além do número da versão.
const { expo } = JSON.parse(read(join(copy, 'app.json')));
const hash = createHash('sha256').update(lock).update(JSON.stringify({ ...expo, version: 0, android: { ...expo.android, versionCode: 0 } }));
for (const folder of ['plugins', 'assets'])
  for (const file of readdirSync(join(copy, folder)).sort())
    if (statSync(join(copy, folder, file)).isFile()) hash.update(file).update(readFileSync(join(copy, folder, file)));
const native = hash.update(read(join(copy, 'google-services.json'))).digest('hex');
const android = join(copy, 'android');
const nativeMark = join(android, '.meubolso-nativo');
if (!existsSync(nativeMark) || read(nativeMark) !== native) {
  run('npx expo prebuild --platform android --no-install --clean', copy);
  writeFileSync(nativeMark, native);
}
const gradle = join(android, 'app', 'build.gradle');
writeFileSync(gradle, read(gradle)
  .replace(/versionCode \d+/, 'versionCode ' + expo.android.versionCode)
  .replace(/versionName "[^"]*"/, `versionName "${expo.version}"`));
const init = join(copy, 'apk.init.gradle');
writeFileSync(init, `allprojects { p -> if (p.path == ':app') p.plugins.withId('com.android.application') {
  p.extensions.getByName('android').externalNativeBuild.cmake.buildStagingDirectory = new File(new URI('${pathToFileURL(join(copy, 'x'))}'))
} }
`);

const local = parseEnv(read(join(root, '.env.local')));
const names = ['EXPO_PUBLIC_SUPABASE_URL', 'EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY'];
for (const name of names) if (!local[name]) stop('Falta ' + name + ' em .env.local');
const values = Object.fromEntries(names.map((name) => [name, local[name]]));
// Sem a chave, o APK sai com a assinatura de desenvolvimento e não atualiza o instalado.
const signed = existsSync(join(keys, 'credentials.json'));
const keyCopy = join(tmp, 'meubolso.jks');
if (signed) {
  const { keystore } = JSON.parse(read(join(keys, 'credentials.json'))).android;
  copyFileSync(join(keys, 'keystore.jks'), keyCopy);
  const prefix = 'ORG_GRADLE_PROJECT_android.injected.signing.';
  values[prefix + 'store.file'] = keyCopy;
  values[prefix + 'store.password'] = keystore.keystorePassword;
  values[prefix + 'key.alias'] = keystore.keyAlias;
  values[prefix + 'key.password'] = keystore.keyPassword ?? keystore.keystorePassword;
}
try {
  run(`.\\gradlew.bat assembleRelease -I "${init}" "-PreactNativeArchitectures=${abis}" --max-workers=4 --console=plain`, android, values);
} finally {
  rmSync(keyCopy, { force: true });
}
const target = join(root, 'builds', `meubolso-${expo.version}-${expo.android.versionCode}${signed ? '' : '-teste'}.apk`);
mkdirSync(dirname(target), { recursive: true });
copyFileSync(join(android, 'app/build/outputs/apk/release/app-release.apk'), target);
console.log(`${target} · ${Math.round(statSync(target).size / 1e6)} MB · ${Math.round((Date.now() - started) / 1000)} s · ${signed ? 'chave do Expo' : 'assinatura de desenvolvimento'}`);
