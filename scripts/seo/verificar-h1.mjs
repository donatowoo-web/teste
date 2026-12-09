// Conta os <h1> de cada página indexável do build (out/**/index.html): tem de haver exatamente 1,
// com texto.
//
// Uso (depois de `npm run build`):
//   node scripts/seo/verificar-h1.mjs               # pasta out/
//   node scripts/seo/verificar-h1.mjs --out out     # outra pasta de build
//   node scripts/seo/verificar-h1.mjs --lista       # mostra também o H1 de cada página
//
// Falha (exit 1) se uma página indexável (sem noindex) tiver 0 ou mais de 1 H1, ou um H1 vazio.
// Páginas com noindex (404, backoffice, clientes, campanha-projeto, obrigado) são ignoradas.
// Só lê: não escreve em nenhum sítio.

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

const erros = [];
let indexaveis = 0;
let comNoindex = 0;

for (const { partes, ficheiro } of paginas(OUT)) {
  const rotulo = partes.length ? `/${partes.join("/")}/` : "/";
  const raiz = parse(readFileSync(ficheiro, "utf8"));

  const noindex = raiz
    .querySelectorAll("meta")
    .some(
      (m) =>
        (m.getAttribute("name") ?? "").toLowerCase() === "robots" &&
        /noindex/i.test(m.getAttribute("content") ?? "")
    );
  if (noindex) {
    comNoindex++;
    continue;
  }
  indexaveis++;

  const h1s = raiz.querySelectorAll("h1");
  const textos = h1s.map((h) => h.text.replace(/\s+/g, " ").trim());
  if (LISTA) console.log(`${h1s.length === 1 ? "✓" : "✗"} ${rotulo}  [${h1s.length}]  ${textos.join(" | ")}`);
  if (h1s.length !== 1) erros.push(`${rotulo}: ${h1s.length} H1 (esperado 1)${textos.length ? " → " + textos.join(" | ") : ""}`);
  else if (!textos[0]) erros.push(`${rotulo}: H1 vazio.`);
}

console.log(`Páginas em ${OUT}/: ${indexaveis + comNoindex} (indexáveis ${indexaveis}, noindex ${comNoindex})`);
if (erros.length) {
  console.error(`\n✗ ${erros.length} erro(s):`);
  for (const e of erros) console.error(`  - ${e}`);
  process.exit(1);
}
console.log(`✓ H1 OK: as ${indexaveis} páginas indexáveis têm exatamente 1 H1.`);
