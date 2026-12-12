// Atualização do Vyntenial: pergunta ao servidor da Mayvis AI qual é a versão mais nova e compara com a que está instalada.
export interface InfoVersao { numero: number; tag: string; notas: string; tamanho: number; sha256: string; url: string }

/** Número do build (run do CI) gravado no app na hora de compilar. 0 = desenvolvimento/demonstração. */
export const BUILD: number = (() => {
  const bruto = (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_BUILD;
  const n = Number(bruto);
  return Number.isInteger(n) && n > 0 ? n : 0;
})();

export const haNovaVersao = (instalada: number, nova: number | undefined | null): boolean => instalada > 0 && !!nova && nova > instalada;

/** Passou tempo suficiente desde a última conferência? */
export const precisaConferir = (ultimo: number, agora: number, horas = 6): boolean => !ultimo || agora - ultimo >= horas * 3_600_000 || agora < ultimo;

/** Só aceita o instalador publicado neste repositório (nome novo e antigo, na transição) e com SHA-256.
 *  Sem hash ou fora desse endereço, a atualização é recusada (nunca baixa "no escuro"). */
const URL_DA_ATUALIZACAO = /^https:\/\/github\.com\/tonysantquees95-code\/(?:vyntenial|vyntem)\/releases\/download\/[^/\s?#]+\/(?:vyntenial|vyntem)(?:setup)?\.(?:apk|exe)$/i;
export const TAMANHO_MAXIMO_DA_ATUALIZACAO = 512 * 1024 * 1024;
export function versaoValida(v: unknown): InfoVersao | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  if (typeof o.numero !== "number" || !Number.isInteger(o.numero) || typeof o.url !== "string") return null;
  if (!URL_DA_ATUALIZACAO.test(o.url)) return null;
  if (typeof o.sha256 !== "string" || !/^[0-9a-f]{64}$/i.test(o.sha256)) return null;
  const tamanho = Number(o.tamanho) || 0;
  if (tamanho < 0 || tamanho > TAMANHO_MAXIMO_DA_ATUALIZACAO) return null;
  return {
    numero: o.numero, tag: String(o.tag ?? ""), notas: String(o.notas ?? "").slice(0, 600), tamanho,
    sha256: o.sha256.toLowerCase(), url: o.url,
  };
}

const REPOSITORIO = "tonysantquees95-code/vyntenial";

/** Plano B: pergunta direto ao GitHub (o repositório do Vyntenial é público), caso o servidor da Mayvis AI não responda. */
export async function versaoDoGithub(app: "vyntem-android" | "vyntem-windows"): Promise<InfoVersao | null> {
  const r = await fetch(`https://api.github.com/repos/${REPOSITORIO}/releases/latest`, { cache: "no-store", headers: { Accept: "application/vnd.github+json" } });
  if (!r.ok) return null;
  const o = (await r.json()) as { tag_name?: string; body?: string; assets?: { name?: string; size?: number; digest?: string; browser_download_url?: string }[] };
  const m = /^v?1\.(\d+)$/.exec(o.tag_name ?? "");
  const esperado = app === "vyntem-android" ? /^(?:vyntenial|vyntem)\.apk$/i : /^(?:vyntenial|vyntem)setup\.exe$/i;
  const arq = (o.assets ?? []).find((a) => esperado.test(a.name ?? ""));
  if (!m || !arq) return null;
  const dig = String(arq.digest ?? "");
  return versaoValida({ numero: Number(m[1]), tag: o.tag_name, notas: o.body, tamanho: arq.size, sha256: dig.toLowerCase().startsWith("sha256:") ? dig.slice(7) : "", url: arq.browser_download_url });
}

export async function procurarVersao(servidor: string, app: "vyntem-android" | "vyntem-windows"): Promise<InfoVersao | null> {
  try {
    const r = await fetch(`${servidor}/atualizacao?app=${app}`, { cache: "no-store" });
    if (r.ok) { const v = versaoValida(await r.json()); if (v) return v; }
  } catch { /* cai para o GitHub */ }
  try {
    const v = await versaoDoGithub(app);
    if (v) return v;
  } catch { /* sem internet */ }
  throw new Error("Não consegui consultar as atualizações agora. Confira a internet e tente de novo.");
}
