// Onde ficam os seus dados: só neste aparelho (localStorage). Nada sai daqui sem você pedir.
import { useMemo, useSyncExternalStore } from "react";
import { aplicarEntradas } from "./caixa.ts";
import { bancoVazio, limparBanco, type Banco, type Categoria, type Conta, type Lancamento, type Pendencia } from "./dados";
import * as Pend from "./pendencias.ts";
import { filtrarPorVisao, type Visao } from "./escopo.ts";

const CHAVE = "vyntem.dados";
const PREFIXO_QUARENTENA = CHAVE + ".corrompido.";
let avisoDeQuarentena = "";
let atual: Banco = carregar();
const ouvintes = new Set<() => void>();

/** Banco ilegível nunca é apagado em silêncio: o texto original vai para a quarentena (chave com data/hora)
 *  e a pessoa é avisada na tela. Só "Apagar todos os dados" remove também a quarentena. */
function guardarEmQuarentena(bruto: string): void {
  try {
    const chave = PREFIXO_QUARENTENA + new Date().toISOString();
    if (localStorage.getItem(chave) !== bruto) localStorage.setItem(chave, bruto);
    avisoDeQuarentena = "Seus dados guardados estavam ilegíveis e foram preservados numa cópia de segurança neste aparelho (quarentena). O Vyntenial começou com um banco vazio: se tiver um backup, restaure em Ajustes. Não apague os dados do app antes de falar com o suporte.";
  } catch { avisoDeQuarentena = "Seus dados guardados estavam ilegíveis e não consegui preservar uma cópia neste aparelho. O Vyntenial começou com um banco vazio: se tiver um backup, restaure em Ajustes."; }
}
function carregar(): Banco {
  let bruto: string | null = null;
  try { bruto = localStorage.getItem(CHAVE); } catch { return bancoVazio(); }
  if (!bruto) return bancoVazio();
  try {
    const obj: unknown = JSON.parse(bruto);
    if (!obj || typeof obj !== "object" || Array.isArray(obj)) throw new Error("banco não é um objeto");
    return limparBanco(obj);
  } catch { guardarEmQuarentena(bruto); return bancoVazio(); }
}
let ultimoErro = avisoDeQuarentena;
/** Mudança feita: guarda, avisa as telas e devolve um texto de erro se o aparelho não deixou guardar. */
function aplicar(novo: Banco): string {
  atual = novo;
  try { localStorage.setItem(CHAVE, JSON.stringify(atual)); ultimoErro = ""; } catch { ultimoErro = "Não consegui guardar: o espaço do app acabou. Apague lançamentos antigos ou fotos."; }
  ouvintes.forEach((f) => f());
  return ultimoErro;
}
export const bancoAtual = (): Banco => atual;
export const erroDeGravacao = (): string => ultimoErro;
export function assinarBanco(f: () => void): () => void { ouvintes.add(f); return () => { ouvintes.delete(f); }; }
export const useBanco = (): Banco => useSyncExternalStore(assinarBanco, bancoAtual);

// Pessoal × Negócio: qual lado a pessoa está olhando (vale para Início, Lançamentos, Gráficos, Contas e A pagar).
const CHAVE_VISAO = "vyntem.visao";
let visaoAtual: Visao = (() => { try { const v = localStorage.getItem(CHAVE_VISAO); return v === "pessoal" || v === "negocio" ? v : "tudo"; } catch { return "tudo"; } })();
const ouvintesVisao = new Set<() => void>();
export const visaoAtualDaPessoa = (): Visao => visaoAtual;
export function mudarVisao(v: Visao): void {
  visaoAtual = v; try { localStorage.setItem(CHAVE_VISAO, v); } catch { /* ok */ }
  ouvintesVisao.forEach((f) => f());
}
export const useVisao = (): Visao => useSyncExternalStore((f) => { ouvintesVisao.add(f); return () => { ouvintesVisao.delete(f); }; }, visaoAtualDaPessoa);
/** O banco só com o lado escolhido (para mostrar). Para mudar dados, as funções abaixo mexem no banco inteiro. */
export function useBancoDaVisao(): Banco {
  const banco = useBanco(), visao = useVisao();
  return useMemo(() => filtrarPorVisao(banco, visao), [banco, visao]);
}

export const salvarPendencia = (p: Pendencia): string => aplicar(Pend.salvarPendencia(atual, p));
export const removerPendencia = (id: string): string => aplicar(Pend.removerPendencia(atual, id));
export const pagarPendencia = (id: string, contaId: string, data: string): string => aplicar(Pend.pagar(atual, id, contaId, data));
export const desfazerPagamentoDaPendencia = (id: string): string => aplicar(Pend.desfazerPagamento(atual, id));

export const adicionarLancamentos = (ls: Lancamento[]): string => aplicar({ ...atual, lancamentos: [...atual.lancamentos, ...ls] });
export const atualizarLancamento = (l: Lancamento): string => aplicar({ ...atual, lancamentos: atual.lancamentos.map((x) => (x.id === l.id ? l : x)) });
export const removerLancamento = (id: string): string => aplicar({ ...atual, lancamentos: atual.lancamentos.filter((x) => x.id !== id) });
/** Apaga todas as parcelas de uma compra parcelada. */
export const removerGrupo = (grupo: string): string => aplicar({ ...atual, lancamentos: atual.lancamentos.filter((x) => x.parcela?.grupo !== grupo) });

export const salvarConta = (c: Conta): string => aplicar({ ...atual, contas: atual.contas.some((x) => x.id === c.id) ? atual.contas.map((x) => (x.id === c.id ? c : x)) : [...atual.contas, c] });
export const temLancamentos = (contaId: string): boolean => atual.lancamentos.some((l) => l.contaId === contaId || l.contaDestinoId === contaId);
/** Conta com histórico não some (os lançamentos ficariam sem dono): é arquivada e some só das listas de escolha. */
export function removerOuArquivarConta(id: string): "removida" | "arquivada" {
  if (temLancamentos(id)) { aplicar({ ...atual, contas: atual.contas.map((c) => (c.id === id ? { ...c, arquivada: true } : c)) }); return "arquivada"; }
  aplicar({ ...atual, contas: atual.contas.filter((c) => c.id !== id) });
  return "removida";
}
export const salvarCategoria = (c: Categoria): string => aplicar({ ...atual, categorias: atual.categorias.some((x) => x.id === c.id) ? atual.categorias.map((x) => (x.id === c.id ? c : x)) : [...atual.categorias, c] });
export const removerCategoria = (id: string): string => aplicar({ ...atual, categorias: atual.categorias.filter((c) => c.id !== id) });

/** Vendas pagas vindas da Mayvis AI: lança na conta "Caixa da loja" (sem duplicar). Devolve quantos lançamentos novos entraram. */
export function receberVendasDaLoja(entradas: unknown[]): number {
  const r = aplicarEntradas(atual, entradas);
  if (r.novos) aplicar(r.banco);
  return r.novos;
}

export const exportarBackup = (): string => JSON.stringify({ app: "vyntem", exportadoEm: new Date().toISOString(), ...atual });
/** Lê um backup colado. Devolve o texto do problema, ou "" se deu certo. */
export function importarBackup(texto: string): string {
  let obj: unknown;
  try { obj = JSON.parse(texto); } catch { return "Isso não parece um backup do Vyntenial."; }
  if (!obj || typeof obj !== "object" || (obj as { app?: unknown }).app !== "vyntem") return "Isso não parece um backup do Vyntenial.";
  const b = limparBanco(obj);
  if (!b.lancamentos.length && !(Array.isArray((obj as { lancamentos?: unknown }).lancamentos) && (obj as { lancamentos: unknown[] }).lancamentos.length === 0)) return "O backup está vazio ou estragado.";
  return aplicar(b);
}
export function apagarTudo(): string {
  // apagar de verdade inclui as cópias em quarentena (senão o dado "apagado" continuaria no aparelho)
  try { for (const k of Object.keys(localStorage)) if (k.startsWith(PREFIXO_QUARENTENA)) localStorage.removeItem(k); } catch { /* sem armazenamento */ }
  avisoDeQuarentena = "";
  return aplicar(bancoVazio());
}
