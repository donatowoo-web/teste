// Zonas de atuação da Evaplace: ÚNICA fonte dos concelhos. Usada pela página /zonas-de-atuacao/
// (as listas visíveis) e pelo JSON-LD da homepage (`areaServed`), para nunca divergirem.
// Para acrescentar ou tirar um concelho, edita só este ficheiro.
//   - Aço leve (LSF): ZONAS_LSF.
//   - Madeira: todos os de ZONAS_LSF, mais os de ZONAS_MADEIRA.

export type GrupoZona = { distrito: string; concelhos: string[] };

// Nomes de concelho em lista simples, de propósito: as expressões-alvo do tipo
// "construção de casas em aço leve em [concelho]" pertencem às landing pages
// locais em /paginas/. Repeti-las aqui canibalizava-as.
export const ZONAS_LSF: GrupoZona[] = [
  {
    distrito: "Porto",
    concelhos: [
      "Amarante",
      "Felgueiras",
      "Gondomar",
      "Lousada",
      "Maia",
      "Matosinhos",
      "Paços de Ferreira",
      "Paredes",
      "Penafiel",
      "Porto",
      "Póvoa de Varzim",
      "Santo Tirso",
      "Trofa",
      "Valongo",
      "Vila do Conde",
      "Vila Nova de Gaia",
    ],
  },
  {
    distrito: "Braga",
    concelhos: [
      "Barcelos",
      "Braga",
      "Esposende",
      "Fafe",
      "Guimarães",
      "Vila Nova de Famalicão",
      "Vizela",
    ],
  },
  {
    distrito: "Aveiro",
    concelhos: ["Espinho", "Santa Maria da Feira"],
  },
];

export const ZONAS_MADEIRA: GrupoZona[] = [
  {
    distrito: "Porto",
    concelhos: ["Baião", "Marco de Canaveses"],
  },
  {
    distrito: "Braga",
    concelhos: [
      "Amares",
      "Cabeceiras de Basto",
      "Celorico de Basto",
      "Póvoa de Lanhoso",
      "Terras de Bouro",
      "Vieira do Minho",
      "Vila Verde",
    ],
  },
  {
    distrito: "Viana do Castelo",
    concelhos: [
      "Arcos de Valdevez",
      "Caminha",
      "Paredes de Coura",
      "Ponte da Barca",
      "Ponte de Lima",
      "Valença",
      "Viana do Castelo",
      "Vila Nova de Cerveira",
    ],
  },
  {
    distrito: "Vila Real",
    concelhos: [
      "Mesão Frio",
      "Mondim de Basto",
      "Peso da Régua",
      "Ribeira de Pena",
      "Santa Marta de Penaguião",
      "Vila Pouca de Aguiar",
      "Vila Real",
    ],
  },
  {
    distrito: "Aveiro",
    concelhos: [
      "Arouca",
      "Aveiro",
      "Castelo de Paiva",
      "Estarreja",
      "Murtosa",
      "Oliveira de Azeméis",
      "Ovar",
      "São João da Madeira",
      "Vale de Cambra",
    ],
  },
];

/** Todos os concelhos onde a Evaplace atua (LSF + madeira), sem repetidos, por ordem de aparição. */
export function concelhosAtendidos(): string[] {
  const vistos = new Set<string>();
  for (const g of [...ZONAS_LSF, ...ZONAS_MADEIRA]) for (const c of g.concelhos) vistos.add(c);
  return [...vistos];
}
