// Perguntas e respostas da página /faq/: ÚNICA fonte. A página mostra-as e o JSON-LD (FAQPage,
// app/faq/layout.tsx) é gerado a partir das mesmas, por isso o que a Google vê é igual ao que
// o visitante lê. `npm run verificar:jsonld` confirma-o no build.
import styles from "./faq.module.css";

export type FAQEntry = { question: string; answer: React.ReactNode };

export const FAQ_LSF: FAQEntry[] = [
  {
    question: "Onde é que a Evaplace constrói?",
    answer: (
      <>
        Construímos no Norte do país. Em aço leve (LSF), abrangemos o distrito do
        Porto, o eixo de Braga e o norte de Aveiro. Em construção em madeira, a
        área é mais alargada e inclui ainda Viana do Castelo, Vila Real, o
        interior de Braga e o restante distrito de Aveiro. Pode consultar a lista
        completa de concelhos na{" "}
        <a href="/zonas-de-atuacao/" className={styles.faqLink}>
          página de zonas de atuação
        </a>
        .
      </>
    ),
  },
  {
    question: "O que é construção em Light Steel Frame (LSF)?",
    answer:
      "A construção em Light Steel Frame (LSF) é um método de construção que utiliza perfis de aço leve para criar a estrutura da casa, substituindo os tradicionais materiais de alvenaria ou concreto.",
  },
  {
    question: "Quais são as vantagens de construir em LSF?",
    answer:
      "Algumas vantagens incluem a rapidez da construção, eficiência energética, menor desperdício de materiais, facilidade de transporte e montagem, resistência a terremotos e flexibilidade no design.",
  },
  {
    question: "Como funciona o processo de construção em LSF?",
    answer:
      "O processo envolve a fabricação de painéis e estruturas de aço em uma fábrica, que são então montados no local. Isso permite uma construção mais rápida e precisa em comparação com métodos tradicionais.",
  },
  {
    question: "Qual é a durabilidade das casas em LSF?",
    answer:
      "As casas em LSF são projetadas para serem duráveis e resistentes, desde que sejam construídas corretamente e recebam a manutenção adequada ao longo do tempo.",
  },
  {
    question: "Estas casas necessitam de licenciamento?",
    answer:
      "Sim, as nossas casas são construções certificadas que sempre necessitaram de licenciamento, no entanto com a legislação em vigor todas as construções inclusivamente as casas móveis requerem licenciamento.",
  },
  {
    question: "Como é o isolamento térmico e acústico em casas de LSF?",
    answer:
      "As casas em LSF podem ter excelente isolamento térmico e acústico, pois as cavidades entre os painéis de aço podem ser preenchidas com materiais isolantes de alta qualidade.",
  },
  {
    question: "As casas em LSF são seguras contra incêndios?",
    answer:
      "Sim, as casas em LSF podem ser projetadas com materiais resistentes ao fogo, e os componentes de aço têm um ponto de fusão muito alto, o que contribui para a segurança contra incêndios.",
  },
  {
    question: "Quais são as opções de design em casas de LSF?",
    answer:
      "As casas em LSF oferecem flexibilidade de design, permitindo uma variedade de estilos arquitetônicos e layouts personalizados.",
  },
  {
    question: "Como é a manutenção das casas em LSF?",
    answer:
      "As casas em LSF requerem manutenção semelhante a outras casas, como cuidados com telhados, janelas e sistemas de encanamento e elétricos.",
  },
];

export const FAQ_MADEIRA: FAQEntry[] = [
  {
    question:
      "Quais são as vantagens de construir uma casa de madeira de pinho nórdico certificado?",
    answer:
      "As casas de madeira de pinho nórdico certificado oferecem as vantagens da sustentabilidade ambiental, qualidade da madeira, isolamento térmico eficaz e a garantia de que a madeira foi obtida de fontes responsáveis.",
  },
  {
    question: "A Casa de Madeira necessitará de muita manutenção?",
    answer:
      'A Evaplace trabalha com Pinho Nórdico Certificado que tem uma alta resistência ao apodrecimento e a "ganhar bicho". A nível estrutural não necessita de manutenção, no entanto aconselhamos a passagem de uma velatura (espécie de verniz) de 5 em 5 anos ou de 3 em 3 caso esteja numa zona de grande exposição solar ou próximo do mar, com o objetivo de proteger da erosão do vento ao longo dos anos. Nos países nórdicos existem casas em pinho nórdico.',
  },
  {
    question:
      "A Casa de Madeira pode ter licença de habitabilidade ou de turismo?",
    answer:
      "O sistema construtivo da Evaplace é Certificado e poderá licenciar a casa tanto para habitação tanto para turismo.",
  },
  {
    question: "Estas casas necessitam de licenciamento?",
    answer:
      "Sim, as nossas casas são construções certificadas que sempre necessitaram de licenciamento, no entanto com a legislação em vigor todas as construções inclusivamente as casas móveis requerem licenciamento.",
  },
  {
    question: "Qual a durabilidade de uma casa de madeira?",
    answer:
      "Duração de uma estrutura de madeira ultrapassa os cem anos, aplicando os conselhos de manutenção e sem grandes cuidados especiais. Há casos, nos países nórdicos, em que as casas duram há mais de 600 anos.",
  },
  {
    question:
      "Só existem as cores para a madeira que estão no vosso catálogo?",
    answer:
      "Temos um catálogo de velaturas com mais de 100 cores à disposição, e no entanto poderá ainda pintar a casa com uma tinta de madeira especializada a cor que quiser.",
  },
  {
    question: "O que está incluído no preço de catálogo?",
    answer:
      "Está incluído no nosso preço de catálogo: PAREDES – Tábuas de madeira maciça em Pinho Nórdico com ~44 mm de espessura com sistema de encaixe macho-fêmea; PAVIMENTO – Soalho de Tábuas de madeira maciça em Pinho Nórdico com ~20 mm de espessura com sistema de encaixe macho-fêmea. No caso de ter alpendre levará um Deck termotratado de alta durabilidade; COBERTURA INTERIOR – Forro de Tábuas de madeira maciça em Pinho Nórdico com sistema de encaixe macho-fêmea; VIGAMENTO – Vigas de madeira maciça em Pinho Nórdico; CAIXILHARIA – Janelas e Portas exteriores em madeira maciça em Pinho Nórdico. Nas casas, as janelas são de vidro duplo. Portas interiores em madeira maciça em Pinho Nórdico; TELHA SANDWICH – Painel isotérmico imitação telha ~40/80mm de poliuretano, os respetivos cumes e acabamentos; TRANSPORTE – Transporte efetuado por camião; MONTAGEM – A nossa equipa irá fazer toda a assemblagem da casa no local; PRÉ-INSTALAÇÃO DE ELETRICIDADE – Instalação elétrica, por divisão, 3 tomadas, um ponto de luz e um interruptor; PRÉ-INSTALAÇÃO DE ÁGUA E SANEAMENTO – Rede de água em PPR20, máximo 8 saídas.",
  },
  {
    question: "É possível instalar fonte de aquecimento e/ou lareira?",
    answer:
      "Sim pode ser instalado salamandras, recuperador de calor, entre outros, no entanto requerá uma proteção extra com cerâmica ou pedra para evitar contato de fogo com madeira.",
  },
];
