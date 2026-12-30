import { useState } from 'react';
import { Text, View } from 'react-native';
import { client } from '@/backend/client';
import { useLedger } from '@/state/ledger';
import type { Account } from '@/domain/ledger';
import { LinkText } from '@/components/shared';
import { useTheme } from '@/state/theme';
import { Action } from '@/components/ui';
import { PluggyRow } from './pluggy-row';

type Schedule = {
  enabled: boolean;
  signed: boolean;
  account: string | null;
  next: string | null;
  event: string | null;
  lastRun: string | null;
  result: string | null;
  count: number;
  runs?: { at: string; result: string; count: number }[];
};

const outcomes: Record<string, string> = {
  current: 'Nenhum movimento novo disponível na Pluggy nessa consulta.',
  retry: 'Consulta adiada. Uma nova tentativa será feita automaticamente.',
  review: 'Há movimentos para revisar. Abra Conciliação bancária para conferir.',
  connection: 'Confira o consentimento e a conexão no Passport.',
  failed: 'Falha de consulta. O servidor tentará novamente.',
};

const probeResults: Record<string, string> = {
  webhook_ok: 'Teste interno aprovado. O receptor aceitou a assinatura (202) e recusou a mensagem alterada (401). A entrega pela Pluggy é verificada pelo último aviso real.',
  signature_missing: 'Confira o segredo de assinatura no Supabase.',
  signature_failed: 'O receptor não confirmou a assinatura de teste. Confira a configuração das funções.',
  tamper_failed: 'Não foi possível confirmar a rejeição da mensagem alterada. Verifique os registros da função pluggy-sync.',
};

function dateLabel(value: string) {
  return new Date(value).toLocaleString('pt-BR', {
    day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit',
  });
}

function describe(result: string | null, count: number) {
  if (result === 'imported') return count === 1 ? '1 lançamento importado.' : count + ' lançamentos importados.';
  return outcomes[result ?? ''] ?? 'Resultado indisponível.';
}

export function PluggyAutomation({ linked, available, pending, verify, wait, review, onChange }: {
  linked: Account[];
  available: boolean;
  pending: string;
  verify: () => void;
  review: (account: string) => void;
  onChange: () => void;
  wait: (value: boolean) => void;
}) {
  const busy = !!pending;
  const { queued, status, refreshing, refresh } = useLedger();
  const { s, color } = useTheme();
  const [schedule, setSchedule] = useState<Schedule>();
  const [diagnostics, toggle] = useState(false);
  const [history, showHistory] = useState(false);
  const [message, notify] = useState('');
  const [selected, select] = useState('');
  const [activation, setActivation] = useState<'idle' | 'pending' | 'ineligible' | 'failed'>('idle');
  const blocked = busy || !!queued || status !== 'ready' || refreshing || !available;

  async function request(action: 'status' | 'enable' | 'pause' | 'test_webhook', account = schedule?.account) {
    if (!client || busy || (action === 'enable' && blocked)) return;
    wait(true);
    notify('');
    if (action === 'enable') setActivation('pending');
    try {
      const response = await client.functions.invoke('pluggy-check', {
        body: { action, account },
      });
      if (action === 'test_webhook') {
        notify(probeResults[response.data?.code] ?? 'Teste inconclusivo. Confira a conexão e sua sessão.');
        return;
      }
      if (response.data?.code === 'ineligible') {
        if (action === 'enable') {
          setActivation('ineligible');
          return;
        }
        notify('Use uma conta ativa, sem compartilhamento e com histórico importado.');
        return;
      }
      if (response.error || response.data?.code !== 'automation' || response.data.account !== account) throw Error();
      if (action === 'enable' && response.data.enabled !== true) throw Error();
      setSchedule(response.data);
      onChange();
      select('');
      if (action === 'enable') notify('Sincronização automática ativada.');
      if (action === 'status' && response.data.lastRun && !blocked) await refresh();
    } catch {
      if (action === 'enable') {
        setActivation('failed');
        return;
      }
      notify('Não foi possível confirmar o estado. Confira a sessão e consulte novamente.');
    } finally {
      wait(false);
    }
  }

  return (
    <View>
      {linked.map(a => (
        <View key={a.id} style={s.line}>
          <PluggyRow icon="swap" disabled={busy} expanded={schedule?.account === a.id}
            label={'Sincronização automática' + (linked.length > 1 ? ' · ' + a.name : '')}
            press={() => {
              showHistory(false);
              select('');
              notify('');
              if (schedule?.account !== a.id) return request('status', a.id);
              setSchedule(undefined);
            }} />
        </View>
      ))}
      {schedule && !!linked.length && (
        <View style={{ gap: 10, paddingBottom: 14 }}>
          <View style={s.spread}>
            <Text style={[s.badge, !schedule.enabled && { backgroundColor: color.track, color: color.soft }]}>
              {schedule.enabled ? 'Ativa' : 'Desativada'}
            </Text>
            <Text style={s.muted}>{linked.find(a => a.id === schedule.account)?.name}</Text>
          </View>
          {schedule.lastRun && (
            <View style={{ gap: 4 }}>
              <View style={s.spread}>
                <Text style={s.muted}>Última consulta à Pluggy</Text>
                <Text style={s.label}>{dateLabel(schedule.lastRun)}</Text>
              </View>
              <Text style={s.body}>
                {describe(schedule.result, schedule.count)}
              </Text>
            </View>
          )}
          {schedule.next && (
            <View style={s.spread}>
              <Text style={s.muted}>Próxima consulta a partir de</Text>
              <Text style={s.label}>{dateLabel(schedule.next)}</Text>
            </View>
          )}
          <Text style={s.muted}>
            {schedule.event ? 'Último aviso da Pluggy em ' + new Date(schedule.event).toLocaleString('pt-BR')
              : schedule.signed ? 'Assinatura configurada. Nenhum aviso recebido ainda.'
              : 'Sem assinatura de webhook. A consulta periódica funciona de forma independente.'}
          </Text>
          <LinkText label="Atualizar sincronização" disabled={busy} press={() => request('status')} />
          <View style={s.line}>
            <PluggyRow icon="list" label="Histórico de sincronizações" expanded={history}
              press={() => showHistory(!history)} />
            {history && (
              <View style={{ gap: 10 }}>
                <Text style={s.muted}>{schedule.runs?.length
                  ? 'Até 10 tentativas automáticas, da mais recente à mais antiga.'
                  : 'Nenhuma tentativa automática registrada.'}</Text>
                {schedule.runs?.map(run => (
                  <View key={run.at} style={[s.line, { paddingTop: 8, gap: 3 }]}>
                    <Text style={s.muted}>{new Date(run.at).toLocaleString('pt-BR')}</Text>
                    <Text style={[s.label, { color: ['current', 'imported'].includes(run.result) ? color.dark : color.warning }]}>
                      {describe(run.result, run.count)}
                    </Text>
                  </View>
                ))}
              </View>
            )}
          </View>
          {schedule.enabled ? (
            <LinkText label="Pausar sincronização" disabled={busy} press={() => request('pause')} />
          ) : selected ? (
            <>
              <Text style={s.body}>
                O servidor consultará os últimos 90 dias a cada 6 horas e após avisos da Pluggy, mesmo com o app fechado.
                Novos movimentos efetivados serão gravados quando o saldo conferir. Transferências próprias entram em cada conta conforme o banco informar.
                Lotes com divergências ficam para revisão. A pausa preserva o histórico.
              </Text>
              {activation === 'failed' ? (
                <Text accessibilityRole="alert" style={[s.body, { color: color.expense }]}>
                  Não foi possível confirmar a ativação. Confira a conexão e toque em Atualizar sincronização antes de tentar de novo.
                </Text>
              ) : activation === 'ineligible' ? (
                <Text accessibilityRole="alert" style={[s.body, { color: color.expense }]}>
                  Sincronização não ativada. Revise o extrato e confirme a primeira importação. Se já fez isso, confira se a conta está ativa e sem compartilhamento.
                </Text>
              ) : null}
              {activation === 'ineligible' ? (
                <Action label={pending === 'statement' ? 'Preparando extrato…' : 'Revisar 90 dias'}
                  disabled={blocked} press={() => review(selected)} />
              ) : activation === 'failed' ? (
                <Action label="Atualizar sincronização" disabled={busy} press={() => request('status', selected)} />
              ) : (
                <Action label={activation === 'pending' ? 'Ativando…' : 'Confirmar ativação'}
                  disabled={blocked} press={() => request('enable', selected)} />
              )}
              <LinkText label="Cancelar" disabled={busy} press={() => select('')} />
            </>
          ) : linked.filter(a => !a.archived && schedule.account === a.id).map(a => (
            <Action key={a.id} label={'Ativar para ' + a.name} disabled={blocked}
              press={() => { setActivation('idle'); select(a.id); }} />
          ))}
        </View>
      )}
      <View style={s.line}>
        <PluggyRow icon="other" label="Diagnóstico" disabled={busy} expanded={diagnostics}
          press={() => toggle(!diagnostics)} />
        {diagnostics && (
          <View style={{ gap: 8 }}>
            <LinkText label={pending === 'check' ? 'Verificando…' : 'Verificar conexão Pluggy'} disabled={blocked} press={verify} />
            {schedule?.signed ? (
              <LinkText label="Testar webhook" disabled={busy} press={() => request('test_webhook')} />
            ) : !schedule && !!linked.length && (
              <Text style={s.muted}>Abra Sincronização automática para conferir a assinatura do webhook.</Text>
            )}
          </View>
        )}
      </View>
      {(pending === 'automation' || !!message) && <Text accessibilityLiveRegion="polite" style={s.muted}>{pending === 'automation' ? 'Consultando…' : message}</Text>}
    </View>
  );
}
