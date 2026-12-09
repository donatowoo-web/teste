// Títulos das páginas (SEO técnico, ponto 8). Funções puras, sem dependências, para poderem
// ser testadas com `npm test`.
//
// Padrão: «<título> | Evaplace».
//   - Nos artigos, casas e projetos, se o campo opcional «Título SEO» (`tituloSeo`) do Sanity
//     estiver preenchido, esse texto substitui o título normal só no <title> da página.
//   - Este código NUNCA corta o título: se passar de ~60 caracteres, a Google mostra-o cortado
//     e quem decide o que encurtar é o José, à mão, no Sanity (ver `npm run relatorio:titulos`).
//   - O og:title (partilha nas redes) não leva « | Evaplace» (decisão do ponto 5); ver tituloSocial
//     em app/lib/social.ts.

export const MARCA = "Evaplace";
export const SEPARADOR = " | ";
/** Limite a partir do qual a Google costuma cortar o título nos resultados. Só serve para avisar. */
export const LIMITE_TITULO = 60;

function limpar(v: unknown): string {
  return typeof v === "string" ? v.replace(/[\s ]+/g, " ").trim() : "";
}

/** Tira um « | Evaplace» (ou «| EVAPLACE») que já esteja no fim do texto. */
function semMarcaNoFim(texto: string): string {
  return texto.replace(/\s*\|\s*EVAPLACE\s*$/i, "").trim();
}

/**
 * Título final da página: `tituloSeo` (se estiver preenchido) ou `titulo`, seguido de « | Evaplace».
 * Se o texto já acabar em « | Evaplace» (em qualquer combinação de maiúsculas) não duplica a marca.
 * Não corta o texto.
 */
export function tituloPagina(titulo: string | null | undefined, tituloSeo?: string | null): string {
  const base = semMarcaNoFim(limpar(tituloSeo) || limpar(titulo));
  return base ? `${base}${SEPARADOR}${MARCA}` : MARCA;
}
