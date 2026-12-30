export type LegalDoc = 'privacidade' | 'termos';
export type Section = { title: string; text: string[]; links?: [label: string, url: string][] };
type Operator = { name?: string; contact?: string };

export const legalUpdated = '29/12/2026';
export const legalTitles: Record<LegalDoc, string> = {
  privacidade: 'Política de Privacidade',
  termos: 'Termos de Uso',
};
export const legalDoc = (path: string): LegalDoc | null =>
  path === '/privacidade' ? 'privacidade' : path === '/termos' ? 'termos' : null;

// Quem instala o projeto responde pela própria instalação e informa nome e contato.
export function legalSections(doc: LegalDoc, operator: Operator): Section[] {
  const name = operator.name?.trim();
  const contact = operator.contact?.trim();
  const reach = contact
    ? `Fale com ${name || 'o responsável'} por ${contact}.`
    : 'O canal de contato desta instalação ainda não foi informado.';
  return doc === 'privacidade' ? privacy(name, reach) : terms(name, reach);
}
export const legalReady = (operator: Operator) => !!(operator.name?.trim() && operator.contact?.trim());

const privacy = (name: string | undefined, reach: string): Section[] => [
  {
    title: 'Em resumo',
    text: [
      'O MeuBolso usa seus dados para mostrar e organizar suas finanças. Não vende dados, não exibe anúncios e não usa ferramentas de rastreamento.',
      'Conectar um banco e receber avisos são opcionais. Você pode excluir sua conta pelo próprio app.',
    ],
  },
  {
    title: 'Quem responde pelos dados',
    text: [
      (name
        ? `${name} é o responsável por esta instalação do MeuBolso e controlador dos dados, nos termos da LGPD (Lei nº 13.709/2018).`
        : 'O responsável por esta instalação do MeuBolso é o controlador dos dados, nos termos da LGPD (Lei nº 13.709/2018).') +
        ' ' + reach,
      'O código do MeuBolso é aberto. Quem instala uma cópia em servidor próprio responde pelos dados dela.',
    ],
  },
  {
    title: 'Dados que tratamos',
    text: [
      'Cadastro: e-mail e senha. A senha é guardada pelo serviço de acesso em formato que não permite lê-la. Se você entra com o Google, recebemos seu e-mail, um identificador e os dados básicos do perfil, como nome e foto.',
      'Finanças: contas, saldos, lançamentos, categorias, tags, cartões, faturas, orçamentos e metas. Não pedimos número de cartão nem senha de banco.',
      'Banco conectado: nome da instituição, saldo, validade da autorização e movimentações, com data, valor, descrição e categoria. As descrições podem citar outras pessoas, como em um Pix.',
      'Espaços compartilhados: nome do espaço, participantes, e-mails convidados e itens que cada pessoa decidiu compartilhar.',
      'Avisos: identificador do aparelho para notificações, tipo e horário de cada aviso.',
      'Registros técnicos: os serviços que hospedam o app podem registrar endereço IP, horário e tipo de aparelho por segurança.',
      'A biometria é verificada pelo próprio aparelho. O MeuBolso não recebe sua digital nem seu rosto.',
    ],
  },
  {
    title: 'Para que usamos',
    text: [
      'Para prestar o serviço que você pediu: criar o acesso, guardar e sincronizar lançamentos, calcular saldos e previsões e gerar relatórios. A base legal é a execução do contrato.',
      'Para importar dados do banco e enviar notificações, somente se você ativar. A base legal é o seu consentimento, que pode ser retirado a qualquer momento.',
      'Para proteger as contas e prevenir abuso. A base legal é o legítimo interesse.',
      'As sugestões e previsões são cálculos sobre os seus registros. Não há decisão automática sobre crédito nem criação de perfil para publicidade.',
    ],
  },
  {
    title: 'Com quem os dados são compartilhados',
    text: [
      'Supabase: hospeda o acesso, o banco de dados e as funções do servidor.',
      'Pluggy: faz a conexão com o banco, se você ativar. A autorização é dada nos canais da Pluggy e da instituição. O MeuBolso não recebe a senha do banco.',
      'Google: confirma sua identidade no login com o Google e entrega notificações no Android.',
      'Expo: encaminha as notificações remotas. O texto é genérico, sem valores, descrições nem nome do banco, e vai com identificadores internos para abrir a tela certa.',
      'GitHub: hospeda a demonstração pública na web.',
      'Participantes dos seus espaços: veem o nome e o valor dos saldos, limites disponíveis e orçamentos que você vincular, nunca o seu extrato. O administrador vê seu e-mail.',
      'Também podemos fornecer dados quando a lei ou uma ordem judicial exigir. Alguns desses serviços podem tratar dados fora do Brasil, conforme os termos de cada um.',
    ],
    links: [
      ['Privacidade no Supabase', 'https://supabase.com/privacy'],
      ['Privacidade na Pluggy', 'https://www.pluggy.ai/legal'],
      ['Privacidade no Google', 'https://policies.google.com/privacy'],
      ['Privacidade no Expo', 'https://expo.dev/privacy'],
      ['Privacidade no GitHub', 'https://docs.github.com/pt/site-policy/privacy-policies/github-general-privacy-statement'],
    ],
  },
  {
    title: 'O que fica no seu aparelho',
    text: [
      'Uma cópia criptografada dos dados, para uso sem internet, e suas preferências. Ela continua no aparelho depois de Sair, para agilizar o próximo acesso. Para removê-la, exclua a conta ou limpe os dados do app.',
      'No celular com biometria, a sessão fica no armazenamento protegido do sistema. No navegador, a sessão termina ao fechar ou recarregar a página.',
      'Arquivos CSV e OFX são lidos no aparelho. Só os lançamentos que você confirmar são salvos. Relatórios exportados ficam sob seu cuidado.',
      'Na demonstração, os lançamentos são fictícios e não são enviados a um servidor. Só as preferências ficam no navegador.',
    ],
  },
  {
    title: 'Por quanto tempo guardamos',
    text: [
      'Cadastro e finanças ficam guardados enquanto a conta existir. Você pode excluir lançamentos a qualquer momento.',
      'Convites valem por sete dias. O registro vencido pode permanecer até ser cancelado ou até o fim do espaço ou da conta convidada. Mantemos os 30 avisos bancários mais recentes.',
      'Ao desvincular um banco, você escolhe manter ou apagar os lançamentos importados. Se mantiver, o vínculo técnico também é guardado para evitar duplicações ao reconectar.',
      'Ao excluir a conta, seu acesso e seus dados são apagados do banco de dados em uso. Registros técnicos e cópias de segurança dos fornecedores podem durar mais, pelos prazos deles.',
    ],
  },
  {
    title: 'Seus direitos',
    text: [
      'Você pode pedir confirmação do tratamento, acesso, correção, portabilidade, exclusão, informação sobre compartilhamento e revisão do consentimento, além de se opor a um uso irregular.',
      'No app: corrija seus lançamentos nas telas, exporte a seleção no Extrato, desative avisos nas Preferências do sino e use Excluir conta no fim do Início.',
      'Excluir a conta interrompe a sincronização, mas não cancela a autorização dada à Pluggy. Revogue-a também nos canais da Pluggy ou do banco.',
      reach + ' Você também pode apresentar uma reclamação à Autoridade Nacional de Proteção de Dados (ANPD).',
    ],
    links: [['Abrir site da ANPD', 'https://www.gov.br/anpd/pt-br']],
  },
  {
    title: 'Segurança',
    text: [
      'A comunicação com o servidor é criptografada, e as regras do banco de dados limitam cada pessoa aos próprios registros e ao que foi compartilhado com ela. O app também bloqueia ou encerra a sessão por inatividade.',
      'Nenhum sistema é totalmente seguro. Use uma senha exclusiva e proteja seu aparelho. Se houver um incidente com risco relevante aos seus dados, você será avisado conforme a lei.',
    ],
  },
  {
    title: 'Idade e mudanças',
    text: [
      'O MeuBolso é destinado a maiores de 18 anos. Se soubermos que um menor criou uma conta, ela poderá ser excluída.',
      'Esta política pode mudar junto com o app. A data no início indica a versão atual. Se um novo uso depender do seu consentimento, ele será pedido antes.',
    ],
  },
];

const terms = (name: string | undefined, reach: string): Section[] => [
  {
    title: 'O serviço',
    text: [
      'O MeuBolso ajuda a registrar, organizar e planejar finanças pessoais.' +
        (name ? ` Esta instalação é mantida por ${name}.` : '') +
        ' Ao criar uma conta ou entrar com o Google, você concorda com estes termos.',
      'O app não é banco, corretora nem instituição de pagamento. Ele não guarda nem movimenta dinheiro.',
    ],
  },
  {
    title: 'Sua conta',
    text: [
      'É preciso ter 18 anos ou mais, informar um e-mail seu e manter a senha em segredo. Avise se suspeitar de uso indevido.',
      'Você pode excluir a conta quando quiser, no fim do Início. A exclusão é definitiva. Se quiser guardar seus lançamentos, exporte o Extrato antes.',
    ],
  },
  {
    title: 'Cálculos e previsões',
    text: [
      'Saldos, calendário, simulações e valor disponível por dia são estimativas feitas com o que está registrado. Um dado ausente, atrasado ou errado muda o resultado.',
      'O conteúdo é informativo. Não é recomendação de investimento, crédito, contabilidade ou imposto. Confira valores e vencimentos na instituição antes de decidir ou pagar.',
    ],
  },
  {
    title: 'Conexão com bancos',
    text: [
      'A conexão é opcional, só para consulta, e depende da Pluggy, da instituição e da sua autorização. Conecte apenas contas suas.',
      'Os dados podem chegar com atraso, incompletos ou ficar indisponíveis. O extrato oficial é o da sua instituição.',
    ],
  },
  {
    title: 'Avisos',
    text: [
      'Notificações são uma ajuda e podem atrasar ou não chegar. Elas não substituem a conferência dos seus vencimentos.',
    ],
  },
  {
    title: 'Espaços compartilhados',
    text: [
      'Convide somente quem você conhece e compartilhe apenas o necessário. Quem administra um espaço pode remover participantes ou encerrá-lo.',
    ],
  },
  {
    title: 'Uso adequado',
    text: [
      'Não tente acessar dados de outras pessoas, burlar a segurança, sobrecarregar o serviço ou usá-lo para fins ilegais. O acesso pode ser suspenso nesses casos, com aviso sempre que possível.',
      'Se encontrar uma falha de segurança, comunique em particular, sem expor dados de ninguém.',
    ],
  },
  {
    title: 'Disponibilidade e custo',
    text: [
      'O MeuBolso é gratuito nesta versão e está em desenvolvimento. Pode haver erros, interrupções e mudanças. Mantenha uma cópia do que for importante.',
      'Se o serviço for encerrado, haverá aviso prévio sempre que possível, para que você exporte seus lançamentos.',
    ],
  },
  {
    title: 'Responsabilidade',
    text: [
      'Falhas de bancos e de outros serviços fora do nosso controle podem afetar o app. Nada nestes termos exclui responsabilidades ou direitos garantidos por lei, inclusive os do Código de Defesa do Consumidor.',
    ],
  },
  {
    title: 'Código aberto',
    text: [
      'O código do MeuBolso está no GitHub e segue a licença do repositório. Estes termos tratam do uso do serviço. Seus dados continuam sendo seus.',
    ],
    links: [['Ver o código no GitHub', 'https://github.com/lhrangelis/meubolso-app']],
  },
  {
    title: 'Mudanças, lei e contato',
    text: [
      'Estes termos podem mudar. A data no início indica a versão atual. Se não concordar com uma mudança, você pode excluir a conta.',
      'Aplica-se a lei brasileira. O consumidor pode recorrer à Justiça no lugar onde mora.',
      reach,
    ],
  },
];
