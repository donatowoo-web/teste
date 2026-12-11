"use client";

import styles from "../backoffice.module.css";
import { tituloPagina } from "@/app/lib/titulos";
import { LIMITE_TITULO_SEO, contarTituloSeo, limparTituloSeo, tituloSeoExcedido } from "../tituloSeo";

/** Campo «Título SEO (opcional)»: contador N/49 (vermelho acima de 49, só aviso) e pré-visualização. */
export default function TituloSeoField({
  value,
  onChange,
  tituloNormal,
  id,
}: {
  value: string;
  onChange: (v: string) => void;
  /** Título/nome normal do documento: é o que se usa quando o Título SEO está vazio. */
  tituloNormal: string;
  id: string;
}) {
  const n = contarTituloSeo(value);
  const excedido = tituloSeoExcedido(value);
  return (
    <div className={styles.field}>
      <label htmlFor={id}>Título SEO (opcional)</label>
      <input
        id={id}
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Deixe vazio para usar o título normal"
        aria-describedby={`${id}-ajuda`}
        data-testid="titulo-seo-input"
      />
      <div className={styles.seoMeta} id={`${id}-ajuda`}>
        <span
          className={`${styles.seoContador} ${excedido ? styles.seoContadorExcesso : ""}`}
          data-testid="titulo-seo-contador"
        >
          {n}/{LIMITE_TITULO_SEO}
        </span>
        <span className={styles.seoAviso}>
          {excedido
            ? "Demasiado comprido: a Google pode cortar o título (não impede de guardar)."
            : "Só muda o título do separador e da Google. O « | Evaplace» é acrescentado sozinho."}
        </span>
      </div>
      <div className={styles.seoPreview} data-testid="titulo-seo-preview">
        <span className={styles.seoPreviewLabel}>Aparece como</span>
        <span className={styles.seoPreviewTitulo}>{tituloPagina(tituloNormal, limparTituloSeo(value))}</span>
      </div>
    </div>
  );
}
