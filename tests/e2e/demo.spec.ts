import { test as base, expect, type Page } from '@playwright/test';

// Todo teste falha se a página lançar um erro ou registrar um no console.
const test = base.extend<{ errors: void }>({
  errors: [
    async ({ page }, run) => {
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      page.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text());
      });
      // Os exemplos dependem do dia atual. A data fixa mantém o resultado estável.
      await page.clock.setFixedTime(new Date('2026-12-22T12:00:00-03:00'));
      await run();
      expect(errors).toEqual([]);
    },
    { auto: true },
  ],
});

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const text = (page: Page, value: string | RegExp) =>
  page.getByText(value, { exact: true }).filter({ visible: true });

async function open(page: Page) {
  await page.goto('./');
  await button(page, 'Explorar demonstração').click();
  await expect(text(page, 'Saldo das contas')).toBeVisible();
}

async function startWithThousand(page: Page) {
  await open(page);
  await button(page, 'Agora não').click();
  await button(page, 'Reiniciar demonstração').click();
  await button(page, 'Começar só com R$ 1.000').click();
  await expect(text(page, 'R$ 1.000,00')).toBeVisible();
}

test('a entrada apresenta o app e abre a demonstração', async ({ page }) => {
  await page.goto('./');
  await expect(text(page, 'Planeje antes de gastar')).toBeVisible();
  await expect(page.getByText('Supabase')).toHaveCount(0);
  await button(page, 'Explorar demonstração').click();
  await expect(text(page, 'Conheça o MeuBolso em 4 passos')).toBeVisible();
});

test('o tour percorre os quatro passos e volta ao Início', async ({ page }) => {
  await open(page);
  await button(page, 'Começar').click();
  await expect(text(page, '1 de 4')).toBeVisible();
  for (const [step, title, path] of [
    ['2 de 4', 'E se eu comprar?', /\/despesa/],
    ['3 de 4', 'Para onde foi o dinheiro?', /\/dashboard$/],
    ['4 de 4', 'Limites e metas', /\/planejamento$/],
  ] as const) {
    await button(page, 'Próximo').click();
    await expect(text(page, step)).toBeVisible();
    await expect(text(page, title).first()).toBeVisible();
    await expect(page).toHaveURL(path);
  }
  await button(page, 'Concluir').click();
  await expect(page).toHaveURL(/\/meubolso-app\/$/);
  await expect(button(page, 'Fazer o tour')).toBeVisible();
});

test('as cinco abas abrem a tela correspondente', async ({ page }) => {
  await open(page);
  for (const [tab, title] of [
    ['Extrato', 'Extrato'],
    ['Dashboard', 'Dashboard'],
    ['Planejar', 'Planejamento'],
    ['Contas', 'Contas'],
    ['Início', 'Últimos lançamentos'],
  ]) {
    const link = page.getByRole('tab', { name: tab, exact: true });
    await link.click();
    await expect(link).toHaveAttribute('aria-selected', 'true');
    await expect(text(page, title).first()).toBeVisible();
  }
});

test('uma despesa reduz o saldo e a exclusão o recupera', async ({ page }) => {
  await startWithThousand(page);
  await button(page, 'Adicionar lançamento').click();
  await page.getByLabel('Valor (R$)').fill('45,00');
  await page.getByLabel('Descrição (opcional)').fill('Almoço de teste');
  await button(page, 'Salvar despesa').click();
  await expect(text(page, 'R$ 955,00')).toBeVisible();

  await text(page, 'Almoço de teste').click();
  await button(page, 'Excluir lançamento').click();
  await button(page, 'Confirmar exclusão').click();
  await expect(text(page, 'R$ 1.000,00')).toBeVisible();
  await expect(text(page, 'Almoço de teste')).toHaveCount(0);
});

test('um valor inválido não é salvo', async ({ page }) => {
  await startWithThousand(page);
  await button(page, 'Adicionar lançamento').click();
  await button(page, 'Salvar despesa').click();
  await expect(text(page, 'Digite um valor positivo, como 45,00.')).toBeVisible();
  await expect(page).toHaveURL(/\/despesa/);
});

test('a simulação não altera o saldo', async ({ page }) => {
  await startWithThousand(page);
  await button(page, 'Adicionar lançamento').click();
  await page.getByLabel('Valor (R$)').fill('300,00');
  await button(page, 'E se eu comprar? Simular').click();
  await expect(button(page, 'Converter em lançamento')).toBeVisible();
  await page.goBack();
  await expect(text(page, 'R$ 1.000,00')).toBeVisible();
});

test('ocultar valores esconde o saldo', async ({ page }) => {
  await startWithThousand(page);
  await button(page, 'Ocultar valores').click();
  await expect(text(page, 'R$ 1.000,00')).toHaveCount(0);
  await button(page, 'Mostrar valores').click();
  await expect(text(page, 'R$ 1.000,00')).toBeVisible();
});

test('a busca do extrato filtra por descrição', async ({ page }) => {
  await open(page);
  await page.getByRole('tab', { name: 'Extrato', exact: true }).click();
  await expect(text(page, 'Aluguel').first()).toBeVisible();
  await page.getByLabel('Buscar por descrição').fill('Cinema');
  await expect(text(page, 'Cinema').first()).toBeVisible();
  await expect(text(page, 'Aluguel')).toHaveCount(0);
});

test('o calendário abre pelo Início', async ({ page }) => {
  await open(page);
  await button(page, 'Abrir calendário').click();
  await expect(page).toHaveURL(/\/calendario$/);
  await expect(text(page, 'Calendário')).toBeVisible();
});

for (const [path, title] of [
  ['privacidade', 'Política de Privacidade'],
  ['termos', 'Termos de Uso'],
]) {
  test(`o endereço público /${path} responde sem erro`, async ({ page }) => {
    const response = await page.goto(path);
    expect(response?.status()).toBe(200);
    await expect(text(page, title).first()).toBeVisible();
  });
}
