// Integração com a Central de Atendimento (WhatsApp da Koryva): a Central consulta a situação financeira do cliente
// pelo telefone de quem está escrevendo e busca os lembretes de cobrança do dia para mandar sozinha.
//
//   GET  /api/central/cliente?telefone=55DDNNNNNNNNN  → situação do cliente (ou { encontrado: false })
//   GET  /api/central/lembretes                       → os lembretes de hoje que ainda não saíram
//   POST /api/central/lembretes/enviado               → marca como enviado (o mesmo registro do botão do WhatsApp)
//
// Protegido pela chave CENTRAL_TOKEN (gerada na Central → Empresa → Sistema financeiro; a MESMA nos dois lados).
// Sem a variável configurada, as rotas respondem 503. O proxy.ts deixa /api/central/ passar sem login.
import { timingSafeEqual } from "node:crypto";

export function autorizar(req: Request): Response | null {
  const esperado = process.env.CENTRAL_TOKEN?.trim();
  if (!esperado) return Response.json({ erro: "Integração com a Central não configurada (CENTRAL_TOKEN)." }, { status: 503 });
  const recebido = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
  const a = Buffer.from(recebido);
  const b = Buffer.from(esperado);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return Response.json({ erro: "Chave inválida." }, { status: 401 });
  return null;
}

/**
 * Formas do mesmo celular: com e sem o 9 depois do DDD. O WhatsApp de contas antigas ficou sem o 9, então o número
 * que a Central recebe pode não bater com o cadastrado aqui.
 */
export function variacoesTelefone(raw: string): string[] {
  let d = raw.replace(/\D/g, "");
  if (d.length === 10 || d.length === 11) d = "55" + d;
  const formas = new Set([d]);
  if (d.startsWith("55") && d.length === 13 && d[4] === "9") formas.add(d.slice(0, 4) + d.slice(5));
  if (d.startsWith("55") && d.length === 12 && /[6-9]/.test(d[4])) formas.add(d.slice(0, 4) + "9" + d.slice(4));
  return [...formas];
}
