import { useState } from 'react';
import { openURL } from 'expo-linking';
import { Text, View } from 'react-native';
import { client } from './backend/client';
import { balance } from './domain/ledger';
import { importedFor } from './domain/bank-transfers';
import { PluggyTransfers } from './pluggy-transfers';
import { PluggyRules, ruleMessages } from './pluggy-rules';
import { useLedger } from './state/ledger';
import { Card, Input, LinkText } from './shared';
import { useTheme } from './theme';
import { Action } from './ui';
import { PluggyStatement, type Statement } from './pluggy-statement';
import { PluggyAutomation } from './pluggy-automation';
import { PluggyRow } from './pluggy-row';
import { PluggyDisconnect } from './pluggy-disconnect';

const messages: Record<string, string> = {
  ...ruleMessages,
  transactions: 'Não foi possível validar todo o extrato. Nada foi importado.',
  changed: 'O banco alterou um movimento já tratado. Confira o extrato antes de continuar.',
  conflict: 'Dados alterados. Atualize o MeuBolso e consulte novamente.',
  expired: 'Prévia expirada. Consulte os saldos novamente.',
  linked: 'Já existe um vínculo. Atualize seus dados.',
  linked_ok: 'Conta vinculada. Nenhum lançamento foi importado.',
  accounts: 'Não foi possível conferir as contas bancárias.',
  name: 'Escolha um nome diferente para a nova conta.',
  session: 'Entre novamente para verificar a conexão.',
  forbidden: 'Acesso restrito ao titular. Confira PLUGGY_OWNER_ID no servidor.',
  configuration: 'Confira as três credenciais da Pluggy no servidor.',
  wait: 'Aguarde um minuto entre as verificações.',
  provider_auth: 'A Pluggy recusou a autenticação. Confira as credenciais.',
  item: 'Confira a conexão pessoal e o Item ID no Passport.',
  pending: 'A conexão ainda não está atualizada. Consulte o Passport.',
  binding: 'Vínculo incompatível. Confira se o Item ID mudou antes de conectar novamente. O histórico foi preservado.',
  consent_expired: 'A autorização do Meu Pluggy expirou. Renove o acesso e verifique a conexão novamente.',
  login_required: 'A Pluggy precisa de uma ação sua. Confira o acesso e o consentimento no Meu Pluggy.',
  outdated: 'Dados bancários desatualizados. Confira a conexão no Meu Pluggy.',
  disconnected: 'Conta desvinculada. A sincronização foi encerrada.',
  ineligible: 'Verifique se a conta está compartilhada ou arquivada.',
  invalid: 'Não foi possível validar a solicitação. Atualize os dados e tente novamente.',
};
const failure = 'Verificação indisponível. Confira a rede e o servidor.';

type Bank = { token: string; cents: number; suffix: string; account: string | null };

export function PluggyCheck() {
  const { s, color } = useTheme();
  const [pending, setPending] = useState('');
  const busy = !!pending;
  const [message, setMessage] = useState('');
  const [manage, setManage] = useState(false);
  const [transfers, showTransfers] = useState(false);
  const [rules, showRules] = useState(false);
  const [disconnect, setDisconnect] = useState('');
  const [statement, review] = useState<Statement>();
  const { accounts, entries, amount, queued, revision, refresh, refreshing, refreshFailed, status } = useLedger();
  const [preview, show] = useState<{ balances: Bank[]; checked: string; revision: number }>();
  const [selection, choose] = useState<{ bank: Bank; account: string | null }>();
  const [name, rename] = useState('Mercado Pago');
  const blocked = busy || refreshing || !!queued || status !== 'ready';
  const linkedAccounts = accounts.filter(a => a.synced && !a.archived);
  const hasBankData = linkedAccounts.length > 0 || entries.some(e => e.pair || e.id.startsWith('of:'));
  const target = accounts.find(a => a.id === selection?.account);
  const departing = accounts.find(a => a.synced && a.id === disconnect);
  const reconnect = !!selection?.bank.account;
  const duplicate = accounts.some(a => a.name.toLowerCase() === name.trim().toLowerCase());
  const changed = preview && preview.revision !== revision;
  async function verify(action: 'accounts' | 'link' | 'check' | 'statement' | 'import' | 'disconnect', account?: string, choices?: Record<string, unknown>) {
    if (!client || blocked) return;
    setPending(action);
    setMessage('');
    try {
      const { data, error } = await client.functions.invoke('pluggy-check', {
        body: action === 'disconnect' ? { ...choices, action, account, revision } : action === 'import' ? {
          action, account, revision: statement?.revision, packet: statement, choices,
        } : action === 'statement' ? { action, account, revision } : action === 'link' ? {
          action: reconnect ? 'reconnect' : action, revision: preview?.revision, account: selection?.account,
          token: selection?.bank.token, cents: selection?.bank.cents, name: name.trim(),
        } : action === 'accounts' ? { action } : {},
      });
      const response = error?.context;
      const code = error
        ? response?.status === 401
          ? 'session'
          : (await response?.json())?.code
        : data?.code;
      if (code === 'statement' && !error) {
        show(undefined);
        review(data.packet);
        return;
      }
      if (code === 'imported' && !error) {
        review(undefined);
        await refresh();
        setMessage(data.count + ' lançamentos importados. Confira o Extrato.');
        return;
      }
      if (code === 'preview' && !error) {
        show({ balances: data.balances, checked: data.checked, revision });
        choose(undefined);
        return;
      }
      if (code === 'verified' && !error) {
        const expiring = data.consentExpiresAt && Date.parse(data.consentExpiresAt) - Date.now() <= 7 * 86400000;
        setMessage('Conexão verificada. ' + (data.consentExpiresAt
          ? 'Autorização do Meu Pluggy válida até ' + new Date(data.consentExpiresAt).toLocaleString('pt-BR') +
            (expiring ? '. Renove nos próximos dias.' : '.')
          : 'A Pluggy não informou a validade da autorização.'));
        return;
      }
      if (['login_required', 'outdated', 'consent_expired', 'binding'].includes(code)) setManage(true);
      if ((code === 'linked_ok' || code === 'disconnected') && !error) {
        show(undefined);
        choose(undefined);
        setDisconnect('');
        setManage(false);
        await refresh();
      }
      setMessage(Object.hasOwn(messages, code) ? messages[code] : failure);
    } catch {
      setMessage(['import','link','disconnect'].includes(action) ? 'Resposta indisponível. Atualize os dados antes de repetir.' : failure);
    } finally {
      setPending('');
    }
  }
  if (rules) return <PluggyRules close={() => showRules(false)} />;
  if (transfers) return <PluggyTransfers close={() => showTransfers(false)} />;
  if (departing) return (
    <PluggyDisconnect account={departing} busy={busy} blocked={blocked || refreshFailed} message={message}
      cancel={() => { setDisconnect(''); setMessage(''); }}
      submit={choice => verify('disconnect', departing.id, choice)} />
  );
  if (statement) return (
    <Card>
      <PluggyStatement packet={statement} busy={busy} blocked={blocked}
        cancel={() => { review(undefined); setMessage(''); }}
        submit={choices => verify('import', statement.account, choices)} />
      {!!message && <Text style={s.muted}>{message}</Text>}
    </Card>
  );
  return (
    <Card>
      <View style={s.spread}>
        <Text style={s.title}>Open Finance</Text>
        <Text style={s.muted}>via Pluggy</Text>
      </View>
      <View style={{ backgroundColor: color.canvas, padding: 14, gap: 14, borderRadius: 14 }}>
        <View style={s.row}>
          <View style={[s.square, { backgroundColor: '#D9F3FF', borderRadius: 21 }]}>
            <Text accessible={false} style={[s.body, { color: '#005684' }]}>MP</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.body}>Mercado Pago</Text>
            <Text style={[s.muted, linkedAccounts.length > 0 && { color: color.dark }]}>
              {linkedAccounts.length > 1 ? 'Contas vinculadas' : linkedAccounts.length ? 'Conta vinculada' : 'Sem vínculo ativo'}
            </Text>
          </View>
        </View>
        {!selection && linkedAccounts.map(a => {
          const count = importedFor(entries, a.id).length;
          return (
            <View key={a.id} style={[s.line, { paddingTop: 12, gap: 3 }]}>
              <Text style={s.muted}>Saldo no MeuBolso{a.name !== 'Mercado Pago' ? ' · ' + a.name : ''}</Text>
              <Text style={[s.amount, { fontSize: 26 }]}>{amount(balance(a, entries))}</Text>
              <Text style={s.muted}>{count === 1 ? '1 lançamento importado' : count + ' lançamentos importados'}</Text>
            </View>
          );
        })}
      </View>
      {!!queued && <Text style={s.muted}>Envie os lançamentos pendentes antes de continuar.</Text>}
      {refreshFailed && <Text style={s.muted}>Atualize o MeuBolso para conferir os dados salvos.</Text>}
      {!selection && (
        <PluggyRow primary icon="bank"
          label={pending === 'accounts' ? 'Consultando…' : 'Consultar contas e saldos'}
          disabled={blocked}
          press={() => verify('accounts')}
        />
      )}
      {!selection && !preview && (
        <Text style={s.muted}>{linkedAccounts.length
          ? 'A Pluggy atualiza os dados diariamente. Movimentos recentes podem ainda não aparecer.'
          : 'Consulte o saldo para vincular uma conta existente ou criar uma nova. A consulta não importa lançamentos.'}</Text>
      )}
      {preview && (
        <Text style={s.muted}>
          Consulta em {new Date(preview.checked).toLocaleString('pt-BR')} · Prévia válida por 10 minutos
        </Text>
      )}
      {preview?.balances.length === 0 && <Text style={s.body}>Nenhuma conta em reais disponível.</Text>}
      {changed && <Text style={s.body}>Os dados mudaram. Consulte novamente.</Text>}
      {!selection && !changed && preview?.balances.map(bank => {
        const linked = accounts.find(a => a.id === bank.account);
        return (
          <View key={bank.token} style={{ gap: 6, padding: 14, borderRadius: 12, backgroundColor: color.mint }}>
            <Text style={s.label}>Saldo na Pluggy · referência {bank.suffix}</Text>
            <Text style={[s.amount, { fontSize: 23 }]}>{amount(bank.cents)}</Text>
            {linked && !linked.synced ? (
              linked.archived ? <Text style={s.muted}>Reative a conta {linked.name} antes de reconectar.</Text>
                : <LinkText label={'Reconectar a ' + linked.name} disabled={blocked}
                    press={() => choose({ bank, account: linked.id })} />
            ) : linked ? (
              <Text style={s.body}>
                {linked.name} · {bank.cents === balance(linked, entries) ? 'Saldos iguais' :
                  'Diferença para o MeuBolso de ' + amount(bank.cents - balance(linked, entries))}
              </Text>
            ) : bank.account ? (
              <Text style={s.muted}>Vínculo existente. Atualize o MeuBolso.</Text>
            ) : !blocked && (
              <>
                {accounts.filter(a => !a.archived && !a.synced).map(a => (
                  <LinkText key={a.id} label={'Vincular a ' + a.name}
                    press={() => choose({ bank, account: a.id })} />
                ))}
                <LinkText label="Criar conta com este saldo"
                  press={() => choose({ bank, account: null })} />
              </>
            )}
          </View>
        );
      })}
      {selection && (
        <>
          <Text style={s.label}>Confirmar vínculo · {amount(selection.bank.cents)}</Text>
          {selection.account === null ? (
            <>
              <Input label="Nome da nova conta" value={name} change={rename} />
              {duplicate && <Text style={s.muted}>Já existe uma conta com esse nome.</Text>}
              <Text style={s.body}>
                Este saldo será o valor inicial de hoje. Se já acompanha a conta no MeuBolso,
                vincule a existente para evitar contar o saldo duas vezes.
              </Text>
            </>
          ) : target && (
            <Text style={s.body}>
              {target.name} manterá o saldo de {amount(balance(target, entries))} e todos os lançamentos.
              Diferença para o banco {amount(selection.bank.cents - balance(target, entries))}.
              O vínculo não ajusta o saldo automaticamente.
            </Text>
          )}
          {reconnect && <Text style={s.muted}>O histórico será preservado. Reative a sincronização separadamente.</Text>}
          <Action label={busy ? 'Vinculando…' : reconnect ? 'Confirmar reconexão' : 'Confirmar vínculo'}
            disabled={blocked || !!changed || (selection.account === null ? !name.trim() || duplicate : !target)}
            press={() => verify('link')} />
          {!busy && <LinkText label="Voltar" press={() => { choose(undefined); setMessage(''); }} />}
        </>
      )}
      {!selection && preview && (
        <LinkText label="Fechar prévia" disabled={busy} press={() => { show(undefined); setMessage(''); }} />
      )}
      {!selection && (
        <View>
          {linkedAccounts.map(a => (
            <View key={a.id} style={s.line}>
              <PluggyRow icon="list" disabled={blocked}
                label={pending === 'statement' ? 'Preparando extrato…' : 'Revisar 90 dias' + (linkedAccounts.length > 1 ? ' · ' + a.name : '')}
                press={() => verify('statement', a.id)} />
            </View>
          ))}
          {!preview && hasBankData && (
            <View style={s.line}>
              <PluggyRow icon="other" label="Regras pessoais" disabled={busy}
                press={() => { setMessage(''); showRules(true); }} />
              <View style={s.line} />
              <PluggyRow icon="swap" label="Transferências próprias" disabled={busy}
                press={() => { setMessage(''); showTransfers(true); }} />
            </View>
          )}
          {!preview && (
            <View style={s.line}>
              <PluggyRow icon="bank" label="Gerenciar conexão" expanded={manage} disabled={busy}
                press={() => setManage(!manage)} />
              {manage && (
                <View style={{ gap: 10, paddingBottom: 12 }}>
                  <Text style={s.label}>Autorização e consentimento</Text>
                  <Text style={s.muted}>
                    Confira o consentimento do Mercado Pago no Meu Pluggy. A autorização de acesso do aplicativo é separada.
                  </Text>
                  <LinkText label="Abrir Meu Pluggy" press={() => openURL('https://meu.pluggy.ai').catch(() => setMessage('Abra meu.pluggy.ai no navegador.'))} />
                  <Text style={s.muted}>
                    Se usa o conector MeuPluggy do Dashboard, abra Aplicações → sua aplicação → Demo → Conectar Conta → MeuPluggy.
                    Entre novamente e confira o Item ID antes de continuar.
                  </Text>
                  <LinkText label="Como renovar o acesso" press={() => openURL('https://docs.pluggy.ai/pt/docs/guides/meu-pluggy-personal-use').catch(() => setMessage('Não foi possível abrir o guia da Pluggy.'))} />
                  <LinkText label={pending === 'check' ? 'Verificando…' : 'Verificar autorização'}
                    disabled={blocked} press={() => verify('check')} />
                  {accounts.filter(a => a.synced).map(a => (
                    <LinkText key={a.id} danger label={'Desvincular ' + a.name} disabled={blocked || refreshFailed}
                      press={() => { setMessage(''); setDisconnect(a.id); }} />
                  ))}
                </View>
              )}
            </View>
          )}
          {!preview && <PluggyAutomation pending={pending}
            wait={value => setPending(value ? 'automation' : '')} verify={() => verify('check')} />}
        </View>
      )}
      {!!message && <Text accessibilityLiveRegion="polite" style={s.muted}>{message}</Text>}
    </Card>
  );
}
