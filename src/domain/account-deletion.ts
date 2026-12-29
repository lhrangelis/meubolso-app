export type Reply = { status: number; body: Record<string, unknown> };
// Sem resposta do servidor, a chamada rejeita a promessa.
export type Send = (path: string, token: string | null, body?: object) => Promise<Reply>;
export type Outcome =
  | 'deleted' | 'password' | 'other' | 'limit' | 'unavailable' | 'offline' | 'unknown' | 'failed';

export const outcomes: Record<Exclude<Outcome, 'deleted'>, string> = {
  password: 'Senha incorreta. Nada foi apagado.',
  other: 'Você escolheu outra conta Google. Nada foi apagado.',
  limit: 'Muitas tentativas. Aguarde alguns minutos. Nada foi apagado.',
  unavailable: 'A exclusão ainda não está disponível neste servidor. Nada foi apagado.',
  offline: 'Não foi possível confirmar sua identidade. Confira a conexão. Nada foi apagado.',
  unknown: 'Não foi possível confirmar se a conta foi excluída. Saia e tente entrar novamente para verificar.',
  failed: 'Não foi possível excluir a conta. Nada foi apagado. Tente novamente.',
};

const code = ({ body }: Reply) => body.error_code ?? body.code;

export async function passwordProof(email: string, password: string, send: Send) {
  const reply = await send('/auth/v1/token?grant_type=password', null, { email, password });
  if (reply.status === 200) return reply.body;
  if (reply.status === 429) return 'limit' as const;
  return code(reply) === 'invalid_credentials' ? 'password' as const : 'offline' as const;
}

// A nova entrada serve só para esta exclusão. A sessão em uso no app não é trocada.
export async function deleteWith(
  proof: Record<string, unknown>, owner: string, send: Send,
): Promise<Outcome> {
  const token = typeof proof.access_token === 'string' ? proof.access_token : '';
  if (!token) return 'offline';
  const close = () => send('/auth/v1/logout?scope=local', token, {}).catch(() => undefined);
  if ((proof.user as { id?: string } | undefined)?.id !== owner) {
    await close();
    return 'other';
  }
  const reply = await send('/rest/v1/rpc/financas_delete_account', token, {}).catch(() => null);
  if (reply && reply.status >= 200 && reply.status < 300) return 'deleted';
  // Sem resposta clara, o servidor pode ter concluído. Consulta se o usuário ainda existe.
  if (!reply || reply.status >= 500) {
    const user = await send('/auth/v1/user', token).catch(() => null);
    if (user && ['user_not_found', 'session_not_found'].includes(String(code(user)))) return 'deleted';
    if (user?.status !== 200) return 'unknown';
    // Um pedido sem resposta ainda pode estar em andamento.
    if (!reply || reply.status === 504) return 'unknown';
  }
  await close();
  return reply.status === 404 || code(reply) === 'PGRST202' ? 'unavailable' : 'failed';
}
