import PoliticaCookies from "../components/PoliticaCookies";
import { Metadata } from "next";
import { urlFinal } from "@/app/lib/urlsSitemap";
import { comSocial } from "@/app/lib/social";

// Esta página não define title nem description (ponto 8 da proposta SEO); o texto de partilha
// é definido aqui para o og:title não ficar vazio.
export const metadata: Metadata = comSocial(
  {
    alternates: {
      canonical: urlFinal("politica-de-cookies"),
    },
  },
  { titulo: "Política de Cookies" }
);

export default function PoliticaCookiesPage() {
  return <PoliticaCookies />;
}