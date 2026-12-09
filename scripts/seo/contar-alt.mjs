// Conta as imagens sem texto alternativo (alt) em cada página do build (out/**/index.html).
//
// Uso (depois de `npm run build`):
//   node scripts/seo/contar-alt.mjs                  # pasta out/, falha se houver imagens de conteúdo sem alt
//   node scripts/seo/contar-alt.mjs --out /tmp/out-antes --so-contar   # só conta (exit 0), p.ex. no build «antes»
//   node scripts/seo/contar-alt.mjs --lista          # mostra cada imagem sem alt (página + endereço)
//
// Três grupos:
//   - sem atributo alt            → erro (o leitor de ecrã lê o nome do ficheiro)
//   - alt="" em imagem de conteúdo → erro (a imagem fica sem descrição)
//   - alt="" decorativa           → permitido, de propósito: a imagem (ou um elemento acima dela)
//                                    tem aria-hidden="true", ou a imagem tem role="presentation"/"none".
// Páginas com noindex (404, backoffice, clientes, campanha-projeto, obrigado) também contam: as
// imagens existem na mesma. Só lê: não escreve em nenhum sítio.

import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { createRequire } from "node:module";

const { parse } = createRequire(import.meta.url)("node-html-parser");

const args = process.argv.slice(2);
const opt = (nome, def) => {
  const i = args.indexOf(nome);
  return i >= 0 ? args[i + 1] : def;
};
const OUT = opt("--out", "out");
const LISTA = args.includes("--lista");
const SO_CONTAR = args.includes("--so-contar");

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

function decorativa(img) {
  const role = (img.getAttribute("role") ?? "").toLowerCase();
  if (role === "presentation" || role === "none") return true;
  for (let n = img; n && n.getAttribute; n = n.parentNode) {
    if ((n.getAttribute("aria-hidden") ?? "").toLowerCase() === "true") return true;
  }
  return false;
}

const resumo = { paginas: 0, imagens: 0, semAlt: 0, vazioConteudo: 0, vazioDecorativo: 0, comAlt: 0 };
const problemas = [];
const porPagina = new Map();

for (const { partes, ficheiro } of paginas(OUT)) {
  const rotulo = partes.length ? `/${partes.join("/")}/` : "/";
  const raiz = parse(readFileSync(ficheiro, "utf8"));
  resumo.paginas++;
  for (const img of raiz.querySelectorAll("img")) {
    resumo.imagens++;
    const alt = img.getAttribute("alt");
    const src = (img.getAttribute("src") ?? "").replace(/(production\/[0-9a-f]{12})[0-9a-f]+/, "$1…").slice(0, 110);
    let tipo = null;
    if (alt === undefined) tipo = "sem atributo alt";
    else if (alt.trim() === "") tipo = decorativa(img) ? null : "alt vazio em imagem de conteúdo";

    if (alt !== undefined && alt.trim() === "" && !tipo) resumo.vazioDecorativo++;
    else if (tipo === "sem atributo alt") resumo.semAlt++;
    else if (tipo) resumo.vazioConteudo++;
    else resumo.comAlt++;

    if (tipo) {
      problemas.push({ rotulo, tipo, src });
      porPagina.set(rotulo, (porPagina.get(rotulo) ?? 0) + 1);
    }
  }
}

console.log(`Páginas em ${OUT}/: ${resumo.paginas} · imagens: ${resumo.imagens}`);
console.log(`  com alt:                           ${resumo.comAlt}`);
console.log(`  alt="" decorativo (de propósito):  ${resumo.vazioDecorativo}`);
console.log(`  SEM atributo alt:                  ${resumo.semAlt}`);
console.log(`  alt="" em imagem de conteúdo:      ${resumo.vazioConteudo}`);
const total = resumo.semAlt + resumo.vazioConteudo;
console.log(`  → imagens de conteúdo sem alt:     ${total} em ${porPagina.size} página(s)`);

if (LISTA) {
  for (const [pg, n] of porPagina) console.log(`    ${n} × ${pg}`);
  for (const p of problemas) console.log(`    ${p.rotulo}  [${p.tipo}]  ${p.src}`);
}

if (total > 0 && !SO_CONTAR) {
  console.error(`\n✗ ${total} imagem(ns) de conteúdo sem alt. Corre com --lista para ver quais.`);
  process.exit(1);
}
if (total === 0) console.log(`✓ alt OK: nenhuma imagem de conteúdo sem alt.`);
