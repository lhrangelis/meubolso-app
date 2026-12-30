import { useState } from 'react';
import { Text, View } from 'react-native';
import { balance, type Account } from '@/domain/ledger';
import { importedFor } from '@/domain/bank-transfers';
import { Card, Input, LinkText } from '@/components/shared';
import { useLedger } from '@/state/ledger';
import { useTheme } from '@/state/theme';

export type Disconnect = { mode: 'keep' | 'erase'; count: number; opening: number };

export function PluggyDisconnect({ account, busy, blocked, cancel, submit, message }: {
  account: Account;
  busy: boolean;
  blocked: boolean;
  cancel: () => void;
  submit: (choice: Disconnect) => void;
  message: string;
}) {
  const { s, color } = useTheme();
  const { entries, amount, revision } = useLedger();
  const [start] = useState(revision);
  const [mode, choose] = useState<Disconnect['mode']>();
  const [confirmation, type] = useState('');
  const imported = importedFor(entries, account.id);
  const count = imported.length;
  const opening = balance(account, imported);
  const changed = start !== revision;
  const erase = mode === 'erase';
  const overflow = Math.abs(opening) > 9999999999;
  const disabled = blocked || (erase && (overflow || confirmation !== 'APAGAR'));
  return (
    <Card>
      <Text style={s.title}>Desvincular {account.name}</Text>
      <Text style={s.body}>Saldo atual · {amount(balance(account, entries))}</Text>
      <Text style={s.muted}>
        A conta passará a ser manual e a sincronização será interrompida.
        A conta, o saldo atual e os lançamentos manuais serão mantidos. Desvincular não revoga o acesso na Pluggy.
      </Text>
      {changed ? <Text style={s.body}>Os dados mudaram. Volte e confira os valores novamente.</Text> : !mode ? (
        <View style={{ gap: 12 }}>
          <LinkText label="Manter lançamentos importados" press={() => choose('keep')} />
          <LinkText danger label="Apagar dados importados" press={() => choose('erase')} />
        </View>
      ) : (
        <>
          {erase ? (
            <>
              {imported.some(e => e.pair) && (
                <Text style={s.body}>As transferências afetadas serão separadas. O lançamento da outra conta voltará à categoria original.</Text>
              )}
              <Text style={[s.body, { color: color.expense }]}>
                {count === 1 ? '1 lançamento importado será apagado' : count + ' lançamentos importados serão apagados'}
                {' '}em definitivo, incluindo edições e vínculos com tags. Isso pode alterar relatórios anteriores.
              </Text>
              <Text style={s.muted}>
                Para preservar o saldo atual, o saldo inicial passará de {amount(account.opening)} para {amount(opening)}.
              </Text>
              {overflow ? <Text style={s.body}>O saldo inicial excederia o limite. Mantenha os lançamentos.</Text>
                : <Input label="Digite APAGAR para confirmar" value={confirmation} change={type} />}
            </>
          ) : (
            <Text style={s.body}>
              O histórico importado e as referências que evitam duplicidades serão mantidos.
              Para reconectar e reativar a sincronização, consulte os saldos e selecione a mesma conta.
            </Text>
          )}
          <View style={{ opacity: disabled ? 0.5 : 1 }}>
            <LinkText danger={erase} disabled={disabled}
              label={busy ? 'Desvinculando…' : erase ? 'Apagar e desvincular' : 'Confirmar e manter histórico'}
              press={() => submit({ mode, opening, count })} />
          </View>
          {!busy && <LinkText label="Alterar escolha" press={() => { choose(undefined); type(''); }} />}
        </>
      )}
      {!!message && <Text accessibilityLiveRegion="polite" style={s.muted}>{message}</Text>}
      <LinkText disabled={busy} label="Cancelar" press={cancel} />
    </Card>
  );
}
