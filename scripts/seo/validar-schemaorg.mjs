// Valida o JSON-LD do build com o validador oficial do schema.org (validator.schema.org), de
// forma programática: envia só os <script type="application/ld+json"> de cada página e conta
// erros e avisos. Precisa de rede. O endereço /validate não é uma API documentada: se mudar,
// valida à mão em https://validator.schema.org/ (colar o código) ou no Rich Results Test.
//
// Uso (depois de `npm run build`):
//   node scripts/seo/validar-schemaorg.mjs                 # amostra: /, /faq/, 2 artigos, 2 casas
//   node scripts/seo/validar-schemaorg.mjs --todas         # todas as páginas com JSON-LD (devagar, ~3 min;
//                                                          o Google pode cortar com 429: repete com --paginas)
//   node scripts/seo/validar-schemaorg.mjs --paginas /,/faq/
//   node scripts/seo/validar-schemaorg.mjs --out out --detalhe     # mostra cada erro/aviso
//
// Falha (exit 1) se o validador apontar ERROS. Avisos (ex.: propriedades «recomendadas») não
// falham: mostram-se. Não é o Rich Results Test da Google (que verifica elegibilidade a
// resultados ricos): esse é manual.

import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { createRequire } from "node:module";

const { parse } = createRequire(import.meta.url)("node-html-parser");
const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const OUT = opt("--out", "out");
const TODAS = args.includes("--todas");
const DETALHE = args.includes("--detalhe");
const PAGINAS = opt("--paginas", "").split(",").map((s) => s.trim()).filter(Boolean);

if (!existsSync(OUT)) { console.error(`✗ ${OUT} não existe. Corre primeiro: npm run build`); process.exit(1); }

function paginas(dir, partes = []) {
  const res = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) { if (e.name === "_next" || e.name === "api") continue; res.push(...paginas(join(dir, e.name), [...partes, e.name])); }
    else if (e.name === "index.html") res.push({ url: partes.length ? `/${partes.join("/")}/` : "/", ficheiro: join(dir, e.name) });
  }
  return res;
}

const comJsonLd = [];
for (const { url, ficheiro } of paginas(OUT)) {
  const raiz = parse(readFileSync(ficheiro, "utf8"));
  const blocos = raiz.querySelectorAll('script[type="application/ld+json"]').map((b) => b.text);
  if (blocos.length) comJsonLd.push({ url, blocos, artigo: raiz.querySelectorAll("meta").some((m) => m.getAttribute("property") === "og:type" && m.getAttribute("content") === "article") });
}

let escolhidas;
if (PAGINAS.length) escolhidas = comJsonLd.filter((p) => PAGINAS.includes(p.url));
else if (TODAS) escolhidas = comJsonLd;
else {
  const art = comJsonLd.filter((p) => p.artigo).slice(0, 2);
  const prod = comJsonLd.filter((p) => p.url.startsWith("/produto/")).slice(0, 2);
  escolhidas = [...comJsonLd.filter((p) => p.url === "/" || p.url === "/faq/"), ...art, ...prod];
}
if (escolhidas.length === 0) { console.error("✗ nenhuma página com JSON-LD escolhida."); process.exit(1); }

const pausa = (ms) => new Promise((r) => setTimeout(r, ms));
async function validar(blocos) {
  const html = blocos.map((b) => `<script type="application/ld+json">${b}</script>`).join("\n");
  for (let tentativa = 1; tentativa <= 5; tentativa++) {
    const resp = await fetch("https://validator.schema.org/validate", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ html }).toString(),
    });
    if (resp.status === 429 || resp.status >= 500) { await pausa(Number(resp.headers.get("retry-after") ?? 5) * 1000 * tentativa); continue; }
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const txt = (await resp.text()).replace(/^\)\]\}'\s*/, "");
    return JSON.parse(txt);
  }
  throw new Error("validador indisponível: limite de pedidos do Google (429/5xx ou página «sorry»). Espera uns minutos e repete só estas páginas com --paginas");
}

function recolher(resp) {
  const res = { erros: [], avisos: [], tipos: [] };
  const ver = (lista, tipo, onde) => { for (const e of lista ?? []) (/ERROR/i.test(JSON.stringify(e.ownerToSeverity ?? "")) || e.isSevere ? res.erros : res.avisos).push(`${e.errorType} ${JSON.stringify(e.args)}${onde ? ` em ${onde}` : ""}`); };
  const percorrer = (no, onde) => {
    for (const t of no.types ?? []) ver(t.errors, t.value, no.typeGroup);
    for (const p of no.properties ?? []) ver(p.errors, p.pred, no.typeGroup);
    for (const sub of no.nodeProperties ?? []) for (const n of sub.nodes ?? []) percorrer(n, no.typeGroup);
    if (no.typeGroup) res.tipos.push(no.typeGroup);
  };
  for (const g of resp.tripleGroups ?? []) for (const n of g.nodes ?? []) percorrer(n);
  return res;
}

let totalErros = 0, totalAvisos = 0;
console.log(`A validar ${escolhidas.length} página(s) em validator.schema.org…`);
for (const p of escolhidas) {
  try {
    const resp = await validar(p.blocos);
    const r = recolher(resp);
    const nErr = Math.max(resp.totalNumErrors ?? 0, r.erros.length);
    const nAv = Math.max(resp.totalNumWarnings ?? 0, r.avisos.length);
    totalErros += nErr; totalAvisos += nAv;
    console.log(`${nErr ? "✗" : "✓"} ${p.url}  objetos ${resp.numObjects}  erros ${nErr}  avisos ${nAv}  [${[...new Set(r.tipos)].join(", ")}]`);
    if (DETALHE || nErr) { for (const e of r.erros) console.log(`    ERRO  ${e}`); }
    if (DETALHE) for (const a of r.avisos) console.log(`    aviso ${a}`);
  } catch (e) {
    totalErros++;
    console.log(`✗ ${p.url}  falhou: ${e.message}`);
  }
  await pausa(TODAS ? 2500 : 1200); // --todas: ~65 pedidos seguidos; abaixo disto o Google corta (429)
}
console.log(`\nTotal: ${totalErros} erro(s), ${totalAvisos} aviso(s) em ${escolhidas.length} página(s).`);
if (totalErros) process.exit(1);
console.log("✓ validator.schema.org: sem erros.");
