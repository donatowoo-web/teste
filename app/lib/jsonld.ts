// Dados estruturados (JSON-LD, SEO técnico, ponto 6). Funções puras, sem Sanity nem acesso à
// rede, para poderem ser testadas com `npm test`. Quem as usa (as páginas) entrega os dados já
// lidos; o <script> é desenhado por app/components/JsonLd.tsx.
//
// O que cada página emite:
//   - Homepage ........ HomeAndConstructionBusiness (areaServed = concelhos de app/lib/zonas.ts,
//                       a mesma lista que a página /zonas-de-atuacao/ mostra)
//   - Artigos ......... Article + BreadcrumbList
//   - /faq/ ........... FAQPage (perguntas e respostas = as visíveis na página)
//   - /produto/<casa>/  BreadcrumbList + imagens. SEM Product, SEM preço (decisão do José).
// Dados do negócio = Perfil de Empresa da Google (decisões do José, 02/12): morada «R. Rio 15»,
// 4475-493 Maia (o rodapé do site mantém «Rua Rio 15, 4475-493 Nogueira, Maia»).

// Igual a BASE_URL de urlsSitemap.ts (repetido para este ficheiro continuar a poder ser
// importado pelos testes do Node sem extensão nem alias, como social.ts).
const BASE_URL = "https://www.evaplace.pt";
const CONTEXT = "https://schema.org";

export const NOME = "Evaplace";
export const LOGO = `${BASE_URL}/header/logo.webp`;
export const TELEFONE = "+351229610296";
export const MORADA = {
  rua: "R. Rio 15",
  codigoPostal: "4475-493",
  localidade: "Maia",
  pais: "PT",
} as const;
/** Aproximação da Rua do Rio (Nogueira, Maia) pelo OpenStreetMap; confirmar com o Perfil Google. */
export const GEO = { latitude: 41.2271, longitude: -8.5836 } as const;
export const SAME_AS = [
  "https://www.instagram.com/evaplace_casas/",
  "https://www.facebook.com/evaplacecasas/",
  "https://www.linkedin.com/company/evaplace/",
  "https://www.google.com/search?kgmid=/g/11vr9q1m6w",
  "https://www.tiktok.com/@evaplace_oficial",
] as const;
/** Seg–sex 09:30–13:00 e 14:00–18:30; sábado e domingo fechado (sem entrada = fechado). */
export const HORARIO_TURNOS = [
  { abre: "09:30", fecha: "13:00" },
  { abre: "14:00", fecha: "18:30" },
] as const;
const DIAS_UTEIS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"] as const;

export type Migalha = { nome: string; url: string };
export type Json = Record<string, unknown>;

/** Homepage: o negócio. `concelhos` vem de app/lib/zonas.ts → concelhosAtendidos(). */
export function jsonLdNegocio(concelhos: string[], imagem: string): Json {
  return {
    "@context": CONTEXT,
    "@type": "HomeAndConstructionBusiness",
    "@id": `${BASE_URL}/#negocio`,
    name: NOME,
    url: `${BASE_URL}/`,
    logo: LOGO,
    image: imagem,
    telephone: TELEFONE,
    address: {
      "@type": "PostalAddress",
      streetAddress: MORADA.rua,
      postalCode: MORADA.codigoPostal,
      addressLocality: MORADA.localidade,
      addressCountry: MORADA.pais,
    },
    geo: { "@type": "GeoCoordinates", latitude: GEO.latitude, longitude: GEO.longitude },
    openingHours: HORARIO_TURNOS.map((t) => `Mo-Fr ${t.abre}-${t.fecha}`),
    openingHoursSpecification: HORARIO_TURNOS.map((t) => ({
      "@type": "OpeningHoursSpecification",
      dayOfWeek: DIAS_UTEIS.map((d) => `${CONTEXT}/${d}`),
      opens: t.abre,
      closes: t.fecha,
    })),
    sameAs: [...SAME_AS],
    areaServed: concelhos.map((nome) => ({ "@type": "AdministrativeArea", name: nome })),
  };
}

/** Lista de migalhas (Início › Blog › Artigo). A última leva também o URL da própria página. */
export function jsonLdMigalhas(itens: Migalha[]): Json {
  return {
    "@context": CONTEXT,
    "@type": "BreadcrumbList",
    itemListElement: itens.map((m, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: m.nome,
      item: m.url,
    })),
  };
}

export type DadosArtigo = {
  /** URL final do artigo (urlFinal(slug)). */
  url: string;
  titulo: string;
  /** URL absoluto da imagem principal (a mesma do og:image). */
  imagem: string;
  /** ISO 8601 do Sanity (`publishedAt`); sem ele não há datePublished. */
  publicadoEm?: string | null;
  /** ISO 8601 (`_updatedAt`); por omissão, igual à data de publicação. */
  atualizadoEm?: string | null;
};

const ORGANIZACAO = { "@type": "Organization", name: NOME, url: `${BASE_URL}/` } as const;

export function jsonLdArtigo(d: DadosArtigo): Json {
  const publicado = d.publicadoEm || undefined;
  const atualizado = d.atualizadoEm || publicado;
  return {
    "@context": CONTEXT,
    "@type": "Article",
    mainEntityOfPage: { "@type": "WebPage", "@id": d.url },
    headline: d.titulo,
    image: [d.imagem],
    ...(publicado ? { datePublished: publicado } : {}),
    ...(atualizado ? { dateModified: atualizado } : {}),
    author: { ...ORGANIZACAO },
    publisher: { ...ORGANIZACAO, logo: { "@type": "ImageObject", url: LOGO } },
  };
}

export type PerguntaFaq = { pergunta: string; resposta: string };

export function jsonLdFaq(itens: PerguntaFaq[]): Json {
  return {
    "@context": CONTEXT,
    "@type": "FAQPage",
    mainEntity: itens.map((i) => ({
      "@type": "Question",
      name: i.pergunta,
      acceptedAnswer: { "@type": "Answer", text: i.resposta },
    })),
  };
}

/** Fotos de uma casa (URLs absolutos). Só imagens: nada de Product, Offer nem preço. */
export function jsonLdImagens(urls: string[], nome: string): Json[] {
  return urls.map((url, i) => ({
    "@context": CONTEXT,
    "@type": "ImageObject",
    contentUrl: url,
    name: urls.length > 1 ? `${nome} - imagem ${i + 1}` : nome,
    ...(i === 0 ? { representativeOfPage: true } : {}),
  }));
}

/** Junta espaços, tabs, quebras de linha e espaços não separáveis num só espaço. */
export function normalizarTexto(t: string | null | undefined): string {
  return (t ?? "").replace(/[\s ]+/g, " ").trim();
}

/**
 * Texto de um nó de React (string, número, lista ou elemento com `props.children`) tal como o
 * leitor o vê na página. Serve para que a resposta no JSON-LD seja a mesma que está no HTML.
 */
export function textoDeNo(no: unknown): string {
  if (no === null || no === undefined || typeof no === "boolean") return "";
  if (typeof no === "string" || typeof no === "number") return String(no);
  if (Array.isArray(no)) return no.map(textoDeNo).join("");
  if (typeof no === "object" && "props" in (no as object)) {
    return textoDeNo(((no as { props?: { children?: unknown } }).props ?? {}).children);
  }
  return "";
}

/**
 * JSON para dentro de <script type="application/ld+json">. Troca «<», «>» e «&» por escapes
 * \u00XX (continuam a ser o mesmo texto para quem lê o JSON) para que nada no conteúdo possa
 * fechar o <script> ou abrir HTML.
 */
export function serializarJsonLd(dados: unknown): string {
  return JSON.stringify(dados)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(new RegExp("\\u2028", "g"), "\\u2028")
    .replace(new RegExp("\\u2029", "g"), "\\u2029");
}
