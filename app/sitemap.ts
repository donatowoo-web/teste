import { MetadataRoute } from "next";

export const dynamic = "force-static";
import { client } from "@/sanity/lib/client";
import { getCasas } from "./lib/getCasas";
import { getProjetos } from "./lib/getProjetos";
import { PAGINAS_RETIRADAS } from "./lib/paginasRetiradas";
import { SLUGS_POSTS_RETIRADOS } from "./lib/postsRetirados";
import { dataSanity, maisRecente, urlFinal } from "./lib/urlsSitemap";

type Doc = { slug: string; updatedAt?: string };

// Regras do sitemap (SEO técnico, ponto 1):
// - só URLs finais, com barra no fim, que respondem 200 sem redirecionar;
// - lastmod = `_updatedAt` real do Sanity, nunca a data do build. Quando uma
//   página não tem documento no Sanity que a represente, fica SEM lastmod
//   (melhor não dizer nada do que dizer uma data falsa);
// - só páginas que existem no build: os slugs vêm das mesmas fontes que geram
//   as páginas (getCasas, getProjetos e as mesmas queries do generateStaticParams),
//   sem rascunhos, sem /backoffice, /clientes, /obrigado nem páginas noindex.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Casas e projetos: os slugs vêm do mesmo sítio que gera as páginas (inclui o
  // ficheiro local de segurança se o Sanity falhar); as datas vêm do Sanity.
  const [casas, projetos] = await Promise.all([getCasas(), getProjetos()]);

  const datasCasas = await client
    .fetch<Doc[]>(
      `*[_type == "casa" && defined(slug.current) && !(_id in path("drafts.**"))]{ "slug": slug.current, "updatedAt": _updatedAt }`
    )
    .catch(() => [] as Doc[]);
  const datasProjetos = await client
    .fetch<Doc[]>(
      `*[_type == "projeto" && defined(slug.current) && !(_id in path("drafts.**"))]{ "slug": slug.current, "updatedAt": _updatedAt }`
    )
    .catch(() => [] as Doc[]);
  const dataDeCasa = new Map(datasCasas.map((d) => [d.slug, dataSanity(d.updatedAt)]));
  const dataDeProjeto = new Map(datasProjetos.map((d) => [d.slug, dataSanity(d.updatedAt)]));

  // Artigos do blog (na raiz): mesma query do generateStaticParams de app/[slug]
  const posts = await client.fetch<Doc[]>(`
    *[_type == "post" && defined(slug.current) && !(slug.current in $retirados) && !(_id in path("drafts.**"))] {
      "slug": slug.current,
      "updatedAt": _updatedAt
    }
  `, { retirados: SLUGS_POSTS_RETIRADOS });

  // Vagas de recrutamento: mesma query do generateStaticParams de app/recrutamento/[slug]
  const jobs = await client.fetch<Doc[]>(`
    *[_type == "job" && isActive == true && defined(slug.current) && !(_id in path("drafts.**"))] {
      "slug": slug.current,
      "updatedAt": _updatedAt
    }
  `);

  // Páginas de cidade (SEO local) — mesma query do generateStaticParams de app/paginas/[slug]
  const cityPages = await client.fetch<Doc[]>(
    `
    *[_type == "page" && published == true && defined(slug.current) && !(slug.current in $retiradas) && !(_id in path("drafts.**"))] {
      "slug": slug.current,
      "updatedAt": _updatedAt
    }
  `,
    { retiradas: PAGINAS_RETIRADAS }
  );

  // Páginas fixas. As listagens (blog, casas, recrutamento) mudam quando muda
  // um documento do Sanity, por isso usam a data do mais recente; as restantes
  // não têm documento próprio e ficam sem lastmod.
  const lastmodBlog = maisRecente(posts.map((p) => dataSanity(p.updatedAt)));
  const lastmodCasas = maisRecente(datasCasas.map((d) => dataSanity(d.updatedAt)));
  const lastmodVagas = maisRecente(jobs.map((j) => dataSanity(j.updatedAt)));

  const staticPages: Array<{ caminho: string; lastModified?: Date }> = [
    { caminho: "" },
    { caminho: "sobre-nos" },
    { caminho: "casas-lsf-madeira", lastModified: lastmodCasas },
    { caminho: "construcao-em-lsf" },
    { caminho: "construcao-em-madeira" },
    { caminho: "zonas-de-atuacao" },
    { caminho: "servicos" },
    { caminho: "projetos-eva" },
    { caminho: "contactos" },
    { caminho: "blog", lastModified: lastmodBlog },
    { caminho: "faq" },
    { caminho: "recrutamento", lastModified: lastmodVagas },
    { caminho: "inicie-o-seu-projeto" },
    { caminho: "politica-de-privacidade" },
    { caminho: "politica-de-cookies" },
  ];

  const staticUrls: MetadataRoute.Sitemap = staticPages.map((p) => ({
    url: urlFinal(p.caminho),
    ...(p.lastModified ? { lastModified: p.lastModified } : {}),
    changeFrequency: "monthly" as const,
    priority: p.caminho === "" ? 1 : 0.8,
  }));

  const productUrls: MetadataRoute.Sitemap = casas.map((casa) => {
    const lastModified = dataDeCasa.get(casa.slug);
    return {
      url: urlFinal("produto", casa.slug),
      ...(lastModified ? { lastModified } : {}),
      changeFrequency: "monthly" as const,
      priority: 0.7,
    };
  });

  const postUrls: MetadataRoute.Sitemap = posts.map((post) => {
    const lastModified = dataSanity(post.updatedAt);
    return {
      url: urlFinal(post.slug),
      ...(lastModified ? { lastModified } : {}),
      changeFrequency: "weekly" as const,
      priority: 0.6,
    };
  });

  const jobUrls: MetadataRoute.Sitemap = jobs.map((job) => {
    const lastModified = dataSanity(job.updatedAt);
    return {
      url: urlFinal("recrutamento", job.slug),
      ...(lastModified ? { lastModified } : {}),
      changeFrequency: "weekly" as const,
      priority: 0.5,
    };
  });

  const cityUrls: MetadataRoute.Sitemap = cityPages.map((p) => {
    const lastModified = dataSanity(p.updatedAt);
    return {
      url: urlFinal("paginas", p.slug),
      ...(lastModified ? { lastModified } : {}),
      changeFrequency: "monthly" as const,
      priority: 0.7,
    };
  });

  const projetoUrls: MetadataRoute.Sitemap = projetos.map((p) => {
    const lastModified = dataDeProjeto.get(p.slug);
    return {
      url: urlFinal("projetos", p.slug),
      ...(lastModified ? { lastModified } : {}),
      changeFrequency: "monthly" as const,
      priority: 0.6,
    };
  });

  return [...staticUrls, ...productUrls, ...postUrls, ...jobUrls, ...cityUrls, ...projetoUrls];
}
