import { Metadata } from "next";
import SobreNosHero from "../components/SobreNosHero";
import HighlightsSection from "../components/HighlightsSection";
import AboutSplitSection from "../components/AboutSplitSection";
import AboutCardsSection from "../components/AboutCardsSection";
import MultiStepForm from "../components/MultiStepForm";
import { urlFinal } from "@/app/lib/urlsSitemap";
import { comSocial } from "@/app/lib/social";
import { tituloPagina } from "@/app/lib/titulos";

export const metadata: Metadata = comSocial({
  title: tituloPagina("Sobre Nós - Especialistas em Construção LSF"),
  description: "Conheça a EVAPLACE, empresa especializada em construção em aço leve (LSF - Light Steel Frame) em Portugal. Estruturas metálicas de alta qualidade, inovação e compromisso com a excelência.",
  alternates: {
    canonical: urlFinal("sobre-nos"),
  },
}, { titulo: "Sobre Nós" });

export default function SobreNosPage() {
  return (
    <>
      <SobreNosHero />
      <AboutSplitSection />
      <AboutCardsSection />
      <MultiStepForm />
      {/* resto */}
    </>
  );
}