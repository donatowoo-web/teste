// Open Graph e Twitter Card (SEO técnico, ponto 5): o que aparece quando alguém partilha um
// link do site no Facebook, LinkedIn, WhatsApp, X, etc. Funções puras (sem Sanity nem acesso à
// rede), para poderem ser testadas com `npm test`.
//
// Uso numa página:
//   export const metadata = comSocial({ title, description, alternates: { canonical } });
//   // ou, em generateMetadata: return comSocial({...}, { imagem: casa.thumbnail });
//
// A partir do que a página já define (title, description, canónica) acrescenta:
//   og:title, og:description, og:url (= canónica), og:type, og:image (URL absoluto),
//   og:site_name, og:locale e twitter:card = summary_large_image (+ title, description, image).
// Importante: o Next NÃO herda o openGraph do layout (cada página substitui-o por inteiro), por
// isso todas as páginas indexáveis têm de passar por aqui.

import createImageUrlBuilder from "@sanity/image-url";
import type { Metadata } from "next";

// Igual a BASE_URL de urlsSitemap.ts (repetido aqui para este ficheiro continuar a poder ser
// importado pelos testes do Node sem extensão nem alias).
const BASE_URL = "https://www.evaplace.pt";

export const SITE_NOME = "Evaplace";
export const LOCALE = "pt_PT";
/** Imagem de reserva (1200×630, a foto do topo da homepage) quando a página não tem imagem própria. */
export const IMAGEM_PADRAO = `${BASE_URL}/og/evaplace-1200x630.jpg`;
export const DESCRICAO_PADRAO =
  "Casas em aço leve (LSF) e madeira em Portugal: projeto, licenciamento e construção chave na mão.";

const sanityImagens = createImageUrlBuilder({ projectId: "onxd36ek", dataset: "production" });

export type ImagemOg = { url: string; width?: number; height?: number };

/** Caminho do site (/Casas/Long Beach/a.jpg) → URL absoluto com os espaços/acentos codificados. */
export function urlAbsoluto(src: string): string {
  const s = src.trim();
  if (/^https?:\/\//i.test(s)) return s;
  if (s.startsWith("//")) return `https:${s}`;
  const caminho = s.startsWith("/") ? s : `/${s}`;
  // codifica cada troço sem duplicar o que já esteja codificado (%20)
  return (
    BASE_URL +
    caminho
      .split("/")
      .map((t) => encodeURIComponent(decodeURIComponentSeguro(t)))
      .join("/")
  );
}

function decodeURIComponentSeguro(t: string): string {
  try {
    return decodeURIComponent(t);
  } catch {
    return t;
  }
}

/**
 * Imagem para og:image. Imagens do Sanity (cdn.sanity.io) vêm a 1200 px de largura, em JPEG,
 * pelo @sanity/image-url (o original pode ter 6000 px; fit=max nunca amplia imagens pequenas). Imagens do site ficam com URL absoluto.
 * Sem imagem: a imagem de reserva.
 */
export function imagemOg(src?: string | null): ImagemOg {
  const s = (src ?? "").trim();
  if (!s) return { url: IMAGEM_PADRAO, width: 1200, height: 630 };

  if (/^https:\/\/cdn\.sanity\.io\/images\//i.test(s)) {
    const url = sanityImagens.image(s).width(1200).fit("max").format("jpg").quality(80).url();
    // o nome do ficheiro traz as dimensões: …-6000x4000.jpg
    const m = s.match(/-(\d+)x(\d+)\.[a-z]+(?:\?|$)/i);
    if (m) {
      const [w, h] = [Number(m[1]), Number(m[2])];
      if (w > 0 && h > 0) {
        const largura = Math.min(1200, w);
        return { url, width: largura, height: Math.round((largura * h) / w) };
      }
    }
    return { url };
  }
  return { url: urlAbsoluto(s) };
}

/** Tira o « | EVAPLACE…» do fim do título da página (o nome do site já vai em og:site_name). */
export function tituloSocial(title: string): string {
  return title.replace(/\s*\|\s*EVAPLACE\b.*$/i, "").trim() || title.trim();
}

function texto(v: unknown): string {
  return typeof v === "string" ? v.trim() : "";
}

export type OpcoesSocial = {
  /** Título para a partilha; por omissão o <title> sem « | EVAPLACE…». */
  titulo?: string;
  /** Descrição para a partilha; por omissão a meta description da página. */
  descricao?: string;
  /** Foto principal (caminho do site ou URL do Sanity); por omissão a imagem de reserva. */
  imagem?: string | null;
  /** «article» nos artigos do blog. */
  tipo?: "website" | "article";
  /** Data de publicação (artigos). */
  publishedTime?: string;
};

/** Junta Open Graph e Twitter Card ao metadata de uma página. Não altera title/description/canónica. */
export function comSocial(meta: Metadata, opcoes: OpcoesSocial = {}): Metadata {
  const canonica = texto((meta.alternates as { canonical?: unknown } | null | undefined)?.canonical);
  const url = canonica || undefined;
  const titulo = opcoes.titulo || tituloSocial(texto(meta.title));
  const descricao = opcoes.descricao || texto(meta.description) || DESCRICAO_PADRAO;
  const imagem = imagemOg(opcoes.imagem);
  const tipo = opcoes.tipo ?? "website";

  return {
    ...meta,
    openGraph: {
      title: titulo,
      description: descricao,
      ...(url ? { url } : {}),
      siteName: SITE_NOME,
      locale: LOCALE,
      images: [{ ...imagem, alt: titulo }],
      ...(tipo === "article"
        ? { type: "article" as const, ...(opcoes.publishedTime ? { publishedTime: opcoes.publishedTime } : {}) }
        : { type: "website" as const }),
    },
    twitter: {
      card: "summary_large_image",
      title: titulo,
      description: descricao,
      images: [imagem.url],
    },
  };
}
