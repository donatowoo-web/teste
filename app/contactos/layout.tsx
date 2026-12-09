import { Metadata } from "next";
import { urlFinal } from "@/app/lib/urlsSitemap";
import { comSocial } from "@/app/lib/social";
import { tituloPagina } from "@/app/lib/titulos";

export const metadata: Metadata = comSocial({
  title: tituloPagina("Contactos - Construção em Aço Leve LSF"),
  description: "Entre em contacto com a EVAPLACE para o seu projeto de construção em aço leve (LSF). Orçamentos gratuitos, assistência comercial e informações em Portugal.",
  alternates: {
    canonical: urlFinal("contactos"),
  },
}, { titulo: "Contactos" });

export default function ContactosLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
