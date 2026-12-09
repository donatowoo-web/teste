import { Metadata } from "next";
import { getProjetos } from "../../lib/getProjetos";
import ProjetoClient from "./ProjetoClient";
import { cortarDescricao } from "@/app/lib/descricoes";
import { urlFinal } from "@/app/lib/urlsSitemap";
import { comSocial } from "@/app/lib/social";
import { tituloPagina } from "@/app/lib/titulos";

export async function generateStaticParams() {
  const projetos = await getProjetos();
  return projetos.map((projeto) => ({
    slug: projeto.slug,
  }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const projetos = await getProjetos();
  const projeto = projetos.find((p) => p.slug === slug);

  if (!projeto) {
    return {
      title: tituloPagina("Projeto não encontrado"),
    };
  }

  return comSocial(
    {
      title: tituloPagina(projeto.titulo, projeto.tituloSeo),
      description: cortarDescricao(projeto.descricao) || undefined,
      alternates: { canonical: urlFinal("projetos", decodeURIComponent(slug)) },
    },
    // og:title = título do projeto (sem « | Evaplace» nem o título SEO), como antes
    { titulo: projeto.titulo, imagem: projeto.thumbnail || projeto.imagens?.[0] }
  );
}

export default async function ProjetoPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const projetos = await getProjetos();
  const projeto = projetos.find((p) => p.slug === slug);

  if (!projeto) {
    return null;
  }

  return <ProjetoClient projeto={projeto} />;
}
