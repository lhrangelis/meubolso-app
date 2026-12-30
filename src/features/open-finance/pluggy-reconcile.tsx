import { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { dateText } from '@/domain/ledger';
import { reconciliationSummary, type Discrepancy } from '@/domain/reconciliation';
import type { Statement } from './pluggy-statement';
import { Card, LinkText } from '@/components/shared';
import { useLedger } from '@/state/ledger';
import { useTheme } from '@/state/theme';
import { PluggyRow } from './pluggy-row';

export type Reconciliation = {
  account: string;
  revision: number;
  from: string;
  to: string;
  checked: string;
  balance: number;
  matched: number;
  skipped: number;
  pending: number;
  repeated: number;
  zero: number;
  unreviewable: number;
  issues: Discrepancy[];
  packet: Statement | null;
};

const day = (value: string) => value.split('-').reverse().join('/');

export function PluggyReconcile({ report, review, transfers, close }: {
  report: Reconciliation;
  review: (packet: Statement) => void;
  transfers: () => void;
  close: () => void;
}) {
  const { s, color } = useTheme();
  const { accounts, entries, tags, amount, revision, queued, refreshFailed } = useLedger();
  const [shown, show] = useState(5);
  const [local, expand] = useState(0);
  const account = accounts.find(a => a.id === report.account);
  const stats = useMemo(() => account && reconciliationSummary(report, account, accounts, entries, tags),
    [report, account, accounts, entries, tags]);
  if (!stats || !account || revision !== report.revision || queued || refreshFailed) return (
    <Card>
      <Text style={s.body}>Os dados mudaram. Atualize o MeuBolso e repita a comparação.</Text>
      <LinkText label="Voltar ao Open Finance" press={close} />
    </Card>
  );
  const { packet, issues } = report;
  const changed = issues.filter(i => i.type === 'changed').length;
  const fresh = packet?.rows.length ?? report.unreviewable;
  const attention = !!(stats.difference || issues.length || fresh);
  function line(label: string, value: string) {
    return (
      <View style={s.spread}>
        <Text style={[s.muted, { flexShrink: 1 }]}>{label}</Text>
        <Text style={s.amount}>{value}</Text>
      </View>
    );
  }
  return (
    <Card>
      <Text style={s.title}>Conciliação bancária</Text>
      <Text style={s.body}>{account.name}</Text>
      <Text style={s.muted}>{day(report.from)} a {day(report.to)} · Brasília</Text>
      <View style={{ gap: 9, padding: 14, borderRadius: 12, backgroundColor: attention ? color.canvas : color.mint }}>
        <Text style={[s.body, { color: attention ? color.warning : color.dark }]}>
          {attention ? 'Revisão necessária' : 'Sem divergências'}
        </Text>
        {line('MeuBolso', amount(stats.current))}
        {line('Pluggy', amount(report.balance))}
        <View style={s.line} />
        {line('Diferença (Pluggy − app)', amount(stats.difference))}
      </View>
      <Text style={s.muted}>
        Consulta em {new Date(report.checked).toLocaleString('pt-BR')}. Apenas movimentos efetivados na última coleta da Pluggy.
      </Text>
      <View style={{ gap: 6 }}>
        {line('Importados conferidos', String(report.matched))}
        {line('Já registrados', String(report.skipped))}
        {line('Novos movimentos', String(fresh))}
        {!!report.pending && line('Pendentes fora da comparação', String(report.pending))}
        {!!report.repeated && line('IDs repetidos ignorados', String(report.repeated))}
        {!!report.zero && line('Sem valor', String(report.zero))}
      </View>
      {issues.length > 0 && (
        <View style={[s.line, { paddingTop: 12, gap: 10 }]}>
          <Text style={s.body}>Alterados · {changed}   Ausentes · {issues.length - changed}</Text>
          <Text style={s.muted}>
            Confira o extrato da instituição e repita após a próxima coleta. Ausência não confirma estorno.
            Os registros foram preservados e esta comparação não liberou importação.
          </Text>
          {issues.slice(0, shown).map((issue, index) => (
            <View key={index} style={{ backgroundColor: color.canvas, padding: 12, borderRadius: 10, gap: 5 }}>
              <Text style={s.label}>{issue.title}</Text>
              <Text style={s.muted}>{issue.skipped ? 'Já registrado' : 'Importado'} · {day(issue.day)} · {amount(issue.cents)}</Text>
              <Text style={[s.label, { color: color.warning }]}>
                {issue.bankDay && issue.bankCents !== null ? 'Pluggy · ' + day(issue.bankDay) + ' · ' + amount(issue.bankCents) : 'Ausente na coleta'}
              </Text>
            </View>
          ))}
          {shown < issues.length && <LinkText label="Mostrar mais divergências" press={() => show(shown + 5)} />}
        </View>
      )}
      {packet && (
        <View style={[s.line, { paddingTop: 12, gap: 8 }]}>
          <Text style={s.body}>Antes de importar</Text>
          {!!stats.duplicates && line('Possíveis duplicidades', String(stats.duplicates))}
          {!!stats.refunds && line('Possíveis estornos', String(stats.refunds))}
          {!!stats.own && line('Possíveis transferências próprias', String(stats.own))}
          {!!stats.invoices && line('Faturas a conferir', String(stats.invoices))}
          {packet.first ? <Text style={s.muted}>A primeira importação pode ajustar o saldo inicial. Confira a prévia.</Text>
            : line('Se importar todos os novos', amount(stats.projected))}
          <Text style={s.muted}>A prévia vale por 10 minutos. Nada foi importado.</Text>
          <PluggyRow primary icon="list" label="Revisar novos movimentos" press={() => review(packet)} />
        </View>
      )}
      {!!stats.difference && !fresh && !issues.length && (
        <Text style={s.body}>Confira o saldo inicial, os lançamentos manuais e a data da última coleta antes de ajustar a conta.</Text>
      )}
      {stats.local.length > 0 && (
        <View style={s.line}>
          <PluggyRow icon="list" label={'Movimentos locais · ' + stats.local.length} expanded={!!local}
            press={() => expand(local ? 0 : 5)} />
          {!!local && (
            <View style={{ gap: 10 }}>
              <Text style={s.muted}>Inclui movimentos manuais e pagamentos. Eles podem já estar no banco. Confira no Extrato antes de editar.</Text>
              {stats.local.slice(0, local).map((e, i) => (
                <View key={i}>
                  <Text style={s.label}>{e.title}</Text>
                  <Text style={s.muted}>{dateText(e.at)} · {amount(e.kind === 'Receita' || e.to === account.id ? e.cents : -e.cents)}</Text>
                </View>
              ))}
              {local < stats.local.length && <LinkText label="Mostrar mais movimentos" press={() => expand(local + 5)} />}
            </View>
          )}
        </View>
      )}
      {!!stats.transfers && <PluggyRow icon="swap" label={'Revisar transferências · ' + stats.transfers} press={transfers} />}
      <LinkText label="Voltar ao Open Finance" press={close} />
    </Card>
  );
}
