// Funções puras usadas pelo sitemap (app/sitemap.ts). Sem dependências, para
// poderem ser testadas com `npm test`.

export const BASE_URL = "https://www.evaplace.pt";

/**
 * URL final de uma página: https://www.evaplace.pt/<caminho>/ — sempre com
 * barra no fim (é o único endereço que responde 200 sem redirecionar, porque
 * o site é exportado com trailingSlash) e com cada troço codificado (os
 * slugs do Sanity podem ter acentos, ex.: «construção-em-aço»).
 */
export function urlFinal(...partes: string[]): string {
  const troços = partes
    .flatMap((p) => p.split("/"))
    .filter((t) => t.length > 0)
    .map((t) => encodeURIComponent(t));
  return troços.length > 0 ? `${BASE_URL}/${troços.join("/")}/` : `${BASE_URL}/`;
}

/** Converte o `_updatedAt` do Sanity numa data; devolve undefined se não for válido. */
export function dataSanity(valor: string | null | undefined): Date | undefined {
  if (!valor) return undefined;
  const d = new Date(valor);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

/** A data mais recente de uma lista (ignora as que faltam). Undefined se não houver nenhuma. */
export function maisRecente(datas: Array<Date | undefined>): Date | undefined {
  let melhor: Date | undefined;
  for (const d of datas) {
    if (d && (!melhor || d.getTime() > melhor.getTime())) melhor = d;
  }
  return melhor;
}
