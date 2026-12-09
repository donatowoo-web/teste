// Meta descriptions (SEO técnico, ponto 3). Funções puras, sem dependências, para
// poderem ser testadas com `npm test`.
//
// Regra para os artigos do blog:
//   1. campo «Resumo» do Sanity (`excerpt`), se estiver preenchido;
//   2. senão, o 1.º parágrafo com pelo menos 80 caracteres, ignorando títulos, listas,
//      legendas e blocos de HTML/CSS;
//   3. em qualquer caso, se passar de 160 caracteres, corta-se a cerca de 155 numa
//      palavra inteira (com «…» no fim, nunca a meio de uma palavra).

export const MINIMO_PARAGRAFO = 80;
export const MAXIMO_DESCRICAO = 160;
export const ALVO_CORTE = 155;

/** Junta espaços, tabs, quebras de linha e espaços não separáveis num só espaço. */
export function normalizar(texto: string | null | undefined): string {
  return (texto ?? "").replace(/[\s ]+/g, " ").trim();
}

/**
 * Devolve o texto inteiro se tiver até 160 caracteres; senão corta a cerca de 155,
 * na última palavra inteira, e acrescenta «…».
 */
export function cortarDescricao(
  texto: string | null | undefined,
  maximo: number = MAXIMO_DESCRICAO,
  alvo: number = ALVO_CORTE
): string {
  const t = normalizar(texto);
  if (t.length <= maximo) return t;
  let corte = t.lastIndexOf(" ", alvo);
  if (corte <= 0) {
    // Palavra enorme logo no início: espera-se pelo fim dela em vez de a partir ao meio.
    corte = t.indexOf(" ", alvo);
    if (corte < 0) corte = t.length;
  }
  const inicio = t.slice(0, corte).replace(/[\s,;:.\-–—(\[“"'«]+$/u, "");
  return `${inicio}…`;
}

type Span = { _type?: string; text?: string; marks?: string[] };
type Bloco = {
  _type?: string;
  style?: string;
  listItem?: string;
  children?: Span[];
};

const LEGENDA = /^(fonte|imagem|foto|fotografia|legenda|figura|crédito|créditos)\s*[:\-–]/i;
const TEM_HTML = /<\/?[a-z][^>]*>/i;

/** O texto de um bloco do Portable Text, com os espaços normalizados. */
function textoDoBloco(bloco: Bloco): string {
  return normalizar(
    (bloco.children ?? [])
      .filter((c) => c._type === undefined || c._type === "span")
      .map((c) => c.text ?? "")
      .join("")
  );
}

/** Verdadeiro se todos os troços com texto do bloco têm a marca indicada. */
function todoComMarca(bloco: Bloco, marca: string): boolean {
  const troços = (bloco.children ?? []).filter((c) => normalizar(c.text).length > 0);
  return troços.length > 0 && troços.every((c) => (c.marks ?? []).includes(marca));
}

/**
 * O 1.º parágrafo de um artigo (Portable Text) que serve de description: texto normal
 * (não título, não lista, não HTML/CSS), com pelo menos 80 caracteres e que não pareça
 * uma legenda (começa por «Fonte:», «Imagem:»…, ou está todo em itálico).
 * Devolve "" se não houver nenhum.
 */
export function primeiroParagrafo(corpo: unknown): string {
  if (!Array.isArray(corpo)) return "";
  for (const b of corpo as Bloco[]) {
    if (!b || b._type !== "block") continue;
    if (b.style && b.style !== "normal") continue; // títulos, citações, html...
    if (b.listItem) continue; // listas
    const texto = textoDoBloco(b);
    if (texto.length < MINIMO_PARAGRAFO) continue;
    if (TEM_HTML.test(texto) || texto.startsWith(":root") || texto.startsWith("*{")) continue;
    if (LEGENDA.test(texto)) continue;
    if (todoComMarca(b, "em") && texto.length < 200) continue; // legenda em itálico
    if (todoComMarca(b, "strong") && texto.length < 120) continue; // «título» a negrito
    return texto;
  }
  return "";
}

/** Description de um artigo: Resumo; se vazio, o 1.º parágrafo. "" se não houver nenhum. */
export function descricaoDoArtigo(post: { excerpt?: string | null; body?: unknown }): string {
  const resumo = normalizar(post.excerpt);
  if (resumo) return cortarDescricao(resumo);
  return cortarDescricao(primeiroParagrafo(post.body));
}

const ENTIDADES: Record<string, string> = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&nbsp;": " ",
};

/** O 1.º <p> com pelo menos 80 caracteres de um bloco de HTML (ignora <style>, <script> e comentários). */
export function primeiroParagrafoHtml(html: string | null | undefined): string {
  if (!html) return "";
  const limpo = html.replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>|<!--[\s\S]*?-->/gi, "");
  for (const m of limpo.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)) {
    const texto = normalizar(
      m[1].replace(/<[^>]+>/g, " ").replace(/&(?:amp|lt|gt|quot|#39|nbsp);/g, (e) => ENTIDADES[e])
    );
    if (texto.length >= MINIMO_PARAGRAFO) return texto;
  }
  return "";
}
