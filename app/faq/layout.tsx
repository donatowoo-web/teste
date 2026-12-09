import JsonLd from "@/app/components/JsonLd";
import { jsonLdFaq, normalizarTexto, textoDeNo } from "@/app/lib/jsonld";
import { FAQ_LSF, FAQ_MADEIRA } from "./dados";
import { Metadata } from "next";
import { urlFinal } from "@/app/lib/urlsSitemap";
import { comSocial } from "@/app/lib/social";
import { tituloPagina } from "@/app/lib/titulos";

export const metadata: Metadata = comSocial({
  title: tituloPagina("FAQ - Perguntas sobre Construção em Aço Leve LSF"),
  description: "Perguntas frequentes sobre construção em aço leve (LSF - Light Steel Frame). Tire todas as suas dúvidas sobre estruturas metálicas, durabilidade, custos e vantagens.",
  alternates: {
    canonical: urlFinal("faq"),
  },
}, { titulo: "FAQ" });

export default function FAQLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // FAQPage gerado das mesmas perguntas e respostas que a página mostra (./dados.tsx).
  const faq = jsonLdFaq(
    [...FAQ_LSF, ...FAQ_MADEIRA].map((i) => ({
      pergunta: normalizarTexto(i.question),
      resposta: normalizarTexto(textoDeNo(i.answer)),
    }))
  );
  return (
    <>
      <JsonLd dados={faq} />
      {children}
    </>
  );
}
