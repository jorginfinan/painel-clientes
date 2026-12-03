// A Central avisa que mandou um lembrete: entra no mesmo registro do botão do WhatsApp (✓ em /admin/lembretes e não
// repete no dia). Repetir o aviso não duplica.
import { revalidatePath } from "next/cache";
import { autorizar } from "@/lib/central";
import { hoje } from "@/lib/format";
import * as db from "@/lib/db";

const TIPOS = ["aviso3", "dia", "atraso"] as const;

export async function POST(req: Request) {
  const negado = autorizar(req);
  if (negado) return negado;
  let corpo: { pagamentoId?: unknown; tipo?: unknown; telefone?: unknown };
  try {
    corpo = await req.json();
  } catch {
    return Response.json({ erro: "Corpo inválido." }, { status: 400 });
  }
  const { pagamentoId, tipo, telefone } = corpo ?? {};
  if (typeof pagamentoId !== "string" || typeof telefone !== "string" || !TIPOS.includes(tipo as (typeof TIPOS)[number])) {
    return Response.json({ erro: "Informe pagamentoId, tipo (aviso3, dia ou atraso) e telefone." }, { status: 400 });
  }
  if (!(await db.getPagamento(pagamentoId))) return Response.json({ erro: "Pagamento não encontrado." }, { status: 404 });

  const hj = hoje();
  const ja = (await db.listLembretes()).some(
    (l) => l.pagamento_id === pagamentoId && l.tipo === tipo && l.telefone === telefone && l.data === hj
  );
  if (!ja) await db.registrarLembrete({ pagamento_id: pagamentoId, tipo: tipo as (typeof TIPOS)[number], telefone });
  revalidatePath("/admin/lembretes");
  return Response.json({ ok: true });
}
