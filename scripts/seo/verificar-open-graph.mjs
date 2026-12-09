// Verifica o Open Graph / Twitter Card do build (out/**/index.html).
//
// Uso (depois de `npm run build`):
//   node scripts/seo/verificar-open-graph.mjs               # pasta out/
//   node scripts/seo/verificar-open-graph.mjs --out out     # outra pasta de build
//   node scripts/seo/verificar-open-graph.mjs --sem-rede    # não pede imagens externas (só confere o disco)
//   node scripts/seo/verificar-open-graph.mjs --live        # as imagens de www.evaplace.pt também
//                                                           # são pedidas ao site publicado (depois do deploy)
//   node scripts/seo/verificar-open-graph.mjs --lista       # mostra og:image de cada página
//
// Em cada página indexável (sem noindex) falha (exit 1) se:
//   - faltar (ou estiver vazio / repetido) og:title, og:description, og:url, og:type, og:image,
//     og:site_name ou twitter:card;
//   - twitter:card não for summary_large_image;
//   - og:url não for igual à canónica (<link rel="canonical">);
//   - og:image não for um URL absoluto https://;
//   - og:image não responder: imagens de www.evaplace.pt têm de existir em out/ (ou, com --live,
//     responder 200 no site publicado); as externas (cdn.sanity.io) têm de responder 200 com
//     content-type image/*.
// Só lê (e faz pedidos GET/HEAD às imagens): não escreve em nenhum sítio.

import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { createRequire } from "node:module";

const { parse } = createRequire(import.meta.url)("node-html-parser");

const args = process.argv.slice(2);
const opt = (nome, def) => {
  const i = args.indexOf(nome);
  return i >= 0 ? args[i + 1] : def;
};
const OUT = opt("--out", "out");
const SEM_REDE = args.includes("--sem-rede");
const LIVE = args.includes("--live");
const LISTA = args.includes("--lista");
const BASE = "https://www.evaplace.pt";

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
const erro = (m) => erros.push(m);

const OBRIGATORIAS = [
  ["property", "og:title"],
  ["property", "og:description"],
  ["property", "og:url"],
  ["property", "og:type"],
  ["property", "og:image"],
  ["property", "og:site_name"],
  ["name", "twitter:card"],
];

const imagens = new Map(); // url -> [páginas]
let indexaveis = 0;
let comNoindex = 0;
let imagemPadrao = 0;

for (const { partes, ficheiro } of paginas(OUT)) {
  const rotulo = partes.length ? `/${partes.join("/")}/` : "/";
  const raiz = parse(readFileSync(ficheiro, "utf8"));
  const metas = raiz.querySelectorAll("meta");

  const noindex = metas.some(
    (m) =>
      (m.getAttribute("name") ?? "").toLowerCase() === "robots" &&
      /noindex/i.test(m.getAttribute("content") ?? "")
  );
  if (noindex) {
    comNoindex++;
    continue;
  }
  indexaveis++;

  const valores = (atributo, nome) =>
    metas
      .filter((m) => (m.getAttribute(atributo) ?? "").toLowerCase() === nome)
      .map((m) => (m.getAttribute("content") ?? "").trim());
  const um = (atributo, nome) => {
    const v = valores(atributo, nome);
    if (v.length === 0) {
      erro(`${rotulo}: falta ${nome}.`);
      return undefined;
    }
    if (v.length > 1) erro(`${rotulo}: ${v.length}× ${nome} (esperado 1).`);
    if (!v[0]) {
      erro(`${rotulo}: ${nome} vazio.`);
      return undefined;
    }
    return v[0];
  };

  const tags = Object.fromEntries(OBRIGATORIAS.map(([a, n]) => [n, um(a, n)]));

  if (tags["twitter:card"] && tags["twitter:card"] !== "summary_large_image") {
    erro(`${rotulo}: twitter:card = «${tags["twitter:card"]}» (esperado summary_large_image).`);
  }

  const canonicas = raiz
    .querySelectorAll("link")
    .filter((l) => (l.getAttribute("rel") ?? "").toLowerCase() === "canonical")
    .map((l) => l.getAttribute("href") ?? "");
  if (canonicas.length !== 1) {
    erro(`${rotulo}: ${canonicas.length} canónicas (esperado 1).`);
  } else if (tags["og:url"] && tags["og:url"] !== canonicas[0]) {
    erro(`${rotulo}: og:url (${tags["og:url"]}) ≠ canónica (${canonicas[0]}).`);
  }

  const img = tags["og:image"];
  if (img) {
    if (!/^https:\/\/[^/\s]+\/\S+/.test(img)) {
      erro(`${rotulo}: og:image não é um URL absoluto https:// → ${img}`);
    } else {
      if (!imagens.has(img)) imagens.set(img, []);
      imagens.get(img).push(rotulo);
      if (img === `${BASE}/og/evaplace-1200x630.jpg`) imagemPadrao++;
    }
  }
  const imgTw = valores("name", "twitter:image");
  if (imgTw.length !== 1 || (img && imgTw[0] !== img)) {
    erro(`${rotulo}: twitter:image em falta ou diferente de og:image.`);
  }
  if (LISTA) console.log(`${rotulo}\n    og:image ${img ?? "(nenhuma)"}`);
}

// ---------- as imagens respondem? ----------
async function pedir(url) {
  const tentar = async (method) => {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 20000);
    try {
      return await fetch(url, { method, redirect: "follow", signal: ctl.signal });
    } finally {
      clearTimeout(t);
    }
  };
  let r = await tentar("HEAD");
  if (!r.ok) r = await tentar("GET");
  return r;
}

function ficheiroLocal(url) {
  const caminho = new URL(url).pathname;
  let decodificado;
  try {
    decodificado = decodeURIComponent(caminho);
  } catch {
    return undefined;
  }
  const f = join(OUT, decodificado);
  return existsSync(f) && statSync(f).isFile() ? f : undefined;
}

let verificadasRede = 0;
let verificadasDisco = 0;
const lista = [...imagens.entries()];
let proximo = 0;
async function trabalhador() {
  while (proximo < lista.length) {
    const [url, paginasDaImagem] = lista[proximo++];
    const onde = `${paginasDaImagem[0]}${paginasDaImagem.length > 1 ? ` (+${paginasDaImagem.length - 1})` : ""}`;
    const noSite = url.startsWith(`${BASE}/`);
    if (noSite) {
      if (!ficheiroLocal(url)) erro(`${onde}: og:image não existe em ${OUT}/ → ${url}`);
      else verificadasDisco++;
      if (!LIVE) continue;
    } else if (SEM_REDE) {
      continue;
    }
    try {
      const r = await pedir(url);
      verificadasRede++;
      const tipo = r.headers.get("content-type") ?? "";
      if (!r.ok) erro(`${onde}: og:image responde ${r.status} → ${url}`);
      else if (!/^image\//i.test(tipo)) erro(`${onde}: og:image com content-type «${tipo}» → ${url}`);
    } catch (e) {
      erro(`${onde}: og:image não respondeu (${e?.cause?.code ?? e?.message ?? e}) → ${url}`);
    }
  }
}
await Promise.all(Array.from({ length: 6 }, trabalhador));

console.log(
  `Páginas em ${OUT}/: ${indexaveis + comNoindex} (indexáveis ${indexaveis}, noindex ${comNoindex})`
);
console.log(
  `Imagens og:image distintas: ${imagens.size} (${verificadasDisco} conferidas no disco, ${verificadasRede} pedidas por rede${SEM_REDE ? "; --sem-rede" : ""}); páginas com a imagem de reserva: ${imagemPadrao}`
);
if (erros.length) {
  console.error(`\n✗ ${erros.length} erro(s):`);
  for (const e of erros) console.error(`  - ${e}`);
  process.exit(1);
}
console.log(
  `✓ Open Graph OK: ${indexaveis} páginas indexáveis com og:title/description/image/url/type, twitter:card, og:url = canónica e og:image absoluto a responder.`
);
