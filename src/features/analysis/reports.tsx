import { useState } from 'react';
import { Text } from 'react-native';
import { exportFile, useTransfer } from '@/features/entries/transfers';
import { step } from '@/domain/transfers';
import { mobile } from '@/backend/client';
import { LinkText, Card } from '@/components/shared';
import { useLedger } from '@/state/ledger';
import { useTheme } from '@/state/theme';
import {
  annualReport,
  reportHtml,
  byCategory,
  monthName,
  dateText,
  type Entry,
} from '@/domain/ledger';

export function Pdf({
  title,
  rows,
  details,
}: {
  title: string;
  rows: Entry[];
  details?: [string, number][];
}) {
  const { s } = useTheme(),
    { busy, message: info, run } = useTransfer();
  function generate() {
    return run('Gerando PDF…', async () => {
      const html = await step('pdf', () => reportHtml(title, rows, details));
      if (mobile) return exportFile('pdf', html);
      return step(
        'pdf',
        () =>
          new Promise<string>((resolve, reject) => {
            const frame = document.createElement('iframe');
            frame.style.cssText =
              'position:fixed;width:1px;height:1px;opacity:0;pointer-events:none';
            const timeout = setTimeout(() => {
              frame.remove();
              reject();
            }, 30000);
            frame.onload = () => {
              clearTimeout(timeout);
              try {
                if (!frame.contentWindow) throw Error();
                frame.contentWindow.print();
                resolve('Impressão solicitada.');
              } catch {
                reject();
              } finally {
                setTimeout(() => frame.remove(), 60000);
              }
            };
            frame.srcdoc = html;
            document.body.appendChild(frame);
          }),
      );
    });
  }
  return (
    <>
      <LinkText
        label={mobile ? 'Compartilhar PDF' : 'Imprimir ou salvar em PDF'}
        disabled={busy}
        press={generate}
      />
      {!!info && (
        <Text accessibilityLiveRegion="polite" style={s.muted}>
          {info}
        </Text>
      )}
    </>
  );
}
export function Annual({ year }: { year: number }) {
  const { s } = useTheme(),
    { accounts, entries, amount } = useLedger(),
    [open, toggle] = useState(false);
  if (!open)
    return (
      <LinkText
        label={'Relatório anual · ' + year}
        press={() => toggle(true)}
      />
    );
  const r = annualReport(accounts, entries, year);
  const details: [string, number][] = [
    ...r.banks,
    ...r.wealth.map((m): [string, number] => [
      'Patrimônio · ' + monthName(m.month),
      m.net,
    ]),
  ];
  const title =
    'Consolidado de ' +
    year +
    ' · ' +
    (r.complete ? '31/12/' + year : 'parcial até ' + dateText(r.cutoff));
  return (
    <Card>
      <Text style={s.title}>{title}</Text>
      {r.wealth.length ? (
        <>
          <Text style={s.muted}>
            Todas as contas · saldos por instituição e evolução patrimonial.
            Confira os valores com os informes oficiais.
          </Text>
          {details.map(([label, value], i) => (
            <Text key={i} style={s.body}>
              {label} · {amount(value)}
            </Text>
          ))}
          <Text style={s.label}>Despesas anuais</Text>
          {byCategory(r.rows)
            .filter((c) => c.value)
            .map((c) => (
              <Text key={c.category} style={s.body}>
                {c.category} · {amount(c.value)}
              </Text>
            ))}
          <Pdf rows={r.rows} title={title} details={details} />
        </>
      ) : (
        <Text style={s.muted}>Ano futuro.</Text>
      )}
      <LinkText label="Recolher relatório" press={() => toggle(false)} />
    </Card>
  );
}
