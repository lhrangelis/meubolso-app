import { useRef, useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { deleteByGoogle, deleteByPassword, signInMethods, useAccount } from '@/backend/account';
import { outcomes } from '@/domain/account-deletion';
import { Card, ErrorText, Input, LinkText } from '@/components/shared';
import { useLedger } from '@/state/ledger';
import { useTheme } from '@/state/theme';

type Methods = NonNullable<Awaited<ReturnType<typeof signInMethods>>>;

export function DeleteAccount() {
  const { s, color, mode } = useTheme();
  const { owner, accounts } = useLedger();
  const { hold, deleted } = useAccount();
  const [methods, open] = useState<Methods>();
  const [password, setPassword] = useState('');
  const [word, type] = useState('');
  const [message, show] = useState('');
  const [busy, wait] = useState(false);
  const running = useRef(false);

  async function start() {
    show('');
    const found = await signInMethods().catch(() => null);
    if (found) open(found);
    else show('Conecte-se à internet para excluir a conta.');
  }
  function close() {
    open(undefined);
    setPassword('');
    type('');
    show('');
  }
  async function submit(google: boolean) {
    if (!methods || running.current) return;
    running.current = true;
    wait(true);
    show('');
    if (google) hold(true);
    try {
      const result = google
        ? await deleteByGoogle(owner)
        : await deleteByPassword(owner, methods.email, password);
      if (result === 'deleted') return await deleted();
      setPassword('');
      if (result) show(typeof result === 'string' ? outcomes[result] : result.notice);
    } catch {
      show(outcomes.unknown);
    } finally {
      if (google) hold(false);
      running.current = false;
      wait(false);
    }
  }
  if (!methods)
    return (
      <View style={{ gap: 6 }}>
        <LinkText danger label="Excluir conta" press={() => void start()} />
        <ErrorText text={message} />
      </View>
    );
  const confirmed = word.trim().toUpperCase() === 'EXCLUIR';
  return (
    <Card>
      <Text style={s.title}>Excluir conta</Text>
      <Text style={s.muted}>{methods.email}</Text>
      <Text style={[s.body, { color: color.expense }]}>
        Seu acesso e todos os seus dados no MeuBolso serão apagados em definitivo: contas, lançamentos,
        cartões, metas, orçamentos e avisos. Não é possível desfazer.
      </Text>
      <Text style={s.muted}>
        Os espaços que você administra serão encerrados para todos. Nos demais, só o que você compartilhou
        será removido. Os dados pessoais das outras pessoas não mudam.
      </Text>
      {accounts.some((a) => a.synced) && (
        <Text style={s.muted}>
          A sincronização com os bancos será interrompida. A autorização dada na Pluggy continua e deve ser
          revogada por lá.
        </Text>
      )}
      <Text style={s.muted}>
        Para guardar uma cópia dos lançamentos, exporte o Extrato antes. Em outros aparelhos, limpe os dados
        do app ou desinstale-o.
      </Text>
      {!busy && <Input label="Digite EXCLUIR para confirmar" value={word} change={type} />}
      {methods.password && !busy && (
        <View style={{ gap: 8 }}>
          <Text style={s.label}>Senha atual</Text>
          <TextInput
            keyboardAppearance={mode}
            selectionColor={color.brand}
            accessibilityLabel="Senha atual"
            secureTextEntry
            style={s.field}
            value={password}
            onChangeText={setPassword}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="current-password"
            maxLength={128}
          />
        </View>
      )}
      <ErrorText text={message} />
      {busy ? (
        <Text accessibilityLiveRegion="polite" style={s.muted}>Excluindo… Mantenha o app aberto.</Text>
      ) : (
        <>
          {methods.password && (
            <View style={{ opacity: confirmed && password ? 1 : 0.5 }}>
              <LinkText
                danger
                disabled={!confirmed || !password}
                label="Excluir conta em definitivo"
                press={() => void submit(false)}
              />
            </View>
          )}
          {methods.google && (
            <View style={{ opacity: confirmed ? 1 : 0.5 }}>
              <LinkText
                danger
                disabled={!confirmed}
                label="Confirmar com o Google e excluir em definitivo"
                press={() => void submit(true)}
              />
            </View>
          )}
          <LinkText label="Cancelar" press={close} />
        </>
      )}
    </Card>
  );
}
