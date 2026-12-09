import { serializarJsonLd } from "@/app/lib/jsonld";

// Escreve um <script type="application/ld+json"> por cada objeto (ver app/lib/jsonld.ts).
// Não tem aspeto: não altera o desenho das páginas.
export default function JsonLd({ dados }: { dados: object | object[] }) {
  const lista = Array.isArray(dados) ? dados : [dados];
  return (
    <>
      {lista.map((d, i) => (
        <script
          key={i}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializarJsonLd(d) }}
        />
      ))}
    </>
  );
}
