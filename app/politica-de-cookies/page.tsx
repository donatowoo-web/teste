import PoliticaCookies from "../components/PoliticaCookies";
import { Metadata } from "next";
import { urlFinal } from "@/app/lib/urlsSitemap";

export const metadata: Metadata = {
  alternates: {
    canonical: urlFinal("politica-de-cookies"),
  },
};

export default function PoliticaCookiesPage() {
  return <PoliticaCookies />;
}