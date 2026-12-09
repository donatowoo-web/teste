import PoliticaCookies from "../components/PoliticaCookies";
import { Metadata } from "next";
import { urlFinal } from "@/app/lib/urlsSitemap";
import { comSocial } from "@/app/lib/social";
import { tituloPagina } from "@/app/lib/titulos";

// Esta página não tinha <title> (ponto 8 da proposta SEO): passa a ter o padrão «… | Evaplace».
// Continua sem description. O texto de partilha (og:title) é definido aqui, sem a marca.
export const metadata: Metadata = comSocial(
  {
    title: tituloPagina("Política de Cookies"),
    alternates: {
      canonical: urlFinal("politica-de-cookies"),
    },
  },
  { titulo: "Política de Cookies" }
);

export default function PoliticaCookiesPage() {
  return <PoliticaCookies />;
}