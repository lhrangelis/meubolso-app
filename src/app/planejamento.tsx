import { useState } from 'react';
import { Keyboard, Text, View } from 'react-native';
import {
  Card,
  Page,
  Choices,
  Bar,
  Period,
  Input,
  ErrorText,
  LinkText,
  goStatement,
} from '../shared';
import { s, Action, color } from '../ui';
import { useLedger } from '../state/ledger';
import {
  current,
  decimal,
  parseCents,
  select,
  byCategory,
  budgetSummary,
  budgetPercent,
  type Category,
  type Goal,
} from '../domain/ledger';

export default function Planning() {
  const { entries, goals, budgets, amount, hidden, set, categoryNames } =
    useLedger();
  const [month, change] = useState(current());
  const [mode, tab] = useState('Orçamentos');
  const [archived, showArchive] = useState(false),
    [removing, ask] = useState(false);
  const [editing, edit] = useState(false);
  const [category, pick] = useState<Category>('Alimentação');
  const [value, limit] = useState(''),
    [name, label] = useState(''),
    [saved, progress] = useState(''),
    [id, identify] = useState(''),
    [error, warn] = useState('');
  const budget = mode === 'Orçamentos';
  const missingName = !budget && !name.trim();
  const items = budgets.filter((b) => b.month === month);
  const expenses = byCategory(select(entries, month));
  const summary = budgetSummary(items, expenses);
  function choose(c: Category) {
    ask(false);
    pick(c);
    const existing = items.find((i) => i.category === c);
    limit(existing ? decimal(existing.limit) : '');
  }
  function start(goal?: Goal, c: Category = 'Alimentação') {
    ask(false);
    edit(true);
    warn('');
    identify(goal?.id ?? '');
    label(goal?.name ?? '');
    progress(goal ? decimal(goal.saved) : '0,00');
    if (budget) choose(c);
    else limit(goal ? decimal(goal.target) : '');
  }
  async function save() {
    Keyboard.dismiss();
    if (missingName) return;
    const target = parseCents(value),
      sum = parseCents(saved, true);
    if (!target) return warn('Informe um valor maior que zero.');
    if (budget) {
      if (
        !(await set((d) => ({
          ...d,
          budgets: [
            ...d.budgets.filter(
              (b) => b.month !== month || b.category !== category,
            ),
            { month, category, limit: target },
          ],
        })))
      )
        return;
    } else {
      if (sum === null)
        return warn(
          'Informe o valor acumulado. Se ainda não começou, digite zero.',
        );
      const goal = {
        name: name.trim(),
        target,
        saved: sum,
        id: id || String(Date.now()),
      };
      if (
        !(await set((d) => ({
          ...d,
          goals: [...d.goals.filter((g) => g.id !== id), goal],
        })))
      )
        return;
    }
    edit(false);
  }
  return (
    <Page title="Planejamento" allowRefresh={!editing}>
      <Choices
        items={['Orçamentos', 'Metas']}
        value={mode}
        change={(v) => {
          tab(v);
          edit(false);
        }}
      />
      {budget && (
        <Period
          future
          month={month}
          change={(m) => {
            change(m);
            edit(false);
          }}
        />
      )}
      {budget &&
        !editing &&
        !hidden &&
        (summary.limit > 0 || summary.outside > 0) && (
          <Card>
            <View style={s.spread}>
              <Text style={s.body}>Orçamento do mês</Text>
              {summary.limit > 0 && (
                <Text style={s.badge}>
                  {budgetPercent(summary.covered, summary.limit)} usado
                </Text>
              )}
            </View>
            {summary.limit > 0 && (
              <>
                <Text style={s.amount}>
                  {amount(summary.covered)} de {amount(summary.limit)}
                </Text>
                <Bar
                  ratio={Math.min(1, summary.covered / summary.limit)}
                  tint={
                    summary.covered > summary.limit
                      ? color.expense
                      : color.brand
                  }
                />
              </>
            )}
            {summary.exceeded > 0 && (
              <Text style={[s.label, { color: color.expense }]}>
                {summary.exceeded === 1
                  ? '1 categoria acima do limite'
                  : summary.exceeded + ' categorias acima do limite'}
              </Text>
            )}
            <View style={s.spread}>
              <Text style={s.muted}>Gastos sem orçamento</Text>
              <Text style={s.amount}>{amount(summary.outside)}</Text>
            </View>
          </Card>
        )}
      {editing ? (
        <Card>
          {budget ? (
            <Choices
              items={categoryNames}
              value={category}
              change={(v) => choose(v as Category)}
            />
          ) : (
            <View style={{ gap: 5 }}>
              <Input
                label="Nome da meta (obrigatório)"
                value={name}
                change={(v) => {
                  label(v);
                  warn('');
                }}
                placeholder="Ex. Viagem"
              />
              {missingName && (
                <ErrorText text="Informe o nome da meta para salvar." />
              )}
            </View>
          )}
          <Input
            number
            label={budget ? 'Limite mensal (R$)' : 'Valor da meta (R$)'}
            value={value}
            change={(v) => {
              limit(v);
              warn('');
            }}
          />
          {!budget && (
            <Input
              number
              label="Valor acumulado (R$)"
              value={saved}
              change={(v) => {
                progress(v);
                warn('');
              }}
            />
          )}
          <ErrorText text={error} />
          <Action
            disabled={missingName}
            label={budget ? 'Salvar orçamento' : 'Salvar meta'}
            press={save}
          />
          <LinkText label="Cancelar" press={() => edit(false)} />
          {budget && items.some((b) => b.category === category) && (
            <LinkText
              danger
              label={
                removing ? 'Confirmar remoção de ' + category : 'Remover limite'
              }
              press={async () => {
                if (!removing) return ask(true);
                if (
                  await set((d) => ({
                    ...d,
                    budgets: d.budgets.filter(
                      (b) => b.month !== month || b.category !== category,
                    ),
                  }))
                )
                  edit(false);
              }}
            />
          )}
        </Card>
      ) : (
        <>
          {!budget && goals.some((g) => g.archived) && (
            <LinkText
              label={archived ? 'Ver metas ativas' : 'Ver metas arquivadas'}
              press={() => showArchive(!archived)}
            />
          )}
          {hidden && (
            <Text style={s.muted}>
              Mostre os valores no Início para editar o planejamento.
            </Text>
          )}
          {!hidden && (budget || !archived) && (
            <Action
              plus
              label={budget ? 'Definir orçamento' : 'Nova meta'}
              press={() => start()}
            />
          )}
          {budget
            ? items.map((b) => {
                const used =
                  expenses.find((g) => g.category === b.category)?.value ?? 0;
                const diff = b.limit - used;
                return (
                  <Card key={b.category}>
                    <View style={s.spread}>
                      <Text style={s.body}>{b.category}</Text>
                      {!hidden && (
                        <LinkText
                          label="Editar limite"
                          press={() => start(undefined, b.category)}
                        />
                      )}
                    </View>
                    <View style={s.spread}>
                      <Text style={s.label}>
                        {amount(used)} de {amount(b.limit)}
                      </Text>
                      {!hidden && (
                        <Text style={s.label}>
                          {budgetPercent(used, b.limit)}
                        </Text>
                      )}
                    </View>
                    {!hidden && (
                      <Bar
                        ratio={used / b.limit}
                        tint={diff < 0 ? color.expense : color.brand}
                      />
                    )}
                    <View style={s.spread}>
                      <Text
                        style={[
                          s.muted,
                          !hidden && diff < 0 && { color: color.expense },
                        ]}
                      >
                        {hidden
                          ? ''
                          : diff < 0
                            ? 'Excesso'
                            : diff === 0
                              ? 'Limite atingido'
                              : 'Restam'}{' '}
                        {amount(Math.abs(diff))}
                      </Text>
                      {month <= current() && (
                        <LinkText
                          label="Ver gastos"
                          press={() => goStatement(month, '', b.category)}
                        />
                      )}
                    </View>
                  </Card>
                );
              })
            : goals
                .filter((g) => !!g.archived === archived)
                .map((g) => (
                  <Card key={g.id}>
                    <Text style={s.body}>{g.name}</Text>
                    <View style={s.spread}>
                      <Text style={s.label}>
                        {amount(g.saved)} de {amount(g.target)}
                      </Text>
                      {!hidden && (
                        <Text style={s.badge}>
                          {Math.floor((g.saved / g.target) * 100)}%
                        </Text>
                      )}
                    </View>
                    {!hidden && <Bar ratio={g.saved / g.target} />}
                    <View style={s.spread}>
                      <Text style={s.muted}>
                        {hidden
                          ? '••••'
                          : g.saved >= g.target
                            ? 'Meta atingida'
                            : 'Faltam ' + amount(g.target - g.saved)}
                      </Text>
                      {!archived && !hidden && (
                        <LinkText
                          label="Atualizar meta"
                          press={() => start(g)}
                        />
                      )}
                      <LinkText
                        label={archived ? 'Reativar meta' : 'Arquivar meta'}
                        press={async () => {
                          if (
                            await set((d) => ({
                              ...d,
                              goals: d.goals.map((x) =>
                                x.id === g.id
                                  ? { ...x, archived: !archived }
                                  : x,
                              ),
                            }))
                          )
                            showArchive(false);
                        }}
                      />
                    </View>
                  </Card>
                ))}
          {budget && !items.length && (
            <Text style={s.muted}>Nenhum orçamento para este mês.</Text>
          )}
          {!budget && (
            <Text style={s.muted}>
              Atualizar o progresso manualmente mantém o saldo das contas
              inalterado.
            </Text>
          )}
        </>
      )}
    </Page>
  );
}
