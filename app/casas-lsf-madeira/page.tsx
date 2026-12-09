import Image from "next/image";
import { getCasas } from "../lib/getCasas";
import FadeInOnScroll from "../components/FadeInOnScroll";
import styles from "./casas.module.css";
import { comSocial } from "@/app/lib/social";
import { tituloPagina } from "@/app/lib/titulos";
import { urlFinal } from "@/app/lib/urlsSitemap";
import H1Oculto from "../components/H1Oculto";

export const metadata = comSocial({
  title: tituloPagina("Casas em Aço Leve LSF"),
  description:
    "Explore os nossos modelos de casas em aço leve (LSF - Light Steel Frame). Estrutura metálica galvanizada, arquitetura moderna e máxima eficiência energética em Portugal.",
  alternates: {
    canonical: urlFinal("casas-lsf-madeira"),
  },
});

export default async function CasasLSFPage() {
  const casas = await getCasas();
  return (
    <main className={styles.wrapper}>
      <H1Oculto>Modelos de casas em aço leve e madeira</H1Oculto>
      {/* espaço equivalente ao antigo h1 */}
      <div className={styles.topSpacer} />

      <section className={styles.grid}>
        {casas.map((casa, i) => (
          <FadeInOnScroll key={casa.slug} y={30} blur={8} delayMs={i * 20} durationMs={250}>
            <a
              href={`/produto/${casa.slug}`}
              className={styles.card}
            >
              <div className={styles.media}>
                {casa.thumbnail && (
                  <Image
                    src={casa.thumbnail}
                    alt={`Casa ${casa.nomeProjeto} em LSF e madeira`}
                    fill
                    style={{ objectFit: "cover" }}
                    sizes="(max-width: 1024px) 100vw, 50vw"
                    priority
                  />
                )}

                <div className={styles.overlay} />

                <div className={styles.caption}>
                  <h2 className={styles.title}>{casa.nomeProjeto}</h2>
                  <div className={styles.meta}>
                    {casa.tipologia} • {casa.areaTotal}m²
                  </div>
                </div>
              </div>
            </a>
          </FadeInOnScroll>
        ))}
      </section>
    </main>
  );
}
