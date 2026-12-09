import { Metadata } from "next";
import MultiStepForm from "../components/MultiStepForm";
import styles from "./zonas.module.css";
import { ZONAS_LSF as LSF, ZONAS_MADEIRA as MADEIRA, type GrupoZona } from "@/app/lib/zonas";
import { urlFinal } from "@/app/lib/urlsSitemap";
import { comSocial } from "@/app/lib/social";
import { tituloPagina } from "@/app/lib/titulos";

export const metadata: Metadata = comSocial({
  title: tituloPagina("Zonas de Atuação"),
  description:
    "Onde a Evaplace constrói. Consulte os concelhos abrangidos pela construção em aço leve (LSF) e pela construção em madeira.",
  alternates: {
    canonical: urlFinal("zonas-de-atuacao"),
  },
});

function Distritos({ grupos }: { grupos: GrupoZona[] }) {
  return (
    <div className={styles.districts}>
      {grupos.map((g) => (
        <div key={g.distrito}>
          <h3 className={styles.districtTitle}>{g.distrito}</h3>
          <ul className={styles.list}>
            {g.concelhos.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

export default function ZonasDeAtuacaoPage() {
  return (
    <main className={styles.main}>
      <div className={styles.container}>
        <h1 className={styles.title}>Zonas de atuação</h1>

        <p className={styles.intro}>
          Construímos no Norte do país. Esta é uma opção deliberada: obra perto da
          fábrica significa equipa própria no terreno, prazos controlados e
          acompanhamento presente do princípio ao fim. As zonas variam consoante o
          sistema construtivo. A construção em madeira cobre uma área mais alargada
          do que o aço leve.
        </p>

        <section className={styles.system}>
          <h2 className={styles.systemTitle}>Construção em aço leve (LSF)</h2>
          <p className={styles.systemIntro}>
            Distritos do Porto, Braga e norte de Aveiro.
          </p>
          <Distritos grupos={LSF} />
        </section>

        <section className={styles.system}>
          <h2 className={styles.systemTitle}>Construção em madeira</h2>
          <p className={styles.systemIntro}>
            Em madeira cobrimos todos os concelhos acima, mais os seguintes.
          </p>
          <Distritos grupos={MADEIRA} />
        </section>

        <section className={styles.outro}>
          <p className={styles.outroText}>
            O seu concelho não está na lista? Fale connosco na mesma. Analisamos
            caso a caso e, se não conseguirmos avançar, dizemo-lo com clareza logo
            no primeiro contacto.
          </p>
        </section>
      </div>

      <MultiStepForm />
    </main>
  );
}
