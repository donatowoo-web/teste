import { client } from "@/sanity/lib/client";
import { notFound } from "next/navigation";
import { Metadata } from "next";
import styles from "./pagina.module.css";
import PageSections from "./PageSections";
import { PAGINAS_RETIRADAS } from "../../lib/paginasRetiradas";
import { cortarDescricao, primeiroParagrafoHtml } from "@/app/lib/descricoes";
import { urlFinal } from "@/app/lib/urlsSitemap";
import { comSocial } from "@/app/lib/social";
import { tituloPagina } from "@/app/lib/titulos";

export const dynamicParams = false;

type PageDoc = {
  title: string;
  sectionsData?: string;
};

export async function generateStaticParams() {
  const slugs: string[] = await client.fetch(
    `*[_type == "page" && published == true && defined(slug.current) && !(slug.current in $retiradas) && !(_id in path("drafts.**"))].slug.current`,
    { retiradas: PAGINAS_RETIRADAS }
  ).catch(() => []);
  // Always include a placeholder to satisfy Next.js static export requirement
  const params = (slugs || []).map((slug) => ({ slug }));
  if (params.length === 0) params.push({ slug: "_placeholder" });
  return params;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const page: PageDoc | null = await client.fetch(
    `*[_type == "page" && slug.current == $slug && published == true && !(_id in path("drafts.**"))][0]{ title, sectionsData }`,
    { slug }
  );
  // 1.º parágrafo com ≥ 80 caracteres do texto da página (as secções HTML).
  let description = "";
  try {
    const secoes: Array<{ type?: string; content?: string }> = page?.sectionsData ? JSON.parse(page.sectionsData) : [];
    for (const sec of secoes) {
      if (sec.type !== "html") continue;
      description = cortarDescricao(primeiroParagrafoHtml(sec.content));
      if (description) break;
    }
  } catch {
    description = "";
  }
  return comSocial({
    title: page ? tituloPagina(page.title) : "Página",
    ...(description ? { description } : {}),
    alternates: { canonical: urlFinal("paginas", decodeURIComponent(slug)) },
  });
}

export default async function CustomPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const page: PageDoc | null = await client.fetch(
    `*[_type == "page" && slug.current == $slug && published == true && !(_id in path("drafts.**"))][0]{ title, sectionsData }`,
    { slug }
  );

  if (!page) return notFound();

  let sections: any[] = [];
  try {
    sections = page.sectionsData ? JSON.parse(page.sectionsData) : [];
  } catch {
    sections = [];
  }

  return (
    <main className={styles.pageMain}>
      <PageSections sections={sections} />
    </main>
  );
}
