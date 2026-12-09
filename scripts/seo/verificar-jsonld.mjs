// Valida o JSON-LD (dados estruturados) do build (out/**/index.html): JSON válido e campos
// obrigatórios, por tipo de página. Só lê: não escreve em nenhum sítio e não faz pedidos de rede.
//
// Uso (depois de `npm run build`):
//   node scripts/seo/verificar-jsonld.mjs               # pasta out/
//   node scripts/seo/verificar-jsonld.mjs --out out     # outra pasta de build
//   node scripts/seo/verificar-jsonld.mjs --lista       # mostra os tipos encontrados em cada página
//
// O que verifica:
//   - TODAS as páginas: cada <script type="application/ld+json"> é JSON válido, com @context
//     https://schema.org e @type; nunca há Product, Offer nem preço.
//   - Homepage: 1 HomeAndConstructionBusiness com name, url, logo, telephone, morada
//     (R. Rio 15, 4475-493, Maia, PT), geo, horário (seg–sex 09:30–13:00 e 14:00–18:30, sem
//     sábado nem domingo), sameAs (Instagram, Facebook, LinkedIn, Perfil Google, TikTok) e
//     areaServed IGUAL, concelho a concelho, à lista visível em /zonas-de-atuacao/.
//   - Artigos (og:type=article): Article (headline = H1, image absoluta, datas ISO, autor e editor
//     Evaplace, mainEntityOfPage = canónica) + BreadcrumbList (Início › Blog › artigo, com
//     o URL do artigo igual à canónica).
//   - /faq/: FAQPage com as MESMAS perguntas e respostas (mesmo texto, mesma ordem) que a
//     página mostra.
//   - /produto/<casa>/: BreadcrumbList (Início › Casas › casa) e imagens (ImageObject).
//   - Todas as outras páginas indexáveis não têm JSON-LD de tipos que não lhes cabem (Article,
//     FAQPage, HomeAndConstructionBusiness só nas páginas acima).
// Falha (exit 1) se alguma regra não se cumprir.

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
const BASE = "https://www.evaplace.pt";

if (!existsSync(OUT)) {
  console.error(`✗ ${OUT} não existe. Corre primeiro: npm run build`);
  process.exit(1);
}

const norm = (t) => (t ?? "").replace(/[\s ]+/g, " ").trim();
const erros = [];
const erro = (pagina, msg) => erros.push(`${pagina}: ${msg}`);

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

const tipos = (o) => (Array.isArray(o?.["@type"]) ? o["@type"] : o?.["@type"] ? [o["@type"]] : []);
const ehTipo = (o, t) => tipos(o).includes(t);
const arr = (v) => (Array.isArray(v) ? v : v === undefined ? [] : [v]);
const dataIso = (s) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?)?$/.test(s) && !Number.isNaN(Date.parse(s));
const urlAbs = (s) => typeof s === "string" && /^https:\/\/[^\s]+$/.test(s);

/** Todos os objetos JSON-LD de uma página (achatando listas e @graph). */
function objetosJsonLd(raiz, rotulo) {
  const res = [];
  const blocos = raiz.querySelectorAll('script[type="application/ld+json"]');
  blocos.forEach((b, i) => {
    let dados;
    try {
      dados = JSON.parse(b.text);
    } catch (e) {
      erro(rotulo, `JSON-LD nº ${i + 1} não é JSON válido (${e.message}).`);
      return;
    }
    const empilhar = (o) => {
      if (Array.isArray(o)) return o.forEach(empilhar);
      if (!o || typeof o !== "object") return erro(rotulo, `JSON-LD nº ${i + 1}: não é um objeto.`);
      if (o["@graph"]) arr(o["@graph"]).forEach((g) => res.push({ ...g, "@context": g["@context"] ?? o["@context"] }));
      else res.push(o);
    };
    empilhar(dados);
  });
  return res;
}

// ---------- fonte de verdade das zonas: a página /zonas-de-atuacao/ no build ----------
let zonas = null;
const ficheiroZonas = join(OUT, "zonas-de-atuacao", "index.html");
if (existsSync(ficheiroZonas)) {
  const raiz = parse(readFileSync(ficheiroZonas, "utf8"));
  zonas = raiz.querySelectorAll('[class*="districts"] li').map((li) => norm(li.text));
}

// ---------- verificações por tipo de página ----------
function verificarHome(r, objs, raiz) {
  const negocios = objs.filter((o) => ehTipo(o, "HomeAndConstructionBusiness"));
  if (negocios.length !== 1) return erro(r, `esperado 1 HomeAndConstructionBusiness, há ${negocios.length}.`);
  const n = negocios[0];
  const campo = (nome, ok, msg) => { if (!ok) erro(r, `negócio: ${msg ?? nome} em falta ou errado.`); };
  campo("name", n.name === "Evaplace", "name «Evaplace»");
  campo("url", n.url === `${BASE}/`, `url ${BASE}/`);
  campo("logo", urlAbs(n.logo), "logo (URL absoluto)");
  campo("image", urlAbs(n.image), "image (URL absoluto)");
  campo("telephone", n.telephone === "+351229610296", "telephone +351229610296");
  const a = n.address ?? {};
  campo("address", a["@type"] === "PostalAddress" && a.streetAddress === "R. Rio 15" && a.postalCode === "4475-493" && a.addressLocality === "Maia" && a.addressCountry === "PT", "address (R. Rio 15, 4475-493, Maia, PT)");
  const g = n.geo ?? {};
  campo("geo", g["@type"] === "GeoCoordinates" && typeof g.latitude === "number" && typeof g.longitude === "number" && g.latitude > 36 && g.latitude < 43 && g.longitude < -6 && g.longitude > -10, "geo (latitude/longitude em Portugal continental)");
  // horário
  const oh = arr(n.openingHours).slice().sort();
  campo("openingHours", JSON.stringify(oh) === JSON.stringify(["Mo-Fr 09:30-13:00", "Mo-Fr 14:00-18:30"]), "openingHours Mo-Fr 09:30-13:00 e 14:00-18:30");
  const specs = arr(n.openingHoursSpecification);
  const turnos = specs.map((s) => `${s.opens}-${s.closes}`).sort();
  campo("openingHoursSpecification", JSON.stringify(turnos) === JSON.stringify(["09:30-13:00", "14:00-18:30"]), "openingHoursSpecification (09:30-13:00 e 14:00-18:30)");
  const dias = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
  for (const s of specs) {
    const d = arr(s.dayOfWeek).map((x) => String(x).replace(/^https?:\/\/schema\.org\//, "")).sort();
    campo("dayOfWeek", JSON.stringify(d) === JSON.stringify(dias.slice().sort()), "dayOfWeek só de segunda a sexta (sábado e domingo fechados)");
  }
  // sameAs
  const esperados = ["https://www.instagram.com/evaplace_casas/", "https://www.facebook.com/evaplacecasas/", "https://www.linkedin.com/company/evaplace/", "https://www.google.com/search?kgmid=/g/11vr9q1m6w", "https://www.tiktok.com/@evaplace_oficial"];
  for (const e of esperados) if (!arr(n.sameAs).includes(e)) erro(r, `negócio: sameAs sem ${e}.`);
  // areaServed = lista visível em /zonas-de-atuacao/
  const servidos = arr(n.areaServed).map((x) => (typeof x === "string" ? x : x?.name));
  if (!zonas || zonas.length === 0) erro(r, "não consegui ler os concelhos de /zonas-de-atuacao/ no build.");
  else {
    const vis = new Set(zonas);
    const ld = new Set(servidos);
    const faltam = [...vis].filter((c) => !ld.has(c));
    const sobram = [...ld].filter((c) => !vis.has(c));
    if (faltam.length) erro(r, `areaServed não tem concelhos que a página /zonas-de-atuacao/ mostra: ${faltam.join(", ")}.`);
    if (sobram.length) erro(r, `areaServed tem concelhos que a página /zonas-de-atuacao/ não mostra: ${sobram.join(", ")}.`);
    if (servidos.length !== ld.size) erro(r, "areaServed tem concelhos repetidos.");
  }
}

function verificarMigalhas(r, objs, esperado, canonica) {
  const ms = objs.filter((o) => ehTipo(o, "BreadcrumbList"));
  if (ms.length !== 1) return erro(r, `esperada 1 BreadcrumbList, há ${ms.length}.`);
  const itens = arr(ms[0].itemListElement);
  if (itens.length !== esperado.length) return erro(r, `BreadcrumbList com ${itens.length} itens (esperado ${esperado.length}).`);
  itens.forEach((it, i) => {
    if (it.position !== i + 1) erro(r, `BreadcrumbList: position ${it.position} no item ${i + 1}.`);
    if (!norm(it.name)) erro(r, `BreadcrumbList: item ${i + 1} sem name.`);
    if (!urlAbs(typeof it.item === "string" ? it.item : it.item?.["@id"])) erro(r, `BreadcrumbList: item ${i + 1} sem URL absoluto.`);
  });
  const urlDe = (it) => (typeof it.item === "string" ? it.item : it.item?.["@id"]);
  if (urlDe(itens[0]) !== `${BASE}/`) erro(r, `BreadcrumbList: o 1.º item devia ser ${BASE}/.`);
  esperado.slice(1, -1).forEach((u, i) => { if (urlDe(itens[i + 1]) !== u) erro(r, `BreadcrumbList: item ${i + 2} devia ser ${u}.`); });
  if (canonica && urlDe(itens.at(-1)) !== canonica) erro(r, `BreadcrumbList: o último item (${urlDe(itens.at(-1))}) não é a canónica (${canonica}).`);
  return itens;
}

function verificarArtigo(r, objs, raiz, canonica) {
  const as = objs.filter((o) => ehTipo(o, "Article"));
  if (as.length !== 1) return erro(r, `esperado 1 Article, há ${as.length}.`);
  const a = as[0];
  const h1 = norm(raiz.querySelector("h1")?.text);
  if (norm(a.headline) !== h1 || !h1) erro(r, `Article.headline («${norm(a.headline)}») não é igual ao H1 («${h1}»).`);
  const imgs = arr(a.image);
  if (imgs.length === 0 || !imgs.every(urlAbs)) erro(r, "Article.image em falta ou sem URL absoluto.");
  if (!dataIso(a.datePublished)) erro(r, `Article.datePublished em falta ou inválida (${a.datePublished}).`);
  if (!dataIso(a.dateModified)) erro(r, `Article.dateModified em falta ou inválida (${a.dateModified}).`);
  else if (dataIso(a.datePublished) && Date.parse(a.dateModified) < Date.parse(a.datePublished)) erro(r, "Article.dateModified anterior a datePublished.");
  for (const k of ["author", "publisher"]) if (a[k]?.name !== "Evaplace") erro(r, `Article.${k} devia ser Evaplace.`);
  if (a.publisher?.logo?.["@type"] !== "ImageObject" || !urlAbs(a.publisher?.logo?.url)) erro(r, "Article.publisher.logo (ImageObject com URL) em falta.");
  const mep = typeof a.mainEntityOfPage === "string" ? a.mainEntityOfPage : a.mainEntityOfPage?.["@id"];
  if (!canonica) erro(r, "artigo sem canónica.");
  else if (mep !== canonica) erro(r, `Article.mainEntityOfPage (${mep}) não é a canónica (${canonica}).`);
  const itens = verificarMigalhas(r, objs, [`${BASE}/`, `${BASE}/blog/`, canonica], canonica);
  if (itens) {
    if (norm(itens.at(-1).name) !== h1) erro(r, "BreadcrumbList: o último item não tem o título do artigo.");
    if (itens[1]?.name !== "Blog") erro(r, "BreadcrumbList: o 2.º item devia ser «Blog».");
  }
}

function verificarFaq(r, objs, raiz) {
  const fs = objs.filter((o) => ehTipo(o, "FAQPage"));
  if (fs.length !== 1) return erro(r, `esperada 1 FAQPage, há ${fs.length}.`);
  const ld = arr(fs[0].mainEntity).map((q) => ({
    ok: ehTipo(q, "Question") && ehTipo(q.acceptedAnswer, "Answer"),
    p: norm(q.name),
    r: norm(q.acceptedAnswer?.text),
  }));
  if (ld.some((q) => !q.ok || !q.p || !q.r)) erro(r, "FAQPage: há perguntas sem Question/Answer, nome ou texto.");
  // visível: cada botão de pergunta e o parágrafo da resposta no mesmo bloco
  const visiveis = raiz
    .querySelectorAll("button[aria-expanded]")
    .map((b) => {
      const spans = b.querySelectorAll("span");
      const p = norm(spans[1]?.text);
      const resp = b.parentNode?.querySelector("p");
      return { p, r: norm(resp?.text) };
    })
    .filter((q) => q.p);
  if (visiveis.length === 0) return erro(r, "não encontrei perguntas visíveis na página.");
  if (visiveis.length !== ld.length) erro(r, `FAQPage tem ${ld.length} perguntas e a página mostra ${visiveis.length}.`);
  for (let i = 0; i < Math.min(ld.length, visiveis.length); i++) {
    if (ld[i].p !== visiveis[i].p) erro(r, `FAQ ${i + 1}: pergunta diferente. JSON-LD «${ld[i].p}» ≠ visível «${visiveis[i].p}».`);
    else if (ld[i].r !== visiveis[i].r) erro(r, `FAQ ${i + 1} («${ld[i].p}»): a resposta no JSON-LD não é igual à visível.`);
  }
}

function verificarProduto(r, objs, raiz, canonica) {
  const h1 = norm(raiz.querySelector("h1")?.text);
  const itens = verificarMigalhas(r, objs, [`${BASE}/`, `${BASE}/casas-lsf-madeira/`, canonica], canonica);
  if (itens && norm(itens.at(-1).name) !== h1) erro(r, `BreadcrumbList: o último item («${norm(itens.at(-1).name)}») não é o nome da casa («${h1}»).`);
  const imagens = objs.filter((o) => ehTipo(o, "ImageObject"));
  if (imagens.length === 0) erro(r, "sem imagens (ImageObject).");
  for (const im of imagens) if (!urlAbs(im.contentUrl)) erro(r, `ImageObject sem contentUrl absoluto (${im.contentUrl}).`);
  const permitidos = new Set(["BreadcrumbList", "ImageObject"]);
  for (const o of objs) for (const t of tipos(o)) if (!permitidos.has(t)) erro(r, `tipo ${t} não é permitido em /produto/ (só BreadcrumbList e imagens).`);
}

// ---------- percurso ----------
let total = 0, comJsonLd = 0, nHome = 0, nArtigos = 0, nFaq = 0, nProdutos = 0, nObjetos = 0;
for (const { partes, ficheiro } of paginas(OUT)) {
  const r = partes.length ? `/${partes.join("/")}/` : "/";
  const raiz = parse(readFileSync(ficheiro, "utf8"));
  total++;
  const objs = objetosJsonLd(raiz, r);
  nObjetos += objs.length;
  if (objs.length) comJsonLd++;
  if (LISTA && objs.length) console.log(`${r}  ${objs.map((o) => tipos(o).join("+")).join(", ")}`);

  const noindex = raiz.querySelectorAll("meta").some((m) => (m.getAttribute("name") ?? "").toLowerCase() === "robots" && /noindex/i.test(m.getAttribute("content") ?? ""));
  const canonica = raiz.querySelector('link[rel="canonical"]')?.getAttribute("href") ?? "";
  const ogTipo = raiz.querySelectorAll("meta").find((m) => m.getAttribute("property") === "og:type")?.getAttribute("content");

  // regras de todas as páginas
  for (const o of objs) {
    if (o["@context"] !== "https://schema.org") erro(r, `JSON-LD sem @context https://schema.org (${tipos(o).join("+") || "sem @type"}).`);
    if (tipos(o).length === 0) erro(r, "JSON-LD sem @type.");
  }
  if (/"@type"\s*:\s*"(Product|Offer|AggregateOffer)"/.test(JSON.stringify(objs)) || /"(price|priceCurrency|offers)"\s*:/.test(JSON.stringify(objs))) erro(r, "há Product/Offer/preço no JSON-LD (não é permitido).");

  const esperaHome = r === "/";
  const esperaFaq = r === "/faq/";
  const esperaProduto = /^\/produto\/[^/]+\/$/.test(r);
  const esperaArtigo = !noindex && ogTipo === "article";

  if (noindex) { if (objs.length) erro(r, "página noindex com JSON-LD."); continue; }
  if (esperaHome) { nHome++; verificarHome(r, objs, raiz); }
  else if (esperaFaq) { nFaq++; verificarFaq(r, objs, raiz); }
  else if (esperaProduto) { nProdutos++; verificarProduto(r, objs, raiz, canonica); }
  else if (esperaArtigo) { nArtigos++; verificarArtigo(r, objs, raiz, canonica); }
  else if (objs.length) erro(r, `não devia ter JSON-LD (${objs.map((o) => tipos(o).join("+")).join(", ")}).`);

  // tipos que só cabem nas páginas certas
  for (const o of objs) {
    if (ehTipo(o, "HomeAndConstructionBusiness") && !esperaHome) erro(r, "HomeAndConstructionBusiness fora da homepage.");
    if (ehTipo(o, "FAQPage") && !esperaFaq) erro(r, "FAQPage fora de /faq/.");
    if (ehTipo(o, "Article") && !esperaArtigo) erro(r, "Article numa página que não é artigo.");
  }
}

if (nHome !== 1) erros.push(`homepage: esperada 1, encontrei ${nHome}.`);
if (nFaq !== 1) erros.push(`/faq/: esperada 1, encontrei ${nFaq}.`);
console.log(`Páginas em ${OUT}/: ${total} · com JSON-LD: ${comJsonLd} (${nObjetos} objetos) · homepage ${nHome}, artigos ${nArtigos}, /faq/ ${nFaq}, casas ${nProdutos}`);
if (erros.length) {
  console.error(`\n✗ ${erros.length} erro(s):`);
  for (const e of erros) console.error(`  - ${e}`);
  process.exit(1);
}
console.log(`✓ JSON-LD OK: JSON válido, campos obrigatórios presentes, areaServed = /zonas-de-atuacao/, FAQ = texto visível, sem Product nem preço.`);
