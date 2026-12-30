import { Simulation } from '@/features/analysis/scenarios';
import { Labels } from '@/features/entries/labels';
import { RememberRule, changeRule } from '@/features/open-finance/pluggy-rules';
import { validRule } from '@/domain/bank-rules';
import { CategoryEditor } from '@/features/entries/category-editor';
import { useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useLedger } from '@/state/ledger';
import {
  closedInvoiceMessage,
  available,
  schedule,
  automatic,
  dateText,
  formatDateInput,
  beforeOpening,
  decimal,
  parseCents,
  parseDate,
  type Kind,
  type Category,
} from '@/domain/ledger';
import { useTheme } from '@/state/theme';
import { Action } from '@/components/ui';
import {
  Page,
  AccountPicker,
  LinkText,
  Choices,
  Input,
  ErrorText,
  closePage,
} from '@/components/shared';
export default function Transaction() {
  const { s } = useTheme();

  const { id, from, simulate, example } = useLocalSearchParams<{
    simulate?: string;
    example?: string;
    id?: string;
    from?: string;
  }>();
  const {
      cards = [],
      accounts: allAccounts,
      queued, revision, refresh, refreshing, refreshFailed, status, privateMode,
      hidden,
      set,
      entries,
      tags,
    } = useLedger(),
    old = entries.find((e) => e.id === id);
  const accounts = allAccounts.filter(
    (a) => !a.archived || old?.account === a.id || old?.to === a.id,
  );
  const [labels, setLabels] = useState<string[]>(old?.labels ?? []);
  const [term, remember] = useState<string>();
  const [ruleError, notifyRule] = useState('');
  const [correcting, wait] = useState(false);
  const [originalRevision] = useState(revision);
  const [draftId] = useState(() => String(Date.now()));
  const [kind, type] = useState<Kind>(old?.kind ?? 'Despesa');
  const [category, choose] = useState<Category>(old?.category ?? 'Outros');
  const [manual, override] = useState(!!old);
  const [account, pick] = useState(
    old?.account ?? accounts.find((a) => a.id === from)?.id ?? accounts[0].id,
  );
  const [to, dest] = useState(
    old?.to ?? accounts.find((a) => a.id !== account)?.id ?? '',
  );
  const [credit, cardId] = useState(old?.card || ''),
    [mode, repeat] = useState(example ? 'Parcelado' : 'Único'),
    [times, quantity] = useState(example ? '3' : '2'),
    [pending, pend] = useState(!!old?.pending && !old.card);
  const card =
    kind === 'Despesa' ? cards.find((c) => c.id === credit) : undefined;
  const [date, day] = useState(() => dateText(old?.at ?? Date.now()));
  const [value, change] = useState(
    old ? decimal(old.cents) : example ? '450,00' : '',
  );
  const [title, name] = useState(old?.title ?? '');
  const [error, warn] = useState(''),
    [confirm, ask] = useState(false);
  const [preview, toggle] = useState(simulate === '1');
  const exploring = preview && !old && kind === 'Despesa' && !hidden;
  const price = parseCents(value),
    start = parseDate(date, true);
  const saving = useRef(false),
    transfer = kind === 'Transferência';
  async function save() {
    const cents = parseCents(value),
      at = parseDate(date, true);
    if (!cents) return warn('Digite um valor positivo, como 45,00.');
    if (at === null) return warn('Informe uma data válida em DD/MM/AAAA.');
    if (transfer && (!to || to === account))
      return warn('Cadastre outra conta e selecione um destino diferente.');
    const invalid = beforeOpening(
      accounts,
      at,
      account,
      transfer ? to : undefined,
    );
    if (invalid)
      return warn(
        'Data anterior à referência de ' +
          invalid.name +
          '. Confira a data em Contas.',
      );
    const count = mode === 'Único' ? 1 : Number(times);
    if (
      !Number.isInteger(count) ||
      count < 1 ||
      count > 120 ||
      (mode === 'Parcelado' && cents < count)
    )
      return warn('Use até 120 ocorrências com pelo menos um centavo cada.');
    if (
      card &&
      available(
        card,
        entries.filter((e) => e.id !== id),
      ) <
        cents * (mode === 'Parcelado' ? 1 : count)
    )
      return warn('Limite insuficiente.');
    if (card && card.account !== account)
      return warn('Confira a conta vinculada.');
    if (saving.current) return;
    saving.current = true;
    const item = {
      id: old?.id ?? draftId,
      pending,
      labels: transfer ? [] : labels,
      part: old?.part,
      series: old?.series,
      kind,
      at,
      category: transfer ? 'Outros' : category,
      cents,
      account,
      to: transfer ? to : undefined,
      title: title.trim() || kind,
    };
    const items = schedule(item, mode, count, card);
    const blocked = card && closedInvoiceMessage(items, entries, card);
    if (blocked) {
      saving.current = false;
      return warn(blocked);
    }
    const saved = await set((d) => ({
      ...d,
      entries: [...items, ...d.entries.filter((e) => e.id !== id)].sort(
        (a, b) => b.at - a.at,
      ),
    }));
    if (saved) closePage();
    else saving.current = false;
  }
  if (old && hidden)
    return (
      <Page title="Valores ocultos" back>
        <Text style={s.muted}>
          Mostre os valores no Início para editar este lançamento.
        </Text>
      </Page>
    );
  if (old?.pair)
    return (
      <Page title="Transferência própria" back>
        <Text style={s.title}>R$ {decimal(old.cents)} · {dateText(old.at)}</Text>
        <Text style={s.body}>{accounts.find(a => a.id === old.account)?.name} → {accounts.find(a => a.id === old.to)?.name}</Text>
        <Text style={s.muted}>Saída · {old.title}</Text>
        <Text style={s.muted}>Entrada · {old.pair.receivedTitle}</Text>
        <Text style={s.muted}>Para editar os lançamentos originais, desfaça a união em Contas → Open Finance → Transferências próprias.</Text>
      </Page>
    );
  if (old?.id.startsWith('of:'))
    return (
      <Page title="Open Finance" back>
        <Text style={s.body}>{old.kind} · {dateText(old.at)} · R$ {decimal(old.cents)}</Text>
        <Text style={s.muted}>Valor, data e conta são protegidos para preservar a conciliação.</Text>
        <Input label="Descrição" value={title} change={name} />
        <Text style={s.label}>Categoria</Text>
        <Choices items={['Outros', ...tags.filter(t => t.kind === old.kind && t.name !== 'Outros' && !t.archived).map(t => t.name)]}
          value={category} change={value => { choose(value); remember(undefined); notifyRule(''); }} />
        {__DEV__ && privateMode && category !== 'Outros' && accounts.some(a => a.id === old.account && a.synced && !a.archived) && (
          <RememberRule suggest={old.title} value={term} change={value => { remember(value); notifyRule(''); }} />
        )}
        <Labels value={labels} change={setLabels} />
        {!!ruleError && <Text style={s.muted}>{ruleError}</Text>}
        {term !== undefined && category !== 'Outros' && (queued || refreshFailed || revision !== originalRevision) ? (
          <Text style={s.muted}>Sincronize e reabra o lançamento para salvar a regra.</Text>
        ) : null}
        <Action label={correcting ? 'Salvando…' : term !== undefined && category !== 'Outros' ? 'Salvar e criar regra' : 'Salvar alterações'}
          disabled={!title.trim() || correcting || (term !== undefined && category !== 'Outros' &&
            (!validRule(term) || !!queued || refreshFailed || refreshing || status !== 'ready' || revision !== originalRevision))} press={async () => {
          if (saving.current) return;
          saving.current = true;
          if (term !== undefined && category !== 'Outros') {
            wait(true);
            const error = await changeRule({ action: 'correct', account: old.account, kind: old.kind,
              entry: old.id, title: title.trim(), labels, category, term, revision });
            if (!error) {
              await refresh();
              closePage();
              return;
            }
            notifyRule(error);
            wait(false);
            saving.current = false;
            return;
          }
          if (await set(d => ({ ...d, entries: d.entries.map(e =>
            e.id === old.id ? { ...e, title: title.trim(), category, labels } : e) }))) closePage();
          else saving.current = false;
        }} />
      </Page>
    );
  if (old?.closed || old?.payments?.length)
    return (
      <Page title="Compra protegida" back>
        <Text style={s.muted}>
          Consulte a fatura em Contas. Apenas faturas sem pagamento podem ser
          reabertas.
        </Text>
      </Page>
    );
  const simulation =
    exploring &&
    (price && start !== null ? (
      <Simulation
        base={{
          id: draftId,
          at: start,
          title,
          account,
          category,
          kind,
          cents: price,
          pending,
        }}
        mode={mode}
        count={mode === 'Único' ? 1 : Number(times)}
        card={card}
      />
    ) : (
      <Text style={s.muted}>Informe valor e data para simular.</Text>
    ));
  return (
    <Page title={old ? 'Editar lançamento' : 'Adicionar'} back>
      {example && simulation}
      <Choices
        items={['Despesa', 'Receita', 'Transferência']}
        value={kind}
        change={(v) => {
          cardId('');
          type(v as Kind);
          override(false);
          choose(automatic(tags, v as Kind, title));
          warn('');
        }}
      />
      <Input label="Valor (R$)" number value={value} change={change} />
      <Input
        label="Descrição (opcional)"
        value={title}
        change={(v) => {
          name(v);
          if (!manual) choose(automatic(tags, kind, v));
        }}
        placeholder={kind === 'Despesa' ? 'Ex. Almoço' : kind}
      />
      <View style={{ gap: 9 }}>
        <Text style={s.label}>{transfer ? 'Origem' : 'Conta'}</Text>
        {kind === 'Despesa' && !!cards.length && (
          <Choices
            items={[
              'Débito',
              ...cards
                .filter((c) => accounts.some((a) => a.id === c.account))
                .map((c) => 'Crédito · ' + c.name),
            ]}
            value={card ? 'Crédito · ' + card.name : 'Débito'}
            change={(v) => {
              const c = cards.find((k) => 'Crédito · ' + k.name === v);
              cardId(c?.id || '');
              if (c) pick(c.account);
            }}
          />
        )}
        {card ? (
          <Text style={s.muted}>
            Pagamento pela conta {accounts.find((a) => a.id === account)?.name}{' '}
            na baixa da fatura
          </Text>
        ) : (
          <AccountPicker
            id={account}
            change={(v) => {
              pick(v);
              if (v === to) dest(account);
            }}
          />
        )}
      </View>
      {transfer && (
        <View style={{ gap: 9 }}>
          <Text style={s.label}>Destino</Text>
          {accounts.length > 1 ? (
            <AccountPicker exclude={account} id={to} change={dest} />
          ) : (
            <Text style={s.muted}>
              Adicione outra conta em Contas para transferir.
            </Text>
          )}
        </View>
      )}
      {!transfer && (
        <View style={{ gap: 9 }}>
          <View style={s.spread}>
            <Text style={s.label}>Categoria</Text>
            <CategoryEditor
              kind={kind}
              selected={(v) => {
                override(true);
                choose(v);
              }}
              current={category}
            />
          </View>
          <Choices
            icons
            items={[
              'Outros',
              ...tags
                .filter(
                  (t) => t.name !== 'Outros' && t.kind === kind && !t.archived,
                )
                .map((t) => t.name),
            ]}
            value={category}
            change={(v) => {
              override(true);
              choose(v);
            }}
          />
        </View>
      )}
      {!transfer && <Labels value={labels} change={setLabels} />}
      <Input
        label="Data (DD/MM/AAAA)"
        value={date}
        change={(v) => day(formatDateInput(v))}
        placeholder="DD/MM/AAAA"
      />
      {!card && parseDate(date) !== null ? (
        <Choices
          items={['Efetivado', 'Pendente']}
          value={pending ? 'Pendente' : 'Efetivado'}
          change={(v) => pend(v === 'Pendente')}
        />
      ) : (
        <Text style={s.muted}>
          Pendente até a confirmação do pagamento ou recebimento.
        </Text>
      )}
      {!old && (
        <>
          <Text style={s.label}>Frequência</Text>
          <Choices
            items={['Único', 'Semanal', 'Mensal', 'Anual', 'Parcelado']}
            value={mode}
            change={repeat}
          />
          {mode !== 'Único' && (
            <Input
              number
              label={
                mode === 'Parcelado'
                  ? 'Parcelas do valor total'
                  : 'Ocorrências com o mesmo valor'
              }
              value={times}
              change={quantity}
            />
          )}
        </>
      )}
      {!old && kind === 'Despesa' && !hidden && (
        <LinkText
          label={preview ? 'Sair da simulação' : 'E se eu comprar? Simular'}
          press={() => toggle(!preview)}
        />
      )}
      {!example && simulation}
      <ErrorText text={error} />
      <Action
        label={
          exploring
            ? 'Converter em lançamento'
            : old
              ? 'Salvar alterações'
              : 'Salvar ' + kind.toLowerCase()
        }
        press={save}
      />
      {old &&
        (!confirm ? (
          <LinkText label="Excluir lançamento" danger press={() => ask(true)} />
        ) : (
          <View style={s.spread}>
            <LinkText label="Cancelar" press={() => ask(false)} />
            <LinkText
              danger
              label="Confirmar exclusão"
              press={async () => {
                const deleted = await set((d) => ({
                  ...d,
                  entries: d.entries.filter((e) => e.id !== id),
                }));
                if (deleted) closePage();
              }}
            />
          </View>
        ))}
    </Page>
  );
}
