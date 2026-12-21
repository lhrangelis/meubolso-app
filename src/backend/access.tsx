import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, Text, TextInput, View, Pressable } from 'react-native';
import {
  client,
  remember,
  restore,
  mobile,
  enrolled,
  unlock,
  recoveryLink,
} from './client';
import { LedgerProvider } from '../state/ledger';
import { Page, Card, ErrorText, LinkText } from '../shared';
import { Brand, s, color, Icon } from '../ui';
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
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={press}
      style={[s.action, disabled && { opacity: 0.6 }]}
    >
      <Text style={[s.body, { color: 'white' }]}>{label}</Text>
    </Pressable>
  );
}
const callback = 'http://localhost:3000';
function SignIn({
  demo,
  enter,
  recovery,
  cancel,
}: {
  demo: () => void;
  enter: (s: Session) => Promise<void>;
  recovery: boolean;
  cancel: () => void;
}) {
  const [email, setEmail] = useState(''),
    [password, setPassword] = useState('');
  const [step, select] = useState<'login' | 'create' | 'forgot'>('login');
  const [busy, wait] = useState(false),
    [message, show] = useState(''),
    [info, notify] = useState('');
  const create = step === 'create',
    forgot = step === 'forgot';
  function change(next: typeof step) {
    select(next);
    setPassword('');
    show('');
    notify('');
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
    wait(true);
    show('');
    notify('');
    try {
      if (recovery) {
        const { error } = await client.auth.updateUser({ password });
        if (error) throw error;
        await cancel();
      } else if (forgot) {
        const { error } = await client.auth.resetPasswordForEmail(address, {
          redirectTo: callback,
        });
        if (error) throw error;
        change('login');
        notify(
          'Se houver uma conta, abra o link recebido no navegador deste PC para escolher uma nova senha.',
        );
      } else {
        const { data, error } = create
          ? await client.auth.signUp({
              email: address,
              password,
              options: { emailRedirectTo: callback },
            })
          : await client.auth.signInWithPassword({ email: address, password });
        if (error) throw error;
        if (data.session) await enter(data.session);
        else {
          change('login');
          notify(
            'Abra o link de confirmação no navegador deste PC. Depois entre com sua senha.',
          );
        }
      }
    } catch {
      show(
        create || forgot
          ? 'Não foi possível enviar o e-mail. Confira o endereço da equipe e o limite de envios do Supabase.'
          : recovery
            ? 'Não foi possível alterar a senha. Solicite um novo link.'
            : 'Confira o e-mail, a senha, a confirmação do cadastro e a conexão.',
      );
    } finally {
      wait(false);
    }
  }
  return (
    <Page>
      <Brand badge="Acesso pessoal" />
      <View style={{ gap: 9, marginTop: 10 }}>
        <Text style={[s.title, { fontSize: 28 }]}>
          {recovery
            ? 'Nova senha'
            : create
              ? 'Criar conta'
              : forgot
                ? 'Recuperar acesso'
                : 'Suas finanças'}
        </Text>
        <Text style={s.muted}>
          {!client
            ? 'O acesso pessoal aguarda a configuração do Supabase.'
            : recovery
              ? 'Escolha uma senha nova e entre novamente.'
              : create || forgot
                ? 'Use o e-mail vinculado à equipe do Supabase. Abra o link neste PC com a prévia na porta 3000.'
                : 'Entre para consultar suas contas e salvar lançamentos.'}
        </Text>
      </View>
      {client && (
        <Card>
          {!recovery && (
            <>
              <Text style={s.label}>E-mail</Text>
              <TextInput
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
              <TextInput
                accessibilityLabel="Senha"
                secureTextEntry
                style={s.field}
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
            </>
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
      {!recovery && (
        <Card>
          <View style={s.row}>
            <Icon name="chart" tint={color.brand} />
            <Text style={s.body}>Demonstração</Text>
          </View>
          <Text style={s.muted}>
            Explore seis meses de exemplos sem alterar seus dados pessoais.
          </Text>
          {!busy && <LinkText label="Explorar demonstração" press={demo} />}
        </Card>
      )}
    </Page>
  );
}
export function Access({ children }: { children: ReactNode }) {
  const [user, identify] = useState<string | null>(null);
  const [mode, setMode] = useState<
    'loading' | 'login' | 'demo' | 'private' | 'locked' | 'recovery'
  >(mobile && client ? 'loading' : 'login');
  const renewTouch = useRef(() => {});
  const protectedDevice = useRef(false);
  const [error, show] = useState('');
  async function exit() {
    protectedDevice.current = false;
    identify(null);
    setMode('loading');
    try {
      await remember(null);
    } catch {
      show('Não foi possível limpar o armazenamento protegido.');
    }
    try {
      const response = await client?.auth.signOut({ scope: 'local' });
      if (response?.error) throw response.error;
    } catch {
      show(
        'Acesso local fechado. Não foi possível confirmar a saída no servidor. Confira a conexão.',
      );
    } finally {
      setMode('login');
    }
  }
  async function enter(session: Session) {
    try {
      protectedDevice.current = await enrolled();
      if (protectedDevice.current) await remember(session.refresh_token);
      identify(session.user.id);
      show('');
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
          (event === 'INITIAL_SESSION' && recoveryLink))
      ) {
        setMode('recovery');
        return;
      }
      if (event === 'SIGNED_OUT') {
        protectedDevice.current = false;
        void remember(null).catch(() => show('Falha ao limpar sessão.'));
        identify(null);
        setMode((m) => (m === 'demo' ? m : 'login'));
      }
      if (event === 'TOKEN_REFRESHED' && session && protectedDevice.current)
        void remember(session.refresh_token).catch(() =>
          show('Falha ao atualizar sessão protegida.'),
        );
    });
    if (mobile)
      void restore()
        .then((session) => {
          if (!active) return;
          if (session) {
            protectedDevice.current = true;
            identify(session.user.id);
            setMode('private');
          } else setMode('login');
        })
        .catch(() => {
          if (active) {
            setMode('login');
            show('Entre novamente por e-mail para acessar sua conta.');
          }
        });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);
  useEffect(() => {
    if (mode !== 'private') return;
    const lock = () => {
      if (protectedDevice.current) setMode('locked');
      else void exit();
    };
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'background') lock();
    });
    let timer = setTimeout(lock, 5 * 60 * 1000);
    const renew = () => {
      clearTimeout(timer);
      timer = setTimeout(lock, 5 * 60 * 1000);
    };
    renewTouch.current = renew;
    if (typeof document !== 'undefined') {
      document.addEventListener('pointerdown', renew);
      document.addEventListener('keydown', renew);
    }
    return () => {
      sub.remove();
      clearTimeout(timer);
      if (typeof document !== 'undefined') {
        document.removeEventListener('pointerdown', renew);
        document.removeEventListener('keydown', renew);
      }
    };
  }, [mode]);
  if (mode === 'loading')
    return (
      <Page>
        <Text style={s.muted}>Verificando sessão…</Text>
      </Page>
    );
  if (mode === 'login' || mode === 'recovery')
    return (
      <View style={s.page}>
        <SignIn
          key={mode}
          recovery={mode === 'recovery'}
          cancel={() => exit()}
          demo={() => {
            show('');
            setMode('demo');
          }}
          enter={enter}
        />
        <ErrorText text={error} />
      </View>
    );
  const locked = mode === 'locked';
  return (
    <>
      {locked && (
        <Page>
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
        onTouchStart={() => renewTouch.current()}
      >
        <LedgerProvider
          key={user ?? 'demo'}
          locked={locked}
          privateMode={mode === 'private' || locked}
          leave={() => {
            if (mode === 'demo') setMode('login');
            else void exit();
          }}
        >
          {children}
        </LedgerProvider>
      </View>
    </>
  );
}
