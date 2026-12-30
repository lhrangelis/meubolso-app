import { Spaces } from '@/features/accounts/spaces';
import { PluggyCheck } from '@/features/open-finance/pluggy-check';
import { useBankSync } from '@/features/open-finance/pluggy-alerts';
import { CreditPanel } from '@/features/accounts/credit';
import { useState } from 'react';
import { Text, View } from 'react-native';
import {
  Appearance,
  Choices,
  Page,
  Card,
  Input,
  LinkText,
  ErrorText,
  goStatement,
} from '@/components/shared';
import { useTheme } from '@/state/theme';
import { Action } from '@/components/ui';
import { BankChoices, BankLogo, hasLogo } from '@/components/banks';
import {
  balance,
  decimal,
  parseOpening,
  calendarDay,
  dateText,
  formatDateInput,
  parseDate,
  current,
  type Account,
} from '@/domain/ledger';
import { useLedger } from '@/state/ledger';
export default function Accounts() {
  const { s, color, accent } = useTheme();

  useBankSync();
  const { goals, cards, entries, accounts, amount, total, hidden, set, privateMode } =
    useLedger();
  const [id, edit] = useState<string | null>(null);
  const [date, day] = useState(''),
    [confirm, ask] = useState(false);
  const [name, label] = useState(''),
    [value, change] = useState(''),
    [error, warn] = useState('');
  const [details, configure] = useState<Partial<Account>>({});
  const otherActive = accounts.some((a) => a.id !== id && !a.archived);
  function start(a?: Account) {
    configure(a ?? {});
    edit(a?.id ?? '');
    ask(false);
    day(
      a
        ? a.opened
          ? dateText(new Date(a.opened + 'T00:00:00').getTime())
          : ''
        : dateText(Date.now()),
    );
    label(a?.name ?? '');
    change(a ? decimal(a.opening) : '0,00');
    warn('');
  }
  async function save() {
    const opening = parseOpening(value);
    if (opening === null) return warn('Confira o saldo inicial. Ex. -125,90.');
    const at = parseDate(date);
    if (
      at === null &&
      !(id && !details.opened && !date && opening === details.opening)
    )
      return warn('Informe uma data válida até hoje.');
    if (
      id &&
      at !== null &&
      entries.some((e) => (e.account === id || e.to === id) && e.at < at)
    )
      return warn(
        'A referência deve ser anterior ou igual ao primeiro lançamento da conta.',
      );
    const key = name.trim().toLowerCase();
    if (
      !key ||
      key === 'todas as contas' ||
      accounts.some((a) => a.name.toLowerCase() === key && a.id !== id)
    )
      return warn('Escolha um nome único para a conta.');
    const item = {
      ...details,
      id: id || String(Date.now()),
      name: name.trim(),
      opening,
      opened: at === null ? undefined : calendarDay(at),
    };
    if (
      !(await set((d) => ({
        ...d,
        accounts: id
          ? d.accounts.map((a) => (a.id === id ? item : a))
          : [...d.accounts, item],
      })))
    )
      return;
    edit(null);
  }
  return (
    <Page title="Contas" allowRefresh={id === null}>
      {id !== null ? (
        <Card>
          <Text style={s.title}>{id ? 'Editar conta' : 'Nova conta'}</Text>
          <Input
            label="Nome da conta"
            value={name}
            change={label}
            placeholder="Ex. Carteira"
          />
          <Input label="Saldo inicial (R$)" value={value} change={change} />
          <Input
            label="Data de referência (DD/MM/AAAA)"
            value={date}
            change={(v) => day(formatDateInput(v))}
            placeholder="DD/MM/AAAA"
          />
          <Text style={s.muted}>
            Use o saldo no início desse dia, antes dos lançamentos. Para saldo
            negativo, digite o sinal de menos.
          </Text>
          <Text style={s.label}>Instituição</Text>
          <BankChoices
            value={details.institution ?? 'Outra'}
            change={(institution) => configure({
              ...details, institution, icon: hasLogo(institution) ? '' : details.icon,
            })}
          />
          <Text style={s.label}>Tipo de conta</Text>
          <Choices
            items={[
              'Corrente',
              'Poupança',
              'Investimento',
              'Carteira',
              'Outros',
            ]}
            value={details.modality ?? 'Corrente'}
            change={(modality) => configure({ ...details, modality })}
          />
          {hasLogo(details.institution) && (
            <LinkText
              label={details.icon ? 'Usar logo do banco' : 'Usar símbolo personalizado'}
              press={() => configure({ ...details, icon: details.icon ? '' : '▣' })}
            />
          )}
          {(!hasLogo(details.institution) || !!details.icon) && (
            <Appearance value={details} change={configure} />
          )}
          {!!id && otherActive && (
            <LinkText
              label={
                details.archived ? 'Reativar ao salvar' : 'Arquivar ao salvar'
              }
              press={() =>
                configure({ ...details, archived: !details.archived })
              }
            />
          )}
          {details.archived && (
            <Text style={s.muted}>
              Arquivada · permanece no saldo e no histórico.
            </Text>
          )}
          <ErrorText text={error} />
          <Action label="Salvar conta" press={save} />
          <LinkText label="Cancelar" press={() => edit(null)} />
          {!!id &&
            otherActive &&
            !goals.some((g) => g.account === id) &&
            !cards?.some((c) => c.account === id) &&
            accounts.find((a) => a.id === id)?.opening === 0 &&
            !entries.some((e) => e.account === id || e.to === id) && (
              <LinkText
                danger
                label={
                  confirm
                    ? 'Confirmar exclusão da conta vazia'
                    : 'Excluir conta vazia'
                }
                press={async () => {
                  if (!confirm) return ask(true);
                  if (
                    await set((d) => ({
                      ...d,
                      accounts: d.accounts.filter((a) => a.id !== id),
                    }))
                  )
                    edit(null);
                }}
              />
            )}
        </Card>
      ) : (
        <>
          <Card>
            <Text style={s.muted}>Saldo consolidado</Text>
            <Text style={[s.amount, { fontSize: 30 }]}>{amount(total)}</Text>
          </Card>
          {hidden && (
            <Text style={s.muted}>
              Mostre os valores no Início para editar uma conta.
            </Text>
          )}
          <Action plus label="Nova conta" press={() => start()} />
          {!hidden && <CreditPanel />}
          {!hidden && <Spaces />}
          {__DEV__ && privateMode && !hidden && <PluggyCheck />}
          {accounts.map((a) => (
            <Card key={a.id}>
              <View style={s.spread}>
                <View style={[s.row, { flexShrink: 1 }]}>
                  {a.institution && hasLogo(a.institution) && !a.icon ? (
                    <BankLogo name={a.institution} />
                  ) : (
                    <View style={s.square}>
                      <Text
                        style={{
                          color: a.tint ? accent(a.tint) : color.dark,
                          fontSize: 22,
                        }}
                      >
                        {a.icon || '▣'}
                      </Text>
                    </View>
                  )}
                  <Text style={[s.body, { flexShrink: 1 }]}>{a.name}</Text>
                </View>
                <Text style={s.amount}>{amount(balance(a, entries))}</Text>
              </View>
              <Text style={s.muted}>
                {a.archived ? 'Arquivada · ' : ''}
                {a.institution || 'Outra'} · {a.modality || 'Corrente'} ·{' '}
                {a.synced ? (privateMode ? 'Vinculada' : 'Sincronizada') : 'Manual'}
              </Text>
              {(a.synced || !!a.history?.length) && (
                <Text style={s.muted}>
                  Sincronizações ·{' '}
                  {a.history
                    ?.map(
                      (h) =>
                        new Date(h.at).toLocaleString('pt-BR') + ' ' + h.status,
                    )
                    .join(' · ') || 'Sem registros'}
                </Text>
              )}
              <View style={[s.spread, s.line, { paddingTop: 10 }]}>
                <LinkText
                  label="Ver extrato"
                  press={() => goStatement(current(), a.id)}
                />
                {!hidden && (
                  <LinkText
                    label={a.opened ? 'Editar conta' : 'Definir referência'}
                    press={() => start(a)}
                  />
                )}
              </View>
            </Card>
          ))}
          <Text style={s.muted}>
            O consolidado inclui contas arquivadas. Transferências entre contas
            próprias preservam o total.
          </Text>
        </>
      )}
    </Page>
  );
}
