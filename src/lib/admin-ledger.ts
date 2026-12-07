// Usado só pelas server functions do Admin (recebe o client com service role).

/** Registra no extrato da Carteira um ajuste feito pelo Admin (best-effort). */
export async function logAdminLedger(
  admin: unknown,
  profileId: string,
  amount: number,
  balance: number,
  reason = "Ajuste da administração",
) {
  if (!amount) return;
  try {
    await (admin as { from: (t: string) => { insert: (r: unknown) => Promise<unknown> } })
      .from("arlys_ledger")
      .insert({ profile_id: profileId, amount, reason, balance });
  } catch {
    /* tabela ainda não criada: o saldo já foi ajustado */
  }
}
