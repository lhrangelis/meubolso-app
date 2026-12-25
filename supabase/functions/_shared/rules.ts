const bankRules: Record<'Receita' | 'Despesa', [RegExp, string][]> = {
  Receita: [
    [/\b(salary|payroll|salario|folha de pagamento|folha pagamento|portabilidade salario)\b/, 'Salário'],
    [/\b(cashback|cash back)\b/, 'Cashback'],
    [/\b(refund|reimbursement|reversal|estorno|reembolso|devolucao)\b/, 'Estornos'],
    [/\b(resgate|redemption)\b/, 'Resgates'],
    [/\b(interests?|dividends?|proceeds|rendimentos?|rendeu|juros|dividendos?|remuneracao)\b/, 'Rendimentos'],
    [/\b(vendas?|sales|merchant receipts|entrepreneurial activities)\b/, 'Vendas'],
    [/\b(government aid|retirement|aposentadoria|beneficio|inss)\b/, 'Benefícios'],
    [/\b(deposits?|deposito)\b/, 'Depósitos'],
  ],
  Despesa: [
    [/\b(credit card payment|pagamento (de )?fatura|fatura (do )?cartao)\b/, 'Fatura de cartão'],
    [/\b(fees?|tarifas?|juros|interests? charged|overdraft|encargos)\b/, 'Tarifas e juros'],
    [/\b(tax|taxes|impostos?|iof|iptu|ipva)\b/, 'Impostos'],
    [/\b(investments?|fixed income|mutual funds|aplicacao financeira|tesouro direto)\b/, 'Investimentos'],
    [/\b(pet supplies|pets?|petshop|petz|cobasi|veterinari[oa])\b/, 'Pets'],
    [/\b(healthcare|health|pharmacy|dentist|optometry|hospital|clinics?|saude|farmacia|drogaria|drogasil|dentista|laboratorio)\b/, 'Saúde'],
    [/\b(education|courses?|school|university|kindergarten|educacao|curso|escola|faculdade|universidade|udemy)\b/, 'Educação'],
    [/\b(telecommunications|internet|mobile|telefonia|celular|vivo|claro|tim)\b/, 'Telefonia e internet'],
    [/\b(streaming|subscriptions?|assinatura|netflix|spotify|prime video|disney plus|youtube premium)\b/, 'Assinaturas'],
    [/\b(travel|airlines?|accommodation|hotel|hospedagem|viagens|airbnb)\b/, 'Viagens'],
    [/\b(food|drinks|groceries|grocery|restaurants?|eating out|supermercado|supermercados|alimentacao|padaria|lanchonete|pizzaria|restaurante|ifood|i food|uber eats|mcdonalds|burger king|acougue|hortifruti)\b/, 'Alimentação'],
    [/\b(transportation|transport|automotive|taxi|fuel|parking|gas stations?|combustivel|estacionamento|pedagio|uber|99app|99pop|posto de gasolina)\b/, 'Transporte'],
    [/\b(shopping|clothing|electronics|toys|bookstore|sports goods|office supplies|compras|vestuario|mercado livre|mercadolivre|shopee|amazon|magalu)\b/, 'Compras'],
    [/\b(housing|rent|houseware|mortgage|utilities|water|electricity|gas|moradia|aluguel|condominio|energia eletrica|saneamento)\b/, 'Moradia'],
    [/\b(entertainment|leisure|cinema|recreation|lazer|gaming|theater|concerts|museums|wellness|gyms?|academia)\b/, 'Lazer'],
    [/\b(donations?|doacao)\b/, 'Doações'],
    [/\b(insurance|seguros?)\b/, 'Seguros'],
    [/\b(withdrawal|saque)\b/, 'Saques'],
    [/^(digital services|services|servicos)$/, 'Serviços'],
  ],
};

const bankText = (text: string) => text.normalize('NFD').toLowerCase()
  .replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

export function bankSignals(row: {
  title: string; cents: number; group: string; categoryId?: string;
  operation?: string; merchant?: string;
}) {
  const kind = row.cents > 0 ? 'Receita' : 'Despesa';
  const group = bankText(row.group);
  const title = bankText(row.title);
  const merchant = bankText(row.merchant ?? '');
  const operation = bankText(row.operation ?? '');
  const signals = [group, operation, title].join(' ');
  const own = /\b(same person|mesma titularidade|entre contas proprias)\b/.test(signals);
  const pix = /\bpix\b/.test(signals);
  const transfer = own || pix || row.categoryId?.startsWith('05') ||
    /\b(transfers?|transferencias?|ted|doc)\b/.test(signals);
  const generic = /^(pix|transferencia|pagamento|compra|deposito|movimento bancario)( enviado| recebido| via pix)?$/.test(title);
  const matchRule = (text: string) => bankRules[kind].find(([rule]) => rule.test(text))?.[1];
  const suggestions = [
    [matchRule(group), 'Pluggy'],
    [matchRule(operation), 'Operação'],
    [matchRule(merchant), 'Estabelecimento'],
    [matchRule(title), 'Descrição'],
  ];
  const neutral = pix ? (row.cents > 0 ? 'Pix recebidos' : 'Pix enviados')
    : (row.cents > 0 ? 'Transferências recebidas' : 'Transferências enviadas');
  if (transfer) suggestions.push([neutral, 'Tipo de movimento']);
  return { suggestions, merchant, own, generic };
}
