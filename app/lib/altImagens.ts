// Texto alternativo (alt) das imagens dos artigos (SEO técnico, ponto 7). Funções puras, sem
// dependências, para poderem ser testadas com `npm test`.
//
// Regra para uma imagem de conteúdo de um artigo:
//   1. o alt escrito no próprio bloco de imagem (`alt`);
//   2. senão, a legenda (`caption`);
//   3. senão, o texto alternativo, o título ou a descrição do ficheiro de imagem no Sanity
//      (`asset.altText`, `asset.title`, `asset.description`);
//   4. senão, o título do artigo.
// Nunca devolve texto vazio: uma imagem de conteúdo sem alt é um erro de acessibilidade e
// desperdiça SEO. As imagens só decorativas passam `alt=""` à mão, de propósito, e não usam isto.

export type ImagemSanity = {
  alt?: string | null;
  caption?: string | null;
  asset?: {
    altText?: string | null;
    title?: string | null;
    description?: string | null;
  } | null;
};

function limpar(v: unknown): string {
  return typeof v === "string" ? v.replace(/[\s ]+/g, " ").trim() : "";
}

export function altDaImagem(imagem: ImagemSanity | null | undefined, tituloArtigo: string): string {
  return (
    limpar(imagem?.alt) ||
    limpar(imagem?.caption) ||
    limpar(imagem?.asset?.altText) ||
    limpar(imagem?.asset?.title) ||
    limpar(imagem?.asset?.description) ||
    limpar(tituloArtigo)
  );
}
