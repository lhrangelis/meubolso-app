import { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { balance, bankOptions, bankSummary, normalize, reviewBankRows, type BankRow } from '@/domain/ledger';
import { useLedger } from '@/state/ledger';
import { useTheme } from '@/state/theme';
import { Choices, LinkText } from '@/components/shared';
import { Action } from '@/components/ui';
import { RememberRule } from './pluggy-rules';
import { validRule } from '@/domain/bank-rules';
import { needsReview, possibleRefund } from '@/domain/reconciliation';

export type Statement = {
  token: string;
  account: string;
  revision: number;
  first: boolean;
  balance: number;
  from: string;
  to: string;
  known: number;
  pending: number;
  repeated: number;
  zero: number;
  rows: BankRow[];
};

const date = (day: string) => day.split('-').reverse().join('/');
const pageSize = 6;

export function PluggyStatement({ packet, blocked, busy, cancel, submit }: {
  packet: Statement;
  blocked: boolean;
  busy: boolean;
  cancel: () => void;
  submit: (choices: Record<string, unknown>) => void;
}) {
  const { accounts, entries, tags, revision, amount } = useLedger();
  const { s } = useTheme();
  const [page, turn] = useState(0);
  const [editing, edit] = useState('');
  const [batch, setBatch] = useState(false);
  const [filter, setFilter] = useState('Todas');
  const [details, expand] = useState(false);
  const [decisions, decide] = useState<Record<string, string>>({});
  const [terms, remember] = useState<Record<string, string | undefined>>({});
  const [confirming, confirm] = useState(false);
  const account = accounts.find(a => a.id === packet.account);
  const rows = useMemo(() => reviewBankRows(packet.rows, packet.account, entries, tags)
    .sort((a, b) => Number(!!b.match) - Number(!!a.match)), [packet, entries, tags]);
  if (!account || revision !== packet.revision) return (
    <LinkText label="Dados alterados · Fechar e atualizar" press={cancel} />
  );

  const choices: Record<string, unknown> = {};
  const rules: string[] = [];
  let invalidRule = false;
  let unresolved = 0, count = 0, income = 0, expenses = 0;
  for (const row of rows) {
    const decision = decisions[row.key];
    if (row.match && decision === undefined) unresolved++;
    if (decision === '') {
      choices[row.key] = { skip: true };
      continue;
    }
    const category = decision ?? row.category;
    const term = terms[row.key];
    if (term !== undefined && category !== 'Outros') {
      if (!validRule(term)) invalidRule = true;
      choices[row.key] = { category, remember: term };
      rules.push(row.kind + ' · ' + term + ' → ' + category);
    } else choices[row.key] = { category };
    count++;
    if (row.cents > 0) income += row.cents;
    else expenses -= row.cents;
  }
  const current = balance(account, entries);
  const net = income - expenses;
  const opening = packet.first ? account.opening + packet.balance - current - net : account.opening;
  const projected = current + net + opening - account.opening;
  const invalid = Math.abs(opening) > 9999999999;
  const summary = bankSummary(rows, decisions);
  const additions = summary.categories.filter(name => name !== 'Outros' && !tags.some(t => t.name === name));
  const visible = rows.filter(row => {
    const category = decisions[row.key] ?? row.category;
    if (filter === 'Para conferir') return needsReview(row);
    if (filter === 'Outros') return category === 'Outros';
    if (filter === 'Pix e transferências') return !!category && (row.own || /^(Pix |Transferências )/.test(category));
    return true;
  });
  const total = Math.ceil(visible.length / pageSize);
  const currentPage = Math.min(page, Math.max(0, total - 1));
  return (
    <>
      <Text style={s.title}>{account.name} · Extrato bancário</Text>
      <Text style={s.muted}>{date(packet.from)} a {date(packet.to)} · Brasília</Text>
      <Text style={s.body}>
        {rows.length} novos · {packet.known} já tratados · {packet.pending} pendentes fora da importação
      </Text>
      {!!(packet.repeated || packet.zero) && (
        <Text style={s.muted}>{packet.repeated} IDs repetidos · {packet.zero} sem valor</Text>
      )}
      <Text style={s.label}>Saldo do banco · {amount(packet.balance)}</Text>
      {rows.length > 0 && (
        <>
          <Text style={s.body}>Entradas {amount(income)} · Saídas {amount(expenses)}</Text>
          <View style={[s.line, { paddingTop: 12, gap: 6 }]}>
            <Text style={s.label}>Outros · {summary.others} de {summary.count} ({summary.percent}%)</Text>
            <Text style={s.muted}>
              {summary.neutral} classificados apenas como Pix ou transferência. Confira a finalidade antes de confirmar.
            </Text>
            {!confirming && (
              <LinkText label={details ? 'Ocultar categorias da Pluggy' : 'Ver categorias da Pluggy'}
                press={() => expand(!details)} />
            )}
            {details && !confirming && summary.groups.map(([label, group]) => (
              <Text style={s.body} key={label}>{label} · {group.count} no total · {group.others} em Outros</Text>
            ))}
            {additions.length > 0 && (
              <Text style={s.muted}>Categorias que serão criadas ao confirmar · {additions.join(', ')}</Text>
            )}
          </View>
          {packet.first && (
            <Text style={s.body}>
              Para não contar o histórico duas vezes, o saldo inicial passará de {amount(account.opening)} para {amount(opening)}.
              A referência será antecipada até {date(packet.from)} se necessário. Isso altera relatórios anteriores.
            </Text>
          )}
          <Text style={s.label}>Saldo no app · {amount(current)} → {amount(projected)}</Text>
          {projected !== packet.balance && (
            <Text style={s.muted}>Diferença para o banco de {amount(packet.balance - projected)}. Confira os lançamentos antes de importar.</Text>
          )}
          {invalid && <Text style={s.muted}>Saldo inicial fora do limite suportado.</Text>}
          {invalidRule && <Text style={s.muted}>Confira os termos das regras antes de continuar.</Text>}
          {unresolved > 0 && <Text style={s.label}>Revise {unresolved} possíveis duplicidades em Todas.</Text>}
          {!confirming && (
            <>
              <Choices items={['Todas', ...(rows.some(needsReview) ? ['Para conferir'] : []), 'Outros', 'Pix e transferências']} value={filter}
                change={value => { setFilter(value); turn(0); edit(''); }} />
              {!visible.length && <Text style={s.muted}>Nenhum movimento neste filtro.</Text>}
            </>
          )}
          {!confirming && visible.slice(currentPage * pageSize, (currentPage + 1) * pageSize).map(row => {
            const selected = decisions[row.key];
            const similar = editing === row.key && !row.generic ? rows.filter(other =>
              other.key !== row.key && !other.match && other.kind === row.kind && decisions[other.key] === undefined &&
              normalize(other.title) === normalize(row.title) &&
              other.merchant === row.merchant && other.group === row.group,
            ) : [];
            const update = (value: string, applyAll = false) => {
              if (!value || value === 'Outros') remember(old => ({ ...old, [row.key]: undefined }));
              const changes = applyAll ? Object.fromEntries(similar.map(t => [t.key, value])) : {};
              decide(old => ({ ...old, ...changes, [row.key]: value }));
              setBatch(false);
              edit('');
            };
            return (
              <View key={row.key} style={[s.line, { gap: 6, paddingTop: 10 }]}>
                <Text style={s.body}>{row.title}</Text>
                <Text style={s.label}>{date(row.day)} · {amount(row.cents)}</Text>
                <Text style={s.muted}>
                  Pluggy · {row.group || row.categoryId || 'Sem categoria'}{row.operation ? ' · ' + row.operation : ''}
                </Text>
                {row.own && <Text style={s.muted}>Possível transferência própria. Se já registrou a transferência, confira a duplicidade. Se importar, revise as duas pontas em Transferências próprias.</Text>}
                {possibleRefund(row) && <Text style={s.muted}>Possível estorno. Confira a operação original antes de importar este movimento separado.</Text>}
                {row.category === 'Fatura de cartão' && <Text style={s.muted}>Confira se o pagamento desta fatura já consta no MeuBolso.</Text>}
                {row.match && (
                  <>
                    <Text style={s.muted}>Mesmo valor, data e direção no extrato · {row.matches.slice(0, 3).join(' · ')}
                      {row.matches.length > 3 ? ' e mais ' + (row.matches.length - 3) : ''}</Text>
                    <Text style={s.muted}>Escolha Já registrado somente se o movimento já estiver no saldo.</Text>
                    <Choices items={['Importar', 'Já registrado']}
                      value={selected === undefined ? '' : selected ? 'Importar' : 'Já registrado'}
                      change={v => update(v === 'Importar' ? row.category : '')} />
                  </>
                )}
                {selected !== '' && (!row.match || selected !== undefined) && (
                  <>
                    <LinkText label={'Categoria · ' + (selected ?? row.category)}
                      press={() => { setBatch(false); edit(editing === row.key ? '' : row.key); }} />
                    <Text style={s.muted}>{selected ? 'Escolha manual' : row.source}</Text>
                    {selected && selected !== 'Outros' && !row.own && (
                      <RememberRule suggest={row.merchant || row.title} value={terms[row.key]}
                        change={term => remember(old => ({ ...old, [row.key]: term }))} />
                    )}
                  </>
                )}
                {editing === row.key && (
                  <>
                    {similar.length > 0 && (
                      <Choices items={['Só este', 'Também em ' + similar.length + ' com a mesma descrição']}
                        value={batch ? 'Também em ' + similar.length + ' com a mesma descrição' : 'Só este'}
                        change={v => setBatch(v !== 'Só este')} />
                    )}
                    <Choices items={bankOptions(tags, row.kind)}
                      value={selected ?? row.category} change={v => update(v, batch)} />
                  </>
                )}
              </View>
            );
          })}
          {!confirming && total > 1 && (
            <View style={s.spread}>
              <LinkText label="Anterior" disabled={!currentPage} press={() => turn(currentPage - 1)} />
              <Text style={s.muted}>{currentPage + 1} / {total}</Text>
              <LinkText label="Próxima" disabled={currentPage + 1 >= total} press={() => turn(currentPage + 1)} />
            </View>
          )}
          {confirming && rules.length > 0 && (
            <View style={{ gap: 5 }}>
              <Text style={s.label}>Regras para as próximas importações</Text>
              {[...new Set(rules)].map(rule => <Text key={rule} style={s.muted}>{rule}</Text>)}
            </View>
          )}
          {confirming && (
            <Text style={s.body}>
              {count} lançamentos serão gravados e {rows.length - count} marcados como já registrados.
              Os dados bancários ficarão protegidos. Você poderá ajustar descrição, categoria e tags.
            </Text>
          )}
          <Action label={busy ? 'Importando…' : confirming ? 'Confirmar importação' : 'Revisar totais'}
            disabled={blocked || invalid || invalidRule || unresolved > 0}
            press={() => confirming ? submit({ ...choices, opening }) : confirm(true)} />
          {confirming && !busy && <LinkText label="Voltar à revisão" press={() => confirm(false)} />}
        </>
      )}
      {!busy && <LinkText label={rows.length ? 'Cancelar sem importar' : 'Fechar'} press={cancel} />}
    </>
  );
}
