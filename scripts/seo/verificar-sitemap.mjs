// Verifica o sitemap gerado pelo build (out/sitemap.xml).
//
// Uso (depois de `npm run build`):
//   node scripts/seo/verificar-sitemap.mjs                 # out/sitemap.xml
//   node scripts/seo/verificar-sitemap.mjs --out out       # outra pasta de build
//   node scripts/seo/verificar-sitemap.mjs --sem-sanity    # não compara o lastmod com o Sanity (sem rede)
//
// Falha (exit 1) se o sitemap tiver:
//   - URLs que não sejam https://www.evaplace.pt/<caminho>/ (com barra no fim, sem query nem #);
//   - URLs repetidos;
//   - URLs sem página correspondente em out/ (out/<caminho>/index.html), ou com noindex;
//   - /backoffice, /clientes, /obrigado, /api, /_next, rascunhos (drafts.*);
//   - lastmod inválido, no futuro, ou diferente do _updatedAt real do Sanity (leitura pública).
// Avisos (não falham): páginas indexáveis em out/ que não estão no sitemap; muitos URLs
// com o mesmo lastmod ao milissegundo (sinal de data do build).
// Só lê: não escreve em nenhum sítio nem altera o Sanity.

import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";

const args = process.argv.slice(2);
const opt = (nome, def) => {
  const i = args.indexOf(nome);
  return i >= 0 ? args[i + 1] : def;
};
const OUT = opt("--out", "out");
const SEM_SANITY = args.includes("--sem-sanity");
const BASE = "https://www.evaplace.pt";
const PROIBIDOS = ["backoffice", "clientes", "obrigado", "api", "_next", "sanity", "campanha-projeto"];

const erros = [];
const avisos = [];
const erro = (m) => erros.push(m);

const ficheiro = join(OUT, "sitemap.xml");
if (!existsSync(ficheiro)) {
  console.error(`✗ ${ficheiro} não existe. Corre primeiro: npm run build`);
  process.exit(1);
}
const xml = readFileSync(ficheiro, "utf8");
const entradas = [...xml.matchAll(/<url>([\s\S]*?)<\/url>/g)].map((m) => {
  const bloco = m[1];
  const loc = bloco.match(/<loc>([^<]*)<\/loc>/)?.[1]?.trim();
  const lastmod = bloco.match(/<lastmod>([^<]*)<\/lastmod>/)?.[1]?.trim();
  return { loc, lastmod };
});

if (entradas.length === 0) erro("O sitemap não tem nenhum <url>.");

// ---------- 1. Forma dos URLs e existência em out/ ----------
const vistos = new Set();
const noSitemap = new Set(); // caminhos (decodificados) presentes no sitemap
for (const { loc, lastmod } of entradas) {
  if (!loc) {
    erro("Há um <url> sem <loc>.");
    continue;
  }
  if (vistos.has(loc)) erro(`URL repetido: ${loc}`);
  vistos.add(loc);

  let u;
  try {
    u = new URL(loc);
  } catch {
    erro(`URL inválido: ${loc}`);
    continue;
  }
  if (!loc.startsWith(`${BASE}/`)) erro(`Não é ${BASE}/…: ${loc}`);
  if (u.search || u.hash) erro(`Tem query ou #: ${loc}`);
  if (!u.pathname.endsWith("/")) erro(`Sem barra no fim: ${loc}`);
  if (u.pathname.includes("//")) erro(`Barras duplas: ${loc}`);

  const troços = u.pathname.split("/").filter(Boolean).map((t) => decodeURIComponent(t));
  noSitemap.add("/" + troços.join("/"));

  if (troços.some((t) => PROIBIDOS.includes(t.toLowerCase()) || t.startsWith("drafts."))) {
    erro(`Página que não pode estar no sitemap: ${loc}`);
  }

  const html = join(OUT, ...troços, "index.html");
  if (!existsSync(html)) {
    erro(`Não existe em ${OUT}/ (${relative(".", html)}): ${loc}`);
  } else if (/<meta[^>]+name=["']robots["'][^>]+content=["'][^"']*noindex/i.test(readFileSync(html, "utf8"))) {
    erro(`A página tem noindex mas está no sitemap: ${loc}`);
  }

  if (lastmod) {
    const d = new Date(lastmod);
    if (Number.isNaN(d.getTime())) erro(`lastmod inválido (${lastmod}): ${loc}`);
    else if (d.getTime() > Date.now() + 60_000) erro(`lastmod no futuro (${lastmod}): ${loc}`);
  }
}

// ---------- 2. lastmod igual ao _updatedAt real do Sanity ----------
let comparados = 0;
if (!SEM_SANITY) {
  const consulta = `{
    "post": *[_type=="post" && defined(slug.current) && !(_id in path("drafts.**"))]{"s":slug.current,"u":_updatedAt},
    "casa": *[_type=="casa" && defined(slug.current) && !(_id in path("drafts.**"))]{"s":slug.current,"u":_updatedAt},
    "projeto": *[_type=="projeto" && defined(slug.current) && !(_id in path("drafts.**"))]{"s":slug.current,"u":_updatedAt},
    "job": *[_type=="job" && defined(slug.current) && !(_id in path("drafts.**"))]{"s":slug.current,"u":_updatedAt},
    "page": *[_type=="page" && defined(slug.current) && !(_id in path("drafts.**"))]{"s":slug.current,"u":_updatedAt}
  }`;
  try {
    const r = await fetch(
      `https://onxd36ek.api.sanity.io/v2024-01-01/data/query/production?query=${encodeURIComponent(consulta)}`
    );
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const { result } = await r.json();
    const real = new Map(); // caminho decodificado → _updatedAt
    for (const d of result.post) real.set(`/${d.s}`, d.u);
    for (const d of result.casa) real.set(`/produto/${d.s}`, d.u);
    for (const d of result.projeto) real.set(`/projetos/${d.s}`, d.u);
    for (const d of result.job) real.set(`/recrutamento/${d.s}`, d.u);
    for (const d of result.page) real.set(`/paginas/${d.s}`, d.u);

    for (const { loc, lastmod } of entradas) {
      if (!loc) continue;
      const caminho = "/" + new URL(loc).pathname.split("/").filter(Boolean).map(decodeURIComponent).join("/");
      const esperado = real.get(caminho);
      if (esperado) {
        comparados++;
        if (!lastmod) erro(`Falta o lastmod (Sanity tem ${esperado}): ${loc}`);
        else if (new Date(lastmod).getTime() !== new Date(esperado).getTime()) {
          erro(`lastmod ${lastmod} ≠ _updatedAt do Sanity ${esperado}: ${loc}`);
        }
      }
    }
  } catch (e) {
    erro(`Não consegui ler o Sanity para comparar o lastmod (${e.message}). Usa --sem-sanity só se não houver rede.`);
  }
}

// ---------- 3. Avisos ----------
const porData = new Map();
for (const { lastmod } of entradas) {
  if (lastmod) porData.set(lastmod, (porData.get(lastmod) ?? 0) + 1);
}
for (const [data, n] of porData) {
  if (n >= 10 && !data.endsWith(".000Z")) {
    avisos.push(`${n} URLs com o mesmo lastmod ${data} (parece data do build, não _updatedAt).`);
  }
}

function paginasEmOut(dir, acc = []) {
  for (const nome of readdirSync(dir)) {
    const p = join(dir, nome);
    if (nome === "_next" || nome === "backoffice" || nome === "api") continue;
    if (statSync(p).isDirectory()) paginasEmOut(p, acc);
    else if (nome === "index.html") acc.push(relative(OUT, dir).split(sep).join("/"));
  }
  return acc;
}
const foraDoSitemap = paginasEmOut(OUT)
  .map((c) => "/" + c)
  .filter((c) => c !== "/" && !noSitemap.has(c))
  .filter((c) => !PROIBIDOS.some((p) => c.split("/")[1]?.toLowerCase() === p))
  .filter((c) => {
    const html = readFileSync(join(OUT, ...c.split("/").filter(Boolean), "index.html"), "utf8");
    return !/<meta[^>]+name=["']robots["'][^>]+content=["'][^"']*noindex/i.test(html);
  });
if (foraDoSitemap.length) {
  avisos.push(`Páginas em ${OUT}/ indexáveis que não estão no sitemap: ${foraDoSitemap.join(", ")}`);
}

// ---------- Resultado ----------
console.log(`Sitemap: ${entradas.length} URLs; ${comparados} comparados com o _updatedAt do Sanity.`);
for (const a of avisos) console.log(`⚠ ${a}`);
if (erros.length) {
  console.log(`\n✗ ${erros.length} erro(s):`);
  for (const e of erros.slice(0, 60)) console.log(`  - ${e}`);
  if (erros.length > 60) console.log(`  … e mais ${erros.length - 60}`);
  process.exit(1);
}
console.log("✓ Todos os URLs: https://www.evaplace.pt/…/ com barra, existem em out/, indexáveis e sem duplicados; lastmod = _updatedAt real.");
