import { useState } from 'react';
import { Text, View } from 'react-native';
import { openURL } from 'expo-linking';
import { useTheme } from '@/state/theme';
import { client } from '@/backend/client';
import { useLedger } from '@/state/ledger';
import { monthName } from '@/domain/ledger';
import { Card, Input, LinkText } from '@/components/shared';

type Ref = {
  account?: string;
  card?: string;
  month?: number;
  category?: string;
};
type Space = {
  name: string;
  id: string;
  admin: boolean;
  invites?: string[];
  members?: { id: string; email: string }[];
  resources: (Ref & { name: string; value: number; mine: boolean })[];
};
type Result = { spaces: Space[]; pending: { id: string; name: string }[] };
const keyOf = (r: Ref) =>
  JSON.stringify([r.account, r.card, r.month, r.category]);
const period = (month?: number) =>
  month === undefined
    ? ''
    : monthName(month) + ' ' + Math.floor(month / 12) + ' · ';
export function Spaces() {
  const { privateMode, accounts, cards, budgets, amount } = useLedger(),
    { s } = useTheme();
  const [data, show] = useState<Result>(),
    [busy, wait] = useState(false),
    [error, warn] = useState(''),
    [title, name] = useState(''),
    [email, change] = useState(''),
    [current, pick] = useState(''),
    [confirm, ask] = useState(false);
  const space = data?.spaces.find((x) => x.id === current) ?? data?.spaces[0];
  if (!privateMode) return null;
  async function run(op: string, fields: object = {}) {
    if (!client || busy) return;
    wait(true);
    warn('');
    ask(false);
    try {
      const response = await client.rpc('financas_space', {
        op,
        p: { workspace: space?.id, ...fields },
      });
      if (response.error) throw response.error;
      const result = response.data as Result;
      show(result);
      if (op === 'create') {
        pick(
          result.spaces.find((x) => !data?.spaces.some((y) => y.id === x.id))
            ?.id ?? '',
        );
        name('');
      }
      if (op === 'invite') change('');
    } catch {
      warn(
        'Operação indisponível. Verifique a conexão, a atualização do banco e os dados informados.',
      );
    } finally {
      wait(false);
    }
  }
  const options: { ref: Ref; label: string }[] = [
    ...accounts
      .filter((a) => !a.archived)
      .map((a) => ({ ref: { account: a.id }, label: 'Conta · ' + a.name })),
    ...(cards ?? []).map((c) => ({
      ref: { card: c.id },
      label: 'Cartão · ' + c.name,
    })),
    ...budgets.map((b) => ({
      ref: { month: b.month, category: b.category },
      label: period(b.month) + b.category,
    })),
  ];
  return (
    <Card>
      <Text style={s.title}>Espaços compartilhados</Text>
      <LinkText
        label={
          busy
            ? 'Atualizando…'
            : data
              ? 'Atualizar espaços'
              : 'Consultar espaços e convites'
        }
        press={() => run('list')}
      />
      {!!error && <Text style={s.muted}>{error}</Text>}
      {data && (
        <>
          {data.pending.map((i) => (
            <View key={i.id}>
              <Text style={s.label}>Convite · {i.name}</Text>
              <Text style={s.muted}>
                Ao aceitar, seu e-mail ficará visível ao administrador.
              </Text>
              <LinkText
                label="Aceitar"
                press={() => run('accept', { workspace: i.id })}
              />
              <LinkText
                label="Recusar"
                press={() => run('reject', { workspace: i.id })}
              />
            </View>
          ))}
          <Input label="Nome do novo espaço" value={title} change={name} />
          {!!title.trim() && (
            <LinkText
              label="Criar espaço"
              press={() => run('create', { name: title.trim() })}
            />
          )}
          {data.spaces.map((x) => (
            <LinkText
              key={x.id}
              label={(space === x ? '✓ ' : '') + x.name}
              press={() => {
                pick(x.id);
                ask(false);
                change('');
              }}
            />
          ))}
          {space && (
            <>
              <Text style={s.label}>
                {space.name} · {space.admin ? 'Administrador' : 'Membro'}
              </Text>
              {space.admin && (
                <>
                  <Input
                    label="E-mail do convidado"
                    value={email}
                    change={change}
                  />
                  {/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim()) && (
                    <LinkText
                      label="Criar convite por 7 dias"
                      press={() => run('invite', { email })}
                    />
                  )}
                  {space.invites?.map((to) => (
                    <View key={to}>
                      <Text style={s.muted}>{to}</Text>
                      <LinkText
                        label="Abrir convite no e-mail"
                        press={() =>
                          openURL(
                            'mailto:' +
                              encodeURIComponent(to).replace('%40', '@') +
                              '?subject=MeuBolso&body=' +
                              encodeURIComponent(
                                'Convite para ' +
                                  space.name +
                                  '. Entre no MeuBolso com este e-mail confirmado e abra Contas → Espaços compartilhados → Consultar espaços e convites.',
                              ),
                          ).catch(() =>
                            warn(
                              'Abra seu aplicativo de e-mail para avisar o convidado.',
                            ),
                          )
                        }
                      />
                      <LinkText
                        label="Revogar convite"
                        press={() => run('cancel', { email: to })}
                      />
                    </View>
                  ))}
                  {space.members?.map((m) => (
                    <LinkText
                      key={m.id}
                      label={'Remover ' + m.email}
                      danger
                      press={() => run('remove', { member: m.id })}
                    />
                  ))}
                </>
              )}
              <Text style={s.muted}>
                Os membros veem somente os saldos, limites disponíveis e
                orçamentos vinculados. Apenas o titular pode editá-los.
              </Text>
              {space.resources.map((r, i) => (
                <View key={i}>
                  <Text style={s.body}>
                    {r.account ? 'Saldo' : r.card ? 'Disponível' : 'Orçamento'}{' '}
                    · {period(r.month ?? undefined)}
                    {r.name} · {amount(r.value)}
                  </Text>
                  {r.mine && (
                    <LinkText
                      label="Parar de compartilhar"
                      press={() => run('unlink', r)}
                    />
                  )}
                </View>
              ))}
              {options
                .filter(
                  (o) =>
                    !space.resources.some(
                      (r) => r.mine && keyOf(r) === keyOf(o.ref),
                    ),
                )
                .map((o) => (
                  <LinkText
                    key={keyOf(o.ref)}
                    label={'Vincular · ' + o.label}
                    press={() => run('link', o.ref)}
                  />
                ))}
              <LinkText
                danger
                label={
                  (confirm ? 'Confirmar · ' : '') +
                  (space.admin ? 'Excluir espaço' : 'Sair do espaço')
                }
                press={() =>
                  confirm ? run(space.admin ? 'delete' : 'leave') : ask(true)
                }
              />
            </>
          )}
          <LinkText label="Fechar espaços" press={() => show(undefined)} />
        </>
      )}
    </Card>
  );
}
