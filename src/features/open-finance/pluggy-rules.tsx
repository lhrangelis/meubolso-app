import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { client } from '@/backend/client';
import { validRule, ruleMatches } from '@/domain/bank-rules';
import { Card, Choices, Input, LinkText } from '@/components/shared';
import { useLedger } from '@/state/ledger';
import { useTheme } from '@/state/theme';
import { Action } from '@/components/ui';

type Rule = { account: string; kind: 'Receita' | 'Despesa'; term: string; category: string };

export const ruleMessages: Record<string, string> = {
  invalid_rule: 'Use um termo específico e uma categoria ativa diferente de Outros.',
  rule_exists: 'Esse termo já tem outra categoria. Edite a regra em Regras pessoais ou desmarque a nova regra.',
  conflict: 'Os dados mudaram. Atualize o MeuBolso antes de continuar.',
  ineligible: 'Use uma conta vinculada, ativa e sem compartilhamento.',
};

export async function changeRule(body: Record<string, unknown>) {
  try {
    const response = await client?.functions.invoke('pluggy-check', { body });
    if (response && !response.error) {
      if (response.data?.code === 'saved') return '';
      const message = ruleMessages[response.data?.code];
      if (message) return message;
    }
  } catch {
    // A lost response may follow a successful commit.
  }
  return 'Não foi possível confirmar a alteração. Atualize os dados antes de repetir.';
}

export function RememberRule({ value, suggest, change }: {
  value?: string; suggest: string; change: (term?: string) => void;
}) {
  const { s } = useTheme();
  if (value === undefined) return (
    <LinkText label="Usar esta categoria no futuro" press={() => change(validRule(suggest) ? suggest.slice(0, 60) : '')} />
  );
  return (
    <View style={{ gap: 6 }}>
      <Input label="Estabelecimento ou trecho da descrição" value={value} change={change} />
      <Text style={s.muted}>{validRule(value)
        ? 'Vale para novos movimentos do mesmo tipo nesta conta. Use palavras inteiras.'
        : 'Use ao menos 3 caracteres. Evite termos genéricos como Pix.'}</Text>
      <LinkText label="Não criar regra" press={() => change(undefined)} />
    </View>
  );
}

export function PluggyRules({ close }: { close: () => void }) {
  const { s, color } = useTheme();
  const { accounts, entries, tags, name, revision, refresh, refreshing, refreshFailed, status, queued } = useLedger();
  const linked = accounts.filter(a => a.synced && !a.archived);
  const [rules, list] = useState<Rule[]>();
  const [draft, edit] = useState<Rule>();
  const [mode, select] = useState<'new' | 'edit' | 'delete'>('new');
  const [base, start] = useState(revision);
  const [busy, wait] = useState(false);
  const [message, notify] = useState('');
  const [reload, retry] = useState(0);
  useEffect(() => {
    let active = true;
    async function read() {
      try {
        const response = await client?.functions.invoke('pluggy-check', { body: { action: 'rules' } });
        if (response?.error || response?.data?.code !== 'rules') throw Error();
        if (active) list(response.data.rules);
      } catch {
        if (active) notify('Não foi possível carregar suas regras.');
      }
    }
    void read();
    return () => { active = false; };
  }, [reload, revision]);

  const options = tags.filter(t => t.kind === draft?.kind && !t.archived && t.name !== 'Outros').map(t => t.name);
  const blocked = busy || refreshing || refreshFailed || !!queued || status !== 'ready';
  const matches = draft && entries.filter(e => e.account === draft.account && e.kind === draft.kind &&
    e.id.startsWith('of:') && ruleMatches(draft.term, e.title)).length;
  function open(rule: Rule, action: typeof mode) {
    start(revision);
    edit(rule);
    select(action);
    notify('');
  }
  async function save() {
    if (blocked || !draft || revision !== base) return;
    wait(true);
    const error = await changeRule({ ...draft, action: mode === 'delete' ? 'delete_rule' : 'save_rule',
      revision: base, replace: mode === 'edit' });
    if (!error) {
      edit(undefined);
      await refresh();
      retry(n => n + 1);
    }
    notify(error || (mode === 'delete' ? 'Regra excluída.' : 'Regra salva para novos movimentos.'));
    wait(false);
  }

  return (
    <Card>
      <Text style={s.title}>Regras pessoais</Text>
      <Text style={s.muted}>A descrição ou o estabelecimento deve conter o termo inteiro. Se várias regras coincidirem, vale o termo mais longo. Lançamentos anteriores não mudam.</Text>
      {draft ? (
        <>
          <Text style={s.body}>{name(draft.account)} · {draft.kind}</Text>
          {mode === 'new' ? (
            <>
              <Choices items={['Despesa', 'Receita']} value={draft.kind}
                change={kind => edit({ ...draft, kind: kind as Rule['kind'], category: '' })} />
              <Input label="Termo da regra" value={draft.term} change={term => edit({ ...draft, term })} placeholder="Ex. Uber Eats" />
              <Text style={s.muted}>{validRule(draft.term) ? 'Descrições correspondentes no extrato · ' + matches
                : 'Use ao menos 3 caracteres e evite termos genéricos como Pix.'}</Text>
            </>
          ) : <Text style={s.badge}>{draft.term}</Text>}
          {mode === 'delete' ? (
            <>
              <Text style={s.body}>Excluir a regra para “{draft.category}”?</Text>
              <LinkText danger label="Confirmar exclusão" press={save} disabled={blocked || revision !== base} />
            </>
          ) : (
            <>
              <Text style={s.label}>{options.length ? 'Categoria' : 'Crie uma categoria ativa deste tipo antes de salvar.'}</Text>
              <Choices items={options} value={draft.category} change={category => edit({ ...draft, category })} />
              <Action label={busy ? 'Salvando…' : 'Salvar regra'} press={save}
                disabled={blocked || revision !== base || !validRule(draft.term) || !options.includes(draft.category)} />
            </>
          )}
          {revision !== base && <Text style={s.muted}>Os dados mudaram. Cancele e abra novamente.</Text>}
          <LinkText label="Cancelar" disabled={busy} press={() => { edit(undefined); notify(''); }} />
        </>
      ) : rules ? (
        <>
          {linked.map(a => <LinkText key={a.id} label={'Nova regra · ' + a.name} disabled={blocked}
            press={() => open({ account: a.id, kind: 'Despesa', term: '', category: '' }, 'new')} />)}
          {!rules.length && <Text style={s.muted}>Você ainda não criou regras. Também pode salvar uma ao corrigir uma categoria no extrato.</Text>}
          {rules.map(rule => {
            const active = linked.some(a => a.id === rule.account);
            const valid = tags.some(t => t.name === rule.category && !t.archived && t.kind === rule.kind);
            return (
              <View key={JSON.stringify([rule.account, rule.kind, rule.term])} style={[s.line, { paddingTop: 12, gap: 6 }]}>
                <Text style={s.muted}>{name(rule.account)} · {rule.kind}</Text>
                <Text style={s.body}>{rule.term} → {rule.category}</Text>
                {(!active || !valid) && <Text style={[s.label, { color: color.warning }]}>Regra inativa</Text>}
                <View style={s.spread}>
                  {active && <LinkText label="Editar categoria" disabled={blocked} press={() => open(rule, 'edit')} />}
                  <LinkText label="Excluir" danger disabled={blocked} press={() => open(rule, 'delete')} />
                </View>
              </View>
            );
          })}
        </>
      ) : !message ? <Text style={s.muted}>Carregando regras…</Text>
        : <LinkText label="Recarregar regras" press={() => { notify(''); retry(n => n + 1); }} />}
      {!!message && <Text accessibilityLiveRegion="polite" style={s.body}>{message}</Text>}
      {!draft && <LinkText label="Voltar ao Open Finance" disabled={busy} press={close} />}
    </Card>
  );
}
