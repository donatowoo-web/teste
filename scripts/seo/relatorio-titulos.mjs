// Relatório dos <title> do build (out/**/index.html): lista os que passam de 60 caracteres, para
// o José os encurtar à mão (campo «Título SEO» no Sanity ou, nas páginas fixas, no código), e
// mostra o antes/depois de alguns exemplos. NÃO corta nem altera nada: só lê.
//
// Uso (depois de `npm run build`):
//   node scripts/seo/relatorio-titulos.mjs                       # resumo + lista dos > 60 caracteres
//   node scripts/seo/relatorio-titulos.mjs --limite 60           # outro limite
//   node scripts/seo/relatorio-titulos.mjs --md RELATORIO.md     # grava também em Markdown
//   node scripts/seo/relatorio-titulos.mjs --antes /tmp/out-antes --exemplos 10
//        # compara com o build anterior e mostra 10 exemplos (os primeiros que mudaram, espalhados
//        # por tipo de página); ou --exemplos /contactos/,/faq/,/produto/toronto/ para os escolher
//
// Falha (exit 1) só se uma página indexável não tiver <title> ou tiver o <title> vazio. Títulos
// compridos, duplicados e a marca fora do padrão «… | Evaplace» são avisos (exit 0).

import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createRequire } from "node:module";

const { parse } = createRequire(import.meta.url)("node-html-parser");

const args = process.argv.slice(2);
const opt = (nome, def) => {
  const i = args.indexOf(nome);
  return i >= 0 ? args[i + 1] : def;
};
const OUT = opt("--out", "out");
const LIMITE = Number(opt("--limite", "60"));
const MD = opt("--md", "");
const ANTES = opt("--antes", "");
const EXEMPLOS = opt("--exemplos", ANTES ? "10" : "");

if (!existsSync(OUT)) {
  console.error(`✗ ${OUT} não existe. Corre primeiro: npm run build`);
  process.exit(1);
}

function paginas(dir, partes = []) {
  const res = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) {
      if (e.name === "_next" || e.name === "api") continue;
      res.push(...paginas(join(dir, e.name), [...partes, e.name]));
    } else if (e.name === "index.html") {
      res.push({ partes, ficheiro: join(dir, e.name) });
    }
  }
  return res;
}

/** url → { titulo, noindex } */
function lerTitulos(pasta) {
  const mapa = new Map();
  for (const { partes, ficheiro } of paginas(pasta)) {
    const url = partes.length ? `/${partes.join("/")}/` : "/";
    const raiz = parse(readFileSync(ficheiro, "utf8"));
    const noindex = raiz
      .querySelectorAll("meta")
      .some(
        (m) =>
          (m.getAttribute("name") ?? "").toLowerCase() === "robots" &&
          /noindex/i.test(m.getAttribute("content") ?? "")
      );
    const t = raiz.querySelector("title");
    mapa.set(url, { titulo: t ? t.text.replace(/\s+/g, " ").trim() : null, noindex });
  }
  return mapa;
}

const comprimento = (s) => (s === "(sem título)" ? 0 : Array.from(s).length);

/** Onde se edita o título desta página. */
function ondeEditar(url) {
  const [a, b] = url.split("/").filter(Boolean);
  if (!a) return "código (homepage)";
  if (a === "produto" && b) return "Sanity → Casa → Título SEO";
  if (a === "projetos" && b) return "Sanity → Projeto → Título SEO";
  if (a === "paginas" && b) return "Sanity → Página (título da página)";
  if (a === "recrutamento" && b) return "Sanity → Vaga (título da vaga)";
  if (existsSync(join("app", a))) return "código (página fixa)";
  return "Sanity → Post → Título SEO";
}

const atuais = lerTitulos(OUT);
const indexaveis = [...atuais].filter(([, v]) => !v.noindex);
const erros = [];
const avisosMarca = [];
const longos = [];
const porTitulo = new Map();

for (const [url, { titulo }] of indexaveis) {
  if (titulo === null || titulo === "") {
    erros.push(`${url}: sem <title>${titulo === "" ? " (vazio)" : ""}.`);
    continue;
  }
  if (!/ \| Evaplace$/.test(titulo) && url !== "/") avisosMarca.push({ url, titulo });
  if (comprimento(titulo) > LIMITE) longos.push({ url, titulo, n: comprimento(titulo) });
  porTitulo.set(titulo, [...(porTitulo.get(titulo) ?? []), url]);
}
longos.sort((a, b) => b.n - a.n || a.url.localeCompare(b.url));
const duplicados = [...porTitulo].filter(([, urls]) => urls.length > 1);

const linhas = [];
const out = (s = "") => linhas.push(s);
out(`# Relatório de títulos (<title>)`);
out();
out(`Páginas em ${OUT}/: ${atuais.size} (indexáveis ${indexaveis.length}, noindex ${atuais.size - indexaveis.length}).`);
out(`Limite: ${LIMITE} caracteres (o que a Google costuma mostrar). Contam-se os caracteres do título completo, com « | Evaplace».`);
out();
out(`- Títulos com mais de ${LIMITE} caracteres: **${longos.length}** de ${indexaveis.length}`);
out(`- Títulos duplicados: ${duplicados.length}`);
out(`- Páginas sem <title>: ${erros.length}`);
out(`- Fora do padrão «… | Evaplace» (a homepage está excluída): ${avisosMarca.length}`);
out();

if (longos.length) {
  out(`## Títulos com mais de ${LIMITE} caracteres (para encurtar à mão)`);
  out();
  out(`| Nº | Caracteres | Página | Título atual | Onde editar |`);
  out(`|---:|---:|---|---|---|`);
  longos.forEach((l, i) => out(`| ${i + 1} | ${l.n} | ${l.url} | ${l.titulo.replaceAll("|", "\\|")} | ${ondeEditar(l.url)} |`));
  out();
  out(
    `Dica: o site acrescenta « | Evaplace» (11 caracteres) ao que escrever em «Título SEO»; por isso o texto do campo deve ter até ${
      LIMITE - 11
    } caracteres.`
  );
  out();
}
if (duplicados.length) {
  out(`## Títulos duplicados`);
  out();
  for (const [t, urls] of duplicados) out(`- «${t}» → ${urls.join(", ")}`);
  out();
}
if (avisosMarca.length) {
  out(`## Fora do padrão «… | Evaplace»`);
  out();
  for (const a of avisosMarca) out(`- ${a.url} → «${a.titulo}»`);
  out();
}

// Antes / depois
if (ANTES) {
  if (!existsSync(ANTES)) {
    console.error(`✗ ${ANTES} não existe.`);
    process.exit(1);
  }
  const antes = lerTitulos(ANTES);
  const mudaram = indexaveis
    .filter(([url, v]) => antes.has(url) && antes.get(url).titulo !== v.titulo)
    .map(([url, v]) => ({ url, antes: antes.get(url).titulo ?? "(sem título)", depois: v.titulo ?? "(sem título)" }));
  let escolhidos;
  if (/^\d+$/.test(EXEMPLOS)) {
    // espalha por tipo: páginas fixas, artigos, casas, projetos
    const tipo = (u) => (u.startsWith("/produto/") ? "casa" : u.startsWith("/projetos/") ? "projeto" : ondeEditar(u).startsWith("código") ? "fixa" : "artigo");
    const grupos = { fixa: [], artigo: [], casa: [], projeto: [] };
    for (const m of mudaram) grupos[tipo(m.url)]?.push(m);
    const quota = { fixa: 4, artigo: 3, casa: 2, projeto: 1 };
    escolhidos = [];
    for (const [g, q] of Object.entries(quota)) escolhidos.push(...grupos[g].slice(0, q));
    for (const m of mudaram) if (escolhidos.length < Number(EXEMPLOS) && !escolhidos.includes(m)) escolhidos.push(m);
    escolhidos = escolhidos.slice(0, Number(EXEMPLOS));
  } else {
    const pedidos = EXEMPLOS.split(",").map((u) => u.trim()).filter(Boolean);
    escolhidos = pedidos.map((u) => mudaram.find((m) => m.url === u) ?? { url: u, antes: antes.get(u)?.titulo ?? "(sem título)", depois: atuais.get(u)?.titulo ?? "(sem título)" });
  }
  out(`## Antes e depois (${escolhidos.length} exemplos; ${mudaram.length} páginas mudaram de título)`);
  out();
  out(`| Página | Antes | Depois |`);
  out(`|---|---|---|`);
  for (const m of escolhidos) out(`| ${m.url} | ${m.antes.replaceAll("|", "\\|")} (${comprimento(m.antes)}) | ${m.depois.replaceAll("|", "\\|")} (${comprimento(m.depois)}) |`);
  out();
}

const texto = linhas.join("\n");
console.log(texto);
if (MD) {
  writeFileSync(MD, texto + "\n");
  console.log(`(gravado em ${MD})`);
}
if (erros.length) {
  console.error(`\n✗ ${erros.length} erro(s):`);
  for (const e of erros) console.error(`  - ${e}`);
  process.exit(1);
}
