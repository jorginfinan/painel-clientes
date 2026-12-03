// A Central de Atendimento busca os lembretes de hoje (a mesma fila de /admin/lembretes) e manda sozinha pelo
// WhatsApp, um por telefone. Os que já saíram hoje (pelo botão ou pela Central) ficam de fora.
import { autorizar } from "@/lib/central";
import { hoje } from "@/lib/format";
import { montarFilaHoje } from "@/lib/lembrete";
import * as db from "@/lib/db";

export async function GET(req: Request) {
  const negado = autorizar(req);
  if (negado) return negado;
  const [clientes, sistemas, pagamentos, enviados] = await Promise.all([
    db.listClientes(), db.listSistemas(), db.listPagamentos(), db.listLembretes(),
  ]);
  const hj = hoje();
  const jaSaiu = (pagamentoId: string, tipo: string, tel: string) =>
    enviados.some((l) => l.pagamento_id === pagamentoId && l.tipo === tipo && l.telefone === tel && l.data === hj);

  const itens = montarFilaHoje(clientes, sistemas, pagamentos).flatMap((i) =>
    i.telefones
      .filter((tel) => !jaSaiu(i.pagamentoId, i.tipo, tel))
      .map((tel) => ({
        id: `${i.pagamentoId}|${i.tipo}|${tel}|${hj}`,
        pagamentoId: i.pagamentoId, tipo: i.tipo, telefone: tel,
        cliente: i.clienteNome, sistema: i.sistemaNome, descricao: i.descricao,
        valor: i.valor, vencimento: i.vencimento, texto: i.texto,
      }))
  );
  return Response.json({ hoje: hj, itens });
}
