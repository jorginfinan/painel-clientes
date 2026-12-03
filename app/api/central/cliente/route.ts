// A Central de Atendimento pergunta a situação do cliente que está escrevendo no WhatsApp (o assistente responde com
// estes dados). Só devolve o que é do dono do telefone; sistema pausado = cobrança suspensa (fora de "a pagar").
import { autorizar, variacoesTelefone } from "@/lib/central";
import { buscarClientePorTelefone } from "@/lib/db";
import { carregarResumoCliente, type PagComSistema } from "@/lib/resumo-cliente";
import { estadoPag, hoje, recebidoDe, saldoDe } from "@/lib/format";

const diasEntre = (de: string, ate: string) =>
  Math.round((new Date(`${ate}T12:00:00`).getTime() - new Date(`${de}T12:00:00`).getTime()) / 86400000);

function situacao(p: PagComSistema, hj: string) {
  const estado = estadoPag(p);
  if (!p.vencimento) return "na conclusão do sistema";
  if (p.vencimento < hj) return `atrasada há ${diasEntre(p.vencimento, hj)} dia(s)`;
  if (p.vencimento === hj) return "vence hoje";
  return estado === "parcial" ? "a vencer (já tem parte paga)" : "a vencer";
}

export async function GET(req: Request) {
  const negado = autorizar(req);
  if (negado) return negado;
  const telefone = new URL(req.url).searchParams.get("telefone") ?? "";
  if (telefone.replace(/\D/g, "").length < 10) return Response.json({ encontrado: false });

  const cliente = await buscarClientePorTelefone(variacoesTelefone(telefone));
  if (!cliente) return Response.json({ encontrado: false });

  const r = await carregarResumoCliente(cliente.id);
  const hj = hoje();
  return Response.json({
    encontrado: true,
    cliente: cliente.nome,
    hoje: hj,
    totais: { pago: r.geral.pago, aPagar: r.geral.restante, atrasado: r.geral.atrasado, suspenso: r.geral.suspenso },
    sistemas: r.porSistema.map((s) => ({
      nome: s.sistema.nome,
      situacao: s.sistema.status === "pausado" ? "pausado (cobrança suspensa até voltar)" : s.sistema.status === "concluido" ? "concluído" : "em andamento",
      pago: s.pago, aPagar: s.restante, atrasado: s.atrasado,
    })),
    emAberto: r.emAberto.slice(0, 20).map((p) => ({
      sistema: p.sistema_nome, descricao: p.descricao, valor: saldoDe(p), vencimento: p.vencimento, situacao: situacao(p, hj),
    })),
    suspensos: r.suspensos.length ? { quantidade: r.suspensos.length, valor: r.geral.suspenso } : null,
    ultimosPagamentos: r.ultimosPagamentos.slice(0, 5).map((p) => ({
      sistema: p.sistema_nome, descricao: p.descricao, valorPago: recebidoDe(p), data: p.data_pagamento,
    })),
  });
}
