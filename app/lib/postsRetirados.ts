// Artigos do blog retirados do ar (juntados noutro artigo).
//
// Cada slug desta lista TEM de ter o 301 correspondente em public/.htaccess, para o
// artigo que ficou (o teste tests/postsRetirados.test.ts verifica isto). A lista faz
// o site sair do build, do sitemap e das listagens do blog SEM mexer no Sanity: o
// documento continua publicado lá, só deixa de ser gerado. Para voltar atrás, basta
// tirar o slug da lista e o 301 do .htaccess.
//
// dez/2026 — junção pedida pelo José, escolhida pelos cliques do Search Console (3 meses):
//   - LSF vs madeira: fica /guia-casas-madeira-lsf/ (51 cliques); sai o guia de 2026 (7 cliques)
//   - IVA a 6%: fica /o-que-e-realmente-o-iva-a-6-na-construcao/ (159 cliques); sai o artigo dos 648 mil € (4 cliques)
export const POSTS_RETIRADOS: Record<string, string> = {
  "lsf-aco-leve-vs-casas-de-madeira-guia-completo-2026-o-que-realmente-influencia-a-sua-decisao-e-o": "guia-casas-madeira-lsf",
  "iva-de-6-na-construcao-de-casas-ate-648-mil-euros-o-que-muda-e-porque": "o-que-e-realmente-o-iva-a-6-na-construcao",
};

/** Só os slugs, para usar como parâmetro das queries GROQ (`!(slug.current in $retirados)`). */
export const SLUGS_POSTS_RETIRADOS: string[] = Object.keys(POSTS_RETIRADOS);
