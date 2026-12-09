"use client";

import { useState } from "react";
import styles from "./faq.module.css";
import { FAQ_LSF, FAQ_MADEIRA } from "./dados";

function FAQItem({
  question,
  answer,
  isOpen,
  onClick,
}: {
  question: string;
  answer: React.ReactNode;
  isOpen: boolean;
  onClick: () => void;
}) {
  return (
    <div className={`${styles.faqItem} ${isOpen ? styles.faqItemOpen : ""}`}>
      <button className={styles.faqButton} onClick={onClick} aria-expanded={isOpen}>
        <span className={styles.faqArrow}>▸</span>
        <span className={styles.faqQuestion}>{question}</span>
        <span className={styles.faqPlus}>{isOpen ? "−" : "+"}</span>
      </button>
      <div className={styles.faqAnswerWrap}>
        <p className={styles.faqAnswer}>{answer}</p>
      </div>
    </div>
  );
}

export default function FAQPage() {
  const [openIndex, setOpenIndex] = useState<string | null>(null);

  const toggleItem = (id: string) => {
    setOpenIndex(openIndex === id ? null : id);
  };

  return (
    <main className={styles.main}>
      <div className={styles.container}>
        <h1 className={styles.title}>Perguntas Frequentes</h1>
        <p className={styles.subtitle}>
          Encontre respostas às questões mais comuns sobre os nossos métodos de construção.
        </p>

        {/* Casas em Aço Leve */}
        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>Casas em Aço Leve (LSF)</h2>
          <div className={styles.faqList}>
            {FAQ_LSF.map((item, index) => (
              <FAQItem
                key={`lsf-${index}`}
                question={item.question}
                answer={item.answer}
                isOpen={openIndex === `lsf-${index}`}
                onClick={() => toggleItem(`lsf-${index}`)}
              />
            ))}
          </div>
        </section>

        {/* Casas de Madeira */}
        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>Casas de Madeira</h2>
          <div className={styles.faqList}>
            {FAQ_MADEIRA.map((item, index) => (
              <FAQItem
                key={`madeira-${index}`}
                question={item.question}
                answer={item.answer}
                isOpen={openIndex === `madeira-${index}`}
                onClick={() => toggleItem(`madeira-${index}`)}
              />
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
