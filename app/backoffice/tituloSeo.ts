// Lógica do campo «Título SEO» do backoffice. Funções puras (sem React), para poderem ser
// testadas com `npm test`. O site já usa `tituloSeo` em app/lib/titulos.ts (tituloPagina), que a
// pré-visualização do campo também usa.

/** Tamanho ideal do Título SEO (a Google mostra ~60 caracteres contando « | Evaplace»). Só avisa. */
export const LIMITE_TITULO_SEO = 49;

/** Texto como vai para o Sanity: sem espaços nas pontas; vazio → undefined (campo não existe). */
export function limparTituloSeo(valor: string | null | undefined): string | undefined {
  const v = typeof valor === "string" ? valor.trim() : "";
  return v ? v : undefined;
}

/** Nº de caracteres que contam (os mesmos que vão ser gravados). */
export function contarTituloSeo(valor: string | null | undefined): number {
  return (limparTituloSeo(valor) ?? "").length;
}

export function tituloSeoExcedido(valor: string | null | undefined): boolean {
  return contarTituloSeo(valor) > LIMITE_TITULO_SEO;
}

/**
 * Parte do pedido ao Sanity para o Título SEO:
 *  - preenchido → `{ set: { tituloSeo } }`
 *  - vazio      → `{ unset: ["tituloSeo"] }` (apaga o campo, nunca grava string vazia)
 */
export function patchTituloSeo(valor: string | null | undefined):
  | { set: { tituloSeo: string }; unset?: undefined }
  | { set?: undefined; unset: string[] } {
  const v = limparTituloSeo(valor);
  return v ? { set: { tituloSeo: v } } : { unset: ["tituloSeo"] };
}
