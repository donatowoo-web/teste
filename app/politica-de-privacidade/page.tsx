// app/politica-de-privacidade/page.jsx
import PoliticaPrivacidade from "../components/PoliticaPrivacidade";
import { urlFinal } from "@/app/lib/urlsSitemap";
import { comSocial } from "@/app/lib/social";

export const metadata = comSocial({
  title: "Política de Privacidade | Evaplace",
  description: "A Política de Privacidade da Evaplace descreve como tratamos os seus dados pessoais.",
  alternates: {
    canonical: urlFinal("politica-de-privacidade"),
  },
});

export default function PoliticaDePrivacidadePage() {
  return <PoliticaPrivacidade />;
}