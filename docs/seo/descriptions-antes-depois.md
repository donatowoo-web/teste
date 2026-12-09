# Meta descriptions: antes e depois (SEO ponto 3)

Medido em `out/` depois de `npm run build`, com `node scripts/seo/relatorio-descriptions.mjs`
(109 páginas indexáveis, sem `noindex`). O «antes» é o build do `master` em 09/12/2026.

| | Antes | Depois |
|---|---|---|
| Páginas indexáveis | 109 | 109 |
| Sem description | 6 | 1 (`/politica-de-cookies/`, página fixa sem texto próprio) |
| Com description duplicada (páginas) | 2 | 0 |
| Com mais de 160 caracteres | 27 | 4 (`/`, `/casas-lsf-madeira/`, `/faq/`, `/sobre-nos/`: textos fixos do código, para o José encurtar) |
| Páginas com description alterada | — | 59 |

Regra: Resumo do Sanity (`excerpt`); se vazio, 1.º parágrafo com ≥ 80 caracteres (sem títulos, listas, legendas,
HTML/CSS); se passar de 160 caracteres, corta-se a cerca de 155 numa palavra inteira, com «…» no fim.
Projetos, vagas e casas (`descricao`/`description`) só levam o corte quando passam de 160.
As 5 páginas de cidade (`/paginas/…`, sem description) usam o 1.º parágrafo do texto da página.

## 5 exemplos

**/iva-de-6-na-construcao-de-casas-ate-648-mil-euros-o-que-muda-e-porque/** (sem Resumo; o 1.º bloco era um subtítulo)
- Antes (31): O que foi aprovado pelo Governo
- Depois (156): O Governo Português aprovou em Conselho de Ministros a descida da taxa de IVA de 6% na construção de habitações com um teto máximo até 648mil euros em todo…

**/do-primeiro-contacto-a-entrega-das-chaves-o-que-acontece-em-cada-fase-quando-constroi-com-a-evap/** (com Resumo; o 1.º bloco era o título repetido)
- Antes (33): O Percurso do Cliente na Evaplace
- Depois (156): Neste artigo explicamos como funciona o percurso do cliente desde o momento em que entra em contacto com a Evaplace até à conclusão da obra, para que saiba…

**/o-que-e-lsf/** (duplicava a de `/construcao-em-aco-leve-seguranca-durabilidade-e-eficiencia-comprovadas/`)
- Antes (57): O que é o LSF? Entenda o Sistema de Estrutura em Aço Leve
- Depois (131): O que é o LSF? Trata-se de um método construtivo que utiliza perfis de aço galvanizado para formar a estrutura principal das casas.

**/paginas/construcao-de-casas-em-aco-leve-em-amarante/** (não tinha description)
- Antes (0): (vazia)
- Depois (150): Amarante é uma das zonas mais procuradas por quem quer sair do centro e ainda conseguir terrenos com maior área construtiva. A combinação de paisagem…

**/projetos/casa-arouca/** (a descrição do projeto tinha 282 caracteres e quebras de linha)
- Antes (282): Construção de uma habitação permanente com 120 m², v3 com 2 casas de banho. Localizado no meio da natureza com uma vista de cortar a respiração. Construção pensada para ter luz durante o dia todo…
- Depois (156): Construção de uma habitação permanente com 120 m², v3 com 2 casas de banho. Localizado no meio da natureza com uma vista de cortar a respiração. Construção…

## O que fica por resolver (não é código)
- `/`, `/casas-lsf-madeira/`, `/faq/`, `/sobre-nos/`: descriptions escritas à mão com mais de 160 caracteres; o José encurta.
- `/politica-de-cookies/`: sem description.
- Resumo de `/a-tua-casa-em-aco-leve-vai-ter-bom-isolamento-a-lei-ja-responde-a-isso-desde-2006/` no Sanity termina em «legítima.. pode ler o resto do artigo» (dois pontos e frase de rascunho): corrigir no backoffice.
