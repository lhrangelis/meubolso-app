import { useEffect, useState } from 'react';
import { openURL } from 'expo-linking';
import { Image, Text, TextInput, View } from 'react-native';
import { client } from '@/backend/client';
import { balance } from '@/domain/ledger';
import { importedFor } from '@/domain/bank-transfers';
import { PluggyTransfers } from './pluggy-transfers';
import { PluggyReconcile, type Reconciliation } from './pluggy-reconcile';
import { PluggyRules, ruleMessages } from './pluggy-rules';
import { useLedger } from '@/state/ledger';
import { Card, Input, LinkText } from '@/components/shared';
import { BankChoices, BankLogo } from '@/components/banks';
import { useTheme } from '@/state/theme';
import { Action } from '@/components/ui';
import { PluggyStatement, type Statement } from './pluggy-statement';
import { PluggyAutomation } from './pluggy-automation';
import { PluggyRow } from './pluggy-row';
import { PluggyDisconnect } from './pluggy-disconnect';

const messages: Record<string, string> = {
  invalid_passport: 'Confira o nome do banco e o Item ID em Conexões na API.',
  already_configured: 'Este banco ou Item ID já está cadastrado. Confira as instituições disponíveis.',
  ...ruleMessages,
  source_missing: 'Esta conexão não está configurada no servidor. Confira o Item ID no Passport sem substituir os outros vínculos.',
  transactions: 'Não foi possível validar todo o extrato. Nada foi importado.',
  changed: 'O banco alterou um movimento já tratado. Abra Conciliação bancária para comparar os dados.',
  conflict: 'Dados alterados. Atualize o MeuBolso e consulte novamente.',
  expired: 'Prévia expirada. Consulte os saldos novamente.',
  linked: 'Já existe um vínculo. Atualize seus dados.',
  linked_ok: 'Conta vinculada. Nenhum lançamento foi importado.',
  sync_queued: 'Conta vinculada. A sincronização continuará automaticamente, mesmo com o app fechado.',
  initial_running: 'A primeira importação já está em andamento. Não é preciso revisar o extrato.',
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
type Directory = {
  names: string[];
  invalidExtras: boolean;
  links: { account: string; institution: string; available: boolean; sync?: string | null }[];
};

export function PluggyCheck() {
  const { s, color } = useTheme();
  const [pending, setPending] = useState('');
  const busy = !!pending;
  const [message, setMessage] = useState('');
  const [manage, setManage] = useState(false);
  const [directory, setDirectory] = useState<Directory>();
  const [directoryError, failed] = useState(false);
  const [version, reload] = useState(0);
  const [institution, selectBank] = useState('Mercado Pago');
  const [adding, setAdding] = useState(false);
  const [bankName, setBankName] = useState('');
  const [passport, setPassport] = useState('');
  const [transfers, showTransfers] = useState(false);
  const [rules, showRules] = useState(false);
  const [disconnect, setDisconnect] = useState('');
  const [statement, review] = useState<Statement>();
  const [report, reconcile] = useState<Reconciliation>();
  const { accounts, entries, amount, queued, revision, refresh, refreshing, refreshFailed, status } = useLedger();
  const [preview, show] = useState<{ balances: Bank[]; checked: string; revision: number; passport?: string }>();
  const [selection, choose] = useState<{ bank: Bank; account: string | null }>();
  const [name, rename] = useState('Mercado Pago');
  const linkedIds = JSON.stringify(accounts.filter(a => a.synced).map(a => a.id));
  useEffect(() => {
    let current = true;
    async function load() {
      try {
        const response = await client?.functions.invoke('pluggy-check', { body: { action: 'institutions' } });
        if (response?.error || response?.data?.code !== 'institutions') throw Error();
        if (current) {
          setDirectory(response.data);
          failed(false);
        }
      } catch {
        if (current) failed(true);
      }
    }
    void load();
    return () => { current = false; };
  }, [linkedIds, version]);
  useEffect(() => {
    if (!directory?.links.some(l => l.sync === 'waiting') || directoryError) return;
    const timer = setTimeout(() => reload(v => v + 1), 15000);
    return () => clearTimeout(timer);
  }, [directory, directoryError]);
  const syncState = (id: string) => directory?.links.find(l => l.account === id)?.sync;
  const names = [...new Set([...(directory?.names ?? []), ...(directory?.links.map(l => l.institution) ?? [])])];
  const available = directory?.names.includes(institution);
  const blocked = busy || refreshing || !!queued || status !== 'ready' || !directory || directoryError;
  const linked = accounts.filter(a => a.synced && directory?.links.some(l => l.account === a.id && l.institution === institution));
  const linkedAccounts = linked.filter(a => !a.archived);
  const hasBankData = accounts.some(a => a.synced) || entries.some(e => e.pair || e.id.startsWith('of:'));
  const target = accounts.find(a => a.id === selection?.account);
  const departing = accounts.find(a => a.synced && a.id === disconnect);
  const reconnect = !!selection?.bank.account;
  const duplicate = accounts.some(a => a.name.toLowerCase() === name.trim().toLowerCase());
  const changed = preview && preview.revision !== revision;
  const linkBlocked = blocked || !!changed || (selection?.account === null ? !name.trim() || duplicate : !target);
  async function verify(action: 'passport' | 'accounts' | 'link_auto' | 'check' | 'statement' | 'reconcile' | 'import' | 'disconnect', account?: string, choices?: Record<string, unknown>) {
    if (!client || blocked) return;
    setPending(action);
    setMessage('');
    try {
      const { data, error } = await client.functions.invoke('pluggy-check', {
        body: action === 'passport' ? { action, institution: bankName.trim(), passport: passport.trim() }
          : action === 'disconnect' ? { ...choices, action, account, revision } : action === 'import' ? {
          action, account, revision: statement?.revision, packet: statement, choices,
        } : action === 'statement' || action === 'reconcile' ? { action, account, revision } : action === 'link_auto' ? {
          action, revision: preview?.revision, account: selection?.account,
          passport: preview?.passport,
          token: selection?.bank.token, cents: selection?.bank.cents, name: name.trim(),
        } : action === 'accounts' ? { action, institution } : { institution },
      });
      const response = error?.context;
      const code = error
        ? response?.status === 401
          ? 'session'
          : (await response?.json())?.code
        : data?.code;
      if (code === 'reconciled' && !error) {
        reconcile(data);
        return;
      }
      if (code === 'statement' && !error) {
        show(undefined);
        review(data.packet);
        return;
      }
      if (code === 'imported' && !error) {
        reconcile(undefined);
        review(undefined);
        await refresh();
        setMessage(data.count + ' lançamentos importados. Confira o Extrato.');
        return;
      }
      if (code === 'preview' && !error) {
        if (data.institution !== (action === 'passport' ? bankName.trim() : institution)) throw Error();
        show({ balances: data.balances, checked: data.checked, revision,
          passport: action === 'passport' ? passport.trim() : undefined });
        if (action === 'passport') {
          selectBank(data.institution);
          setPassport('');
          setAdding(false);
        }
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
      if ((code === 'linked_ok' || code === 'sync_queued' || code === 'disconnected') && !error) {
        show(undefined);
        choose(undefined);
        setDisconnect('');
        setManage(false);
        await refresh();
        reload(v => v + 1);
        if (code === 'sync_queued' && data.initial === 'imported') {
          setMessage((data.count === 1 ? '1 lançamento importado' : data.count + ' lançamentos importados') + ' automaticamente. Sincronização ativa.');
          return;
        }
        if (code === 'sync_queued' && data.initial === 'current') {
          setMessage('Sincronização ativa. Nenhum movimento novo disponível nos últimos 90 dias.');
          return;
        }
      }
      setMessage(Object.hasOwn(messages, code) ? messages[code] : failure);
    } catch {
      setMessage(['import','link_auto','disconnect'].includes(action) ? 'Resposta indisponível. Atualize os dados antes de repetir.' : failure);
    } finally {
      setPending('');
    }
  }
  if (rules) return <PluggyRules close={() => showRules(false)} />;
  if (transfers) return <PluggyTransfers scope={report} close={() => showTransfers(false)} />;
  if (report && !statement) return (
    <PluggyReconcile report={report} review={review} transfers={() => showTransfers(true)}
      close={() => reconcile(undefined)} />
  );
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
      {!directory && !directoryError && <Text style={s.muted}>Carregando instituições…</Text>}
      {directoryError && (
        <LinkText label="Não foi possível listar instituições · Tentar novamente" press={() => reload(v => v + 1)} />
      )}
      {directory?.invalidExtras && <Text style={s.muted}>Confira a configuração das instituições adicionais no Supabase.</Text>}
      {!preview && names.length > 1 && (
        <BankChoices items={names} value={institution} disabled={busy} change={value => {
          selectBank(value);
          setMessage('');
          setManage(false);
          setAdding(false);
        }} />
      )}
      {directory && !available && !preview && !directory.names.includes(institution) && names.includes(institution) &&
        <Text style={s.muted}>{messages.source_missing}</Text>}
      {!!directory && (
      <View style={{ backgroundColor: color.canvas, padding: 14, gap: 14, borderRadius: 14 }}>
        <View style={s.row}>
          <BankLogo name={institution} />
          <View style={{ flex: 1 }}>
            <Text style={s.body}>{institution}</Text>
            <Text style={[s.muted, linkedAccounts.length > 0 && { color: color.dark }]}>
              {linkedAccounts.length > 1 ? 'Contas vinculadas' : linkedAccounts.length ? 'Conta vinculada' : 'Sem vínculo ativo'}
            </Text>
          </View>
        </View>
        {!selection && linkedAccounts.map(a => {
          const count = importedFor(entries, a.id).length;
          const sync = syncState(a.id);
          return (
            <View key={a.id} style={[s.line, { paddingTop: 12, gap: 3 }]}>
              <Text style={s.muted}>Saldo no MeuBolso{a.name !== institution ? ' · ' + a.name : ''}</Text>
              <Text style={[s.amount, { fontSize: 26 }]}>{amount(balance(a, entries))}</Text>
              <Text style={s.muted} accessibilityLiveRegion="polite">
                {sync === 'waiting' ? messages.initial_running :
                  count === 1 ? '1 lançamento importado' : count + ' lançamentos importados'}
              </Text>
              {(sync === 'retry' || sync === 'failed') && (
                <Text style={s.muted}>Consulta adiada. O MeuBolso tentará novamente sozinho.</Text>
              )}
              {sync === 'review' && <Text style={s.muted}>A importação encontrou uma divergência. Confira a conciliação bancária.</Text>}
              {sync === 'connection' && <Text style={s.muted}>Confira a autorização no Pluggy Passport.</Text>}
            </View>
          );
        })}
      </View>
      )}
      {!!queued && <Text style={s.muted}>Envie os lançamentos pendentes antes de continuar.</Text>}
      {refreshFailed && <Text style={s.muted}>Atualize o MeuBolso para conferir os dados salvos.</Text>}
      {!selection && !preview?.passport && !linkedAccounts.some(a => syncState(a.id) === 'waiting') && (
        <PluggyRow primary icon="bank"
          label={pending === 'accounts' ? 'Consultando…' : 'Consultar contas e saldos'}
          disabled={blocked || !available}
          press={() => verify('accounts')}
        />
      )}
      {!selection && !preview && (
        <Text style={s.muted}>{linkedAccounts.length
          ? 'A Pluggy recebe os dados do banco em ciclos. Movimentos recentes podem demorar a aparecer.'
          : 'Consulte o saldo para vincular uma conta existente ou criar uma nova. A consulta não importa lançamentos.'}</Text>
      )}
      {pending === 'link_auto' ? (
        <Text style={s.body} accessibilityLiveRegion="polite">Conectando a conta e importando os últimos 90 dias…</Text>
      ) : preview && (
        <Text style={s.muted}>
          Consulta em {new Date(preview.checked).toLocaleString('pt-BR')} · Prévia válida por 10 minutos
          {'\n'}O nome da instituição vem da configuração. Confira a conta e o saldo no Meu Pluggy antes de vincular.
        </Text>
      )}
      {preview?.balances.length === 0 && <Text style={s.body}>Nenhuma conta em reais disponível.</Text>}
      {changed && <Text style={s.body}>Os dados mudaram. Consulte novamente.</Text>}
      {!selection && !changed && preview?.balances.map(bank => {
        const linked = accounts.find(a => a.id === bank.account);
        return (
          <View key={bank.token} style={{ gap: 6, padding: 14, borderRadius: 12, backgroundColor: color.mint }}>
            <Text style={s.label}>{institution} · referência {bank.suffix}</Text>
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
                {accounts.filter(a => !a.archived && !a.synced && !directory?.links.some(l => l.account === a.id)).map(a => (
                  <LinkText key={a.id} label={'Vincular a ' + a.name}
                    press={() => choose({ bank, account: a.id })} />
                ))}
                <LinkText label="Criar conta e importar extrato"
                  press={() => { rename(institution); choose({ bank, account: null }); }} />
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
                Na primeira importação, o MeuBolso calcula o saldo inicial para não somar o extrato duas vezes.
                Se já acompanha esta conta, vincule a existente.
              </Text>
            </>
          ) : target && (
            <Text style={s.body}>
              {target.name} manterá o saldo de {amount(balance(target, entries))} e todos os lançamentos.
              Diferença para o banco {amount(selection.bank.cents - balance(target, entries))}.
              O vínculo não ajusta o saldo automaticamente.
            </Text>
          )}
          {reconnect ? (
            <Text style={s.muted}>O MeuBolso manterá o histórico, verificará os últimos 90 dias e importará somente movimentos novos. A sincronização automática será reativada.</Text>
          ) : (
            <Text style={s.muted}>
              Ao confirmar, o MeuBolso importa os últimos 90 dias e mantém a sincronização ativa, mesmo com o app fechado. Você só precisa revisar se houver divergências.
            </Text>
          )}
          <Action label={busy ? 'Aguarde…' : reconnect ? 'Reconectar e sincronizar' : 'Vincular e sincronizar'}
            disabled={linkBlocked}
            press={() => verify('link_auto')} />
          {!busy && <LinkText label="Voltar" press={() => { choose(undefined); setMessage(''); }} />}
        </>
      )}
      {!selection && preview && (
        <LinkText label="Fechar prévia" disabled={busy} press={() => {
          if (preview.passport) selectBank(directory?.names[0] ?? 'Mercado Pago');
          show(undefined);
          setMessage('');
        }} />
      )}
      {!selection && (
        <View>
          {linkedAccounts.filter(a => syncState(a.id) !== 'waiting' &&
            (manage || !syncState(a.id) || syncState(a.id) === 'review')).map(a => (
            <View key={a.id} style={s.line}>
              {!preview && (
                <View>
                  <PluggyRow icon="bank" disabled={blocked || refreshFailed || !available}
                    label={pending === 'reconcile' ? 'Comparando…' : 'Conciliação bancária' + (linkedAccounts.length > 1 ? ' · ' + a.name : '')}
                    press={() => verify('reconcile', a.id)} />
                  <View style={s.line} />
                </View>
              )}
              <PluggyRow icon="list" disabled={blocked || !available}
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
                    Confira o consentimento de {institution} no Meu Pluggy. A autorização de acesso do aplicativo é separada.
                  </Text>
                  <LinkText label="Abrir Meu Pluggy" press={() => openURL('https://meu.pluggy.ai').catch(() => setMessage('Abra meu.pluggy.ai no navegador.'))} />
                  <Text style={s.muted}>
                    Se usa o conector MeuPluggy do Dashboard, abra Aplicações → sua aplicação → Demo → Conectar Conta → MeuPluggy.
                    Entre novamente e confira o Item ID antes de continuar.
                  </Text>
                  <LinkText label="Como renovar o acesso" press={() => openURL('https://docs.pluggy.ai/pt/docs/guides/meu-pluggy-personal-use').catch(() => setMessage('Não foi possível abrir o guia da Pluggy.'))} />
                  <LinkText label={pending === 'check' ? 'Verificando…' : 'Verificar autorização'}
                    disabled={blocked || !available} press={() => verify('check')} />
                  {linked.map(a => (
                    <LinkText key={a.id} danger label={'Desvincular ' + a.name} disabled={blocked || refreshFailed}
                      press={() => { setMessage(''); setDisconnect(a.id); }} />
                  ))}
                </View>
              )}
            </View>
          )}
          {!preview && !!directory && <PluggyAutomation key={institution + JSON.stringify(linked.map(a => a.id))}
            linked={linked} available={!!available} pending={pending}
            onChange={() => reload(v => v + 1)}
            review={account => verify('statement', account)}
            wait={value => setPending(value ? 'automation' : '')} verify={() => verify('check')} />}
          {!preview && (
            <View style={s.line}>
              <PluggyRow icon="bank" label="Adicionar instituição" expanded={adding} disabled={busy}
                press={() => {
                  setPassport('');
                  setBankName(names.includes('Santander') ? '' : 'Santander');
                  setMessage('');
                  setAdding(!adding);
                }} />
              {adding && (
                <View style={{ gap: 10 }}>
                  <Text style={s.body}>1. Autorize o banco no Pluggy Passport</Text>
                  <Text style={s.muted}>Abra o Passport ou escaneie o QR Code. Em Carteira, adicione o banco e confirme no aplicativo dele.</Text>
                  <Image source={require('../../../assets/pluggy-passport.png')} style={{ width: 185, height: 185, alignSelf: 'center' }}
                    accessibilityLabel="QR Code para https://passport.pluggy.ai/" />
                  <LinkText label="Abrir Pluggy Passport" press={() => openURL('https://passport.pluggy.ai/').catch(() => setMessage('Abra passport.pluggy.ai no navegador.'))} />
                  <Text style={s.body}>2. Inclua o banco no acesso existente</Text>
                  <Text style={s.muted}>Em Acesso via API → Conexões na API, mantenha os outros bancos selecionados e copie o Item ID da nova conexão.</Text>
                  <Input label="Nome do banco" value={bankName} change={setBankName} placeholder="Ex. Santander" />
                  <Text style={s.label}>Item ID da conexão</Text>
                  <TextInput style={s.field} accessibilityLabel="Item ID da conexão" secureTextEntry autoCorrect={false}
                    autoCapitalize="none" autoComplete="off" editable={!busy} value={passport} onChangeText={setPassport} />
                  <Text style={s.muted}>Use somente o Item ID. Confira o banco e o saldo antes de confirmar. O identificador será salvo criptografado ao vincular.</Text>
                  <Action label={pending === 'passport' ? 'Consultando…' : 'Conferir conta'}
                    disabled={blocked || !passport.trim() || !bankName.trim()} press={() => verify('passport')} />
                  <LinkText label="Atualizar instituições" press={() => { reload(v => v + 1); setMessage(''); }} />
                </View>
              )}
            </View>
          )}
        </View>
      )}
      {!!message && <Text accessibilityLiveRegion="polite" style={s.muted}>{message}</Text>}
    </Card>
  );
}
