import { stopAlerts } from '@/features/notifications/alerts';
import type { ExitReason } from '@/domain/notificationSetup';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { AppState, BackHandler, Text, TextInput, View, Pressable } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { addEventListener, getInitialURL } from 'expo-linking';
import { usePathname } from 'expo-router';
import { Legal, LegalLinks } from '@/features/legal/legal';
import { legalDoc } from '@/domain/legal';
import { signInWithGoogle } from '@/backend/google';
import { emailBlocked, finishRecovery, firstUse, sendRecovery, signUp } from '@/backend/email';
import { readEmailReturn } from '@/domain/email-link';
import {
  client,
  remember,
  restore,
  mobile,
  enrolled,
  unlock,
  webReturn,
} from '@/backend/client';
import { AccountContext, forgetDevice } from '@/backend/account';
import { startInactivityTimer } from '@/backend/inactivity';
import { LedgerProvider } from '@/state/ledger';
import { Page, Card, ErrorText, LinkText } from '@/components/shared';
import { useTheme } from '@/state/theme';
import { Brand, Icon, LoadingScreen } from '@/components/ui';
import type { Session } from '@supabase/supabase-js';

function Button({
  label,
  press,
  disabled = false,
}: {
  label: string;
  press: () => void;
  disabled?: boolean;
}) {
  const { s, color } = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={press}
      style={[s.action, disabled && { opacity: 0.6 }]}
    >
      <Text style={[s.body, { color: color.onBrand }]}>{label}</Text>
    </Pressable>
  );
}
// Apresentação exibida quando o app não tem um Supabase configurado, como no site.
const highlights = [
  ['home', 'Quanto dá para gastar por dia', 'Já desconta contas, faturas e metas.'],
  ['bag', 'Simule antes de comprar', 'Veja o efeito das parcelas nos próximos meses.'],
  ['target', 'Limites e metas', 'Acompanhe o orçamento de cada categoria.'],
] as const;
const expired =
  'Este link expirou ou já foi usado. Entre com sua senha ou solicite um novo em Esqueci a senha.';
const confirmed = 'E-mail confirmado. Entre com sua senha.';
function SignIn({
  demo,
  sessionNotice,
  welcome,
  enter,
  recovery,
  cancel,
}: {
  demo: () => void;
  sessionNotice: string;
  welcome: string;
  enter: (s: Session) => Promise<void>;
  recovery: boolean;
  cancel: () => void;
}) {
  const { s, color, mode } = useTheme();

  const [email, setEmail] = useState(''),
    [password, setPassword] = useState('');
  const [visible, reveal] = useState(false);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') reveal(false);
    });
    return () => sub.remove();
  }, []);
  const [step, select] = useState<'login' | 'create' | 'forgot'>('login');
  const [busy, wait] = useState(false),
    [message, show] = useState(''),
    [info, notify] = useState(welcome);
  const path = usePathname();
  const [doc, read] = useState(recovery ? null : legalDoc(path));
  useEffect(() => {
    if (!doc || !mobile) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      read(null);
      return true;
    });
    return () => sub.remove();
  }, [doc]);
  const create = step === 'create',
    forgot = step === 'forgot';
  function change(next: typeof step) {
    reveal(false);
    select(next);
    setPassword('');
    show('');
    notify('');
  }
  async function google() {
    if (busy) return;
    reveal(false);
    wait(true);
    show('');
    notify('');
    try {
      const result = await signInWithGoogle();
      if (typeof result === 'string') show(result);
      else if (result) await enter(result);
    } catch (error) {
      show(
        error instanceof Error && 'code' in error && error.code === 'ERR_WEB_BROWSER_BLOCKED'
          ? 'Permita janelas pop-up para entrar com o Google.'
          : 'Não foi possível entrar com o Google. Tente novamente.',
      );
    } finally {
      wait(false);
    }
  }
  async function submit() {
    if (busy || !client) return;
    const address = email.trim().toLowerCase();
    if (!recovery && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address))
      return show('Confira o endereço de e-mail.');
    if (
      !forgot &&
      (!password || ((create || recovery) && password.length < 12))
    )
      return show('Use uma senha com pelo menos 12 caracteres.');
    const blocked = (create || forgot) && emailBlocked();
    if (blocked) return show(blocked);
    reveal(false);
    wait(true);
    show('');
    notify('');
    try {
      if (recovery) {
        const { error } = await client.auth.updateUser({ password });
        if (error) throw error;
        await cancel();
      } else if (forgot) {
        await sendRecovery(address);
        change('login');
        notify(
          'Se houver uma conta, abra o link recebido por e-mail ' +
            (mobile ? 'neste celular' : 'neste navegador') +
            ' para escolher uma nova senha.',
        );
      } else {
        let session: Session | null;
        if (create) session = await signUp(address, password);
        else {
          const { data, error } = await client.auth.signInWithPassword({ email: address, password });
          if (error) throw error;
          session = data.session;
        }
        if (session) await enter(session);
        else {
          change('login');
          notify(
            'Abra o link de confirmação recebido por e-mail ' +
              (mobile ? 'neste celular' : 'neste navegador') +
              '. Depois entre com sua senha.',
          );
        }
      }
    } catch {
      show(
        create || forgot
          ? 'Não foi possível enviar o e-mail. Confira o endereço e a conexão ou tente novamente mais tarde.'
          : recovery
            ? 'Não foi possível alterar a senha. Solicite um novo link.'
            : 'Confira o e-mail, a senha, a confirmação do cadastro e a conexão.',
      );
    } finally {
      wait(false);
    }
  }
  if (busy && step === 'login' && !recovery) return <LoadingScreen />;
  if (doc)
    return (
      <Legal
        doc={doc}
        open={read}
        close={() => {
          // Quem abriu o endereço direto volta à tela inicial do site.
          if (!mobile && legalDoc(path))
            window.location.replace(window.location.pathname.replace(/(privacidade|termos)(\.html)?\/?$/, ''));
          else read(null);
        }}
      />
    );
  return (
    <Page accessPage>
      <Brand badge={client ? 'Acesso pessoal' : 'Demonstração'} />
      <View style={{ gap: 6 }}>
        <Text style={[s.title, { fontSize: 28 }]}>
          {recovery
            ? 'Nova senha'
            : create
              ? 'Criar conta'
              : forgot
                ? 'Recuperar acesso'
                : client
                  ? 'Suas finanças'
                  : 'Planeje antes de gastar'}
        </Text>
        <Text style={s.muted}>
          {!client
            ? 'O MeuBolso reúne contas, cartões e orçamento para mostrar quanto cabe no seu mês.'
            : recovery
              ? 'Escolha uma senha nova e entre novamente.'
              : create || forgot
                ? 'Enviaremos um link para o seu e-mail. Abra-o ' +
                  (mobile ? 'neste celular.' : 'neste navegador.')
                : 'Entre para consultar suas contas e salvar lançamentos.'}
        </Text>
      </View>
      {!!sessionNotice && <ErrorText text={sessionNotice} />}
      {client && (
        <Card>
          {!recovery && (
            <>
              <Text style={s.label}>E-mail</Text>
              <TextInput
                keyboardAppearance={mode}
                selectionColor={color.brand}
                accessibilityLabel="E-mail"
                style={s.field}
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                autoCorrect={false}
                editable={!busy}
                maxLength={254}
                placeholder="voce@exemplo.com"
                placeholderTextColor={color.soft}
                autoComplete="email"
                keyboardType="email-address"
              />
            </>
          )}
          {!forgot && (
            <>
              <Text style={s.label}>{recovery ? 'Nova senha' : 'Senha'}</Text>
              <View style={{ justifyContent: 'center' }}>
                <TextInput
                  keyboardAppearance={mode}
                  selectionColor={color.brand}
                  accessibilityLabel="Senha"
                  secureTextEntry={!visible}
                  style={[s.field, { paddingRight: 56 }]}
                  value={password}
                  onChangeText={setPassword}
                  autoCapitalize="none"
                  autoCorrect={false}
                  editable={!busy}
                  maxLength={128}
                  placeholder={
                    create || recovery ? 'Mínimo de 12 caracteres' : 'Sua senha'
                  }
                  placeholderTextColor={color.soft}
                  autoComplete={
                    create || recovery ? 'new-password' : 'current-password'
                  }
                  onSubmitEditing={() => submit()}
                />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={
                    visible ? 'Ocultar senha' : 'Mostrar senha'
                  }
                  disabled={busy}
                  onPress={() => reveal((v) => !v)}
                  style={{
                    position: 'absolute',
                    right: 3,
                    height: 48,
                    width: 48,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Icon name={visible ? 'hidden' : 'eye'} tint={color.dark} />
                </Pressable>
              </View>
            </>
          )}
          {create && (
            <Text style={s.muted}>
              Ao confirmar o cadastro, você declara ter 18 anos ou mais e concorda com os Termos de Uso. Leia
              também a Política de Privacidade.
            </Text>
          )}
          <ErrorText text={message} />
          {!!info && <Text style={s.muted}>{info}</Text>}
          <Button
            label={
              busy
                ? 'Aguarde…'
                : recovery
                  ? 'Salvar senha'
                  : create
                    ? 'Confirmar cadastro'
                    : forgot
                      ? 'Enviar link'
                      : 'Entrar'
            }
            press={() => submit()}
            disabled={busy}
          />
          {!recovery && step === 'login' && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Entrar com o Google"
              disabled={busy}
              onPress={google}
              style={({ pressed }) => [
                s.action,
                {
                  backgroundColor: color.paper,
                  borderColor: color.fieldBorder,
                  borderWidth: 1,
                  opacity: busy || pressed ? 0.6 : 1,
                },
              ]}
            >
              <Svg width={20} height={20} viewBox="0 0 48 48">
                <Path fill="#FFC107" d="M43.61 20H42v-.08H24v8h11.3A12 12 0 1 1 32.5 15.5l5.66-5.66A20 20 0 1 0 44 24c0-1.37-.14-2.7-.39-4Z" />
                <Path fill="#FF3D00" d="m6.31 14.69 6.57 4.82A12 12 0 0 1 32.5 15.5l5.66-5.66A20 20 0 0 0 6.31 14.69Z" />
                <Path fill="#4CAF50" d="M24 44c5.17 0 9.87-1.98 13.42-5.2l-6.19-5.24A12 12 0 0 1 12.72 28l-6.52 5.02A20 20 0 0 0 24 44Z" />
                <Path fill="#1976D2" d="M43.61 20H24v8h11.3a12 12 0 0 1-4.07 5.56l6.19 5.24A19.93 19.93 0 0 0 44 24c0-1.37-.14-2.7-.39-4Z" />
              </Svg>
              <Text style={[s.body, { color: color.ink }]}>Entrar com o Google</Text>
            </Pressable>
          )}
          {!recovery && step === 'login' && (
            <Text style={s.muted}>
              No primeiro acesso com o Google, você declara ter 18 anos ou mais e concorda com os Termos de Uso.
            </Text>
          )}
          {!busy &&
            (recovery ? (
              <LinkText label="Cancelar" press={cancel} />
            ) : create || forgot ? (
              <LinkText
                label="Voltar para o login"
                press={() => change('login')}
              />
            ) : (
              <View style={s.spread}>
                <LinkText label="Criar conta" press={() => change('create')} />
                <LinkText
                  label="Esqueci a senha"
                  press={() => change('forgot')}
                />
              </View>
            ))}
        </Card>
      )}
      {!client && (
        <>
          <Button label="Explorar demonstração" press={demo} />
          <Text style={[s.muted, { textAlign: 'center' }]}>
            Dados fictícios, sem cadastro nem instalação.
          </Text>
          <Card>
            {highlights.map(([icon, title, text]) => (
              <View key={title} style={s.row}>
                <View style={s.square}>
                  <Icon name={icon} tint={color.brand} />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={s.body}>{title}</Text>
                  <Text style={s.muted}>{text}</Text>
                </View>
              </View>
            ))}
          </Card>
        </>
      )}
      {client && !recovery && !busy && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Explorar demonstração"
          accessibilityHint="Abre seis meses de dados fictícios"
          onPress={demo}
          style={({ pressed }) => [
            s.card,
            s.row,
            {
              padding: 16,
              backgroundColor: pressed ? color.mint : color.paper,
              overflow: 'visible',
            },
          ]}
        >
          <View style={s.square}>
            <Icon name="chart" tint={color.brand} />
          </View>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={[s.body, { color: color.dark }]}>
              Explorar demonstração
            </Text>
            <Text style={s.muted}>Seis meses de dados fictícios</Text>
          </View>
          <Icon name="right" tint={color.brand} />
        </Pressable>
      )}
      {!recovery && !busy && <LegalLinks open={read} />}
    </Page>
  );
}
export function Access({ children }: { children: ReactNode }) {
  const { s } = useTheme();

  const [user, identify] = useState<string | null>(null);
  const [mode, setMode] = useState<
    'loading' | 'login' | 'demo' | 'private' | 'locked' | 'recovery'
  >(client ? 'loading' : 'login');
  const renewTouch = useRef(() => {});
  const protectedDevice = useRef(false);
  const held = useRef(false);
  const [resume, reconnect] =
    useState<Awaited<ReturnType<typeof restore>>>(null);
  const [error, show] = useState(
    client && webReturn.failed ? expired : '',
  );
  const [welcome, greet] = useState(
    client && webReturn.flow === 'signup' ? confirmed : '',
  );
  const signedIn = useRef(false);
  useEffect(() => {
    signedIn.current = mode === 'private' || mode === 'locked';
  }, [mode]);
  const exit = useCallback(async (reason: ExitReason = 'signOut') => {
    reconnect(null);
    protectedDevice.current = false;
    identify(null);
    setMode('loading');
    try {
      await remember(null);
    } catch {
      show('Não foi possível limpar o armazenamento protegido.');
    }
    try {
      if (user)
        await stopAlerts(user, reason).catch(() =>
          show('Não foi possível cancelar os alertas.'),
        );
      if (user && reason === 'deleted') {
        greet('Conta excluída. Seus dados foram apagados do MeuBolso.');
        await forgetDevice(user).catch(() =>
          show('Não foi possível limpar os dados deste aparelho. Limpe os dados do aplicativo.'),
        );
      }
      const response = await client?.auth.signOut({ scope: 'local' });
      if (response?.error && reason !== 'deleted') throw response.error;
    } catch {
      show(
        'Acesso local fechado. Não foi possível confirmar a saída no servidor. Confira a conexão.',
      );
    } finally {
      setMode('login');
    }
  }, [user]);
  const account = useMemo(
    () => ({
      hold: (active: boolean) => {
        held.current = active;
      },
      deleted: () => exit('deleted'),
    }),
    [exit],
  );
  async function enter(session: Session) {
    try {
      protectedDevice.current = await enrolled();
      if (protectedDevice.current)
        await remember(session.refresh_token, session.user.id);
      identify(session.user.id);
      show('');
      greet('');
      setMode('private');
    } catch {
      await exit();
      show('Não foi possível proteger a sessão neste dispositivo.');
    }
  }
  useEffect(() => {
    if (!client) return;
    let active = true;
    const { data } = client.auth.onAuthStateChange((event, session) => {
      if (
        session &&
        (event === 'PASSWORD_RECOVERY' ||
          (event === 'INITIAL_SESSION' && webReturn.flow === 'recovery'))
      ) {
        setMode('recovery');
        return;
      }
      if (!mobile && event === 'INITIAL_SESSION')
        setMode((m) => (m === 'loading' ? 'login' : m));
      if (event === 'SIGNED_OUT') {
        reconnect(null);
        protectedDevice.current = false;
        void remember(null).catch(() => show('Falha ao limpar sessão.'));
        identify(null);
        setMode((m) => (m === 'demo' ? m : 'login'));
      }
      if (event === 'TOKEN_REFRESHED' && session && protectedDevice.current)
        void remember(session.refresh_token, session.user.id).catch(() =>
          show('Falha ao atualizar sessão protegida.'),
        );
    });
    let recovering = false;
    async function receive(url: string | null, initial = false) {
      const link = readEmailReturn(url);
      if (!url || !link) return;
      if (!(await firstUse(url).catch(() => true)) && initial) return;
      if (link.flow === 'signup') {
        if (active && !signedIn.current) {
          show(link.code ? '' : expired);
          greet(link.code ? confirmed : '');
        }
        return;
      }
      const session = link.code
        ? await finishRecovery(link.code).catch(() => null)
        : null;
      if (!active) return;
      if (!session) {
        if (!signedIn.current) show(expired);
        return;
      }
      recovering = true;
      protectedDevice.current = false;
      reconnect(null);
      show('');
      setMode('recovery');
    }
    const links = mobile
      ? addEventListener('url', ({ url }) => void receive(url))
      : null;
    if (mobile)
      void getInitialURL()
        .catch(() => null)
        .then((url) => receive(url, true))
        .then(() => (recovering ? undefined : restore()))
        .then((session) => {
          if (!active || recovering || session === undefined) return;
          if (session) {
            protectedDevice.current = true;
            identify(session.id);
            reconnect(session);
            setMode('private');
          } else setMode('login');
        })
        .catch(() => {
          if (active && !recovering) {
            setMode('login');
            show('Entre novamente por e-mail para acessar sua conta.');
          }
        });
    return () => {
      active = false;
      links?.remove();
      data.subscription.unsubscribe();
    };
  }, []);
  useEffect(() => {
    if (!resume?.retry || mode !== 'private' || user !== resume.id) return;
    let active = true,
      busy = false;
    const connect = resume.retry;
    const timer = setInterval(async () => {
      if (busy) return;
      busy = true;
      try {
        const session = await connect();
        if (session && protectedDevice.current) reconnect(null);
      } catch {
        if (active) {
          show('Entre novamente para sincronizar.');
          await exit();
        }
      } finally {
        busy = false;
      }
    }, 15000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [resume, mode, user, exit]);
  useEffect(() => {
    if (__DEV__) console.debug('[acesso]', mode, new Date().toISOString());
    if (mode !== 'private') return;
    const { renew, lock, stop, check } = startInactivityTimer(() => {
      if (protectedDevice.current) setMode('locked');
      else {
        show(
          mobile
            ? 'Para proteger seus dados, entre novamente. O desbloqueio biométrico não está disponível neste aparelho.'
            : 'Sessão encerrada por segurança. Entre novamente.',
        );
        void exit('inactivity');
      }
    });
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'background' && (protectedDevice.current || !held.current)) lock();
      if (state === 'active') check();
    });
    renewTouch.current = renew;
    if (typeof document !== 'undefined') {
      document.addEventListener('pointerdown', renew);
      document.addEventListener('keydown', renew);
    }
    return () => {
      sub.remove();
      stop();
      renewTouch.current = () => {};
      if (typeof document !== 'undefined') {
        document.removeEventListener('pointerdown', renew);
        document.removeEventListener('keydown', renew);
      }
    };
  }, [mode, exit]);
  if (mode === 'loading') return <LoadingScreen />;
  if (mode === 'login' || mode === 'recovery')
    return (
      <View style={s.page}>
        <SignIn
          key={mode + welcome}
          welcome={welcome}
          recovery={mode === 'recovery'}
          cancel={() => exit()}
          demo={() => {
            show('');
            greet('');
            setMode('demo');
          }}
          enter={enter}
          sessionNotice={error}
        />
      </View>
    );
  const locked = mode === 'locked';
  return (
    <>
      {locked && (
        <Page accessPage>
          <Brand badge="Bloqueado" />
          <Text style={s.title}>Sessão protegida</Text>
          <Button
            label="Desbloquear"
            press={async () => {
              try {
                if (await unlock()) setMode('private');
              } catch {
                show('Entre de novo por e-mail.');
              }
            }}
          />
          <LinkText label="Sair da conta" press={() => void exit()} />
          <ErrorText text={error} />
        </Page>
      )}
      <View
        style={{ flex: 1, display: locked ? 'none' : 'flex' }}
        accessibilityElementsHidden={locked}
        importantForAccessibility={locked ? 'no-hide-descendants' : 'auto'}
        onTouchStart={
          mode === 'private' ? () => renewTouch.current() : undefined
        }
      >
        <LedgerProvider
          key={user ?? 'demo'}
          owner={user ?? ''}
          locked={locked}
          privateMode={mode === 'private' || locked}
          leave={() => {
            if (mode === 'demo') setMode('login');
            else void exit();
          }}
        >
          <AccountContext.Provider value={account}>{children}</AccountContext.Provider>
        </LedgerProvider>
      </View>
    </>
  );
}
