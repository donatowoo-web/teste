// H1 só para leitores de ecrã e motores de pesquisa: não aparece no desenho da página nem
// ocupa espaço (técnica «visually hidden»). Usa-se nas páginas cujo desenho não tem um título
// visível e em que não se quer mudar o aspeto.
const ESTILO: React.CSSProperties = {
  position: "absolute",
  width: 1,
  height: 1,
  margin: -1,
  padding: 0,
  border: 0,
  overflow: "hidden",
  clip: "rect(0 0 0 0)",
  clipPath: "inset(50%)",
  whiteSpace: "nowrap",
};

export default function H1Oculto({ children }: { children: React.ReactNode }) {
  return <h1 style={ESTILO}>{children}</h1>;
}
