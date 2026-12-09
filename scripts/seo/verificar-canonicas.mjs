// Verifica as canónicas do build (out/**/index.html) contra o sitemap (out/sitemap.xml).
//
// Uso (depois de `npm run build`):
//   node scripts/seo/verificar-canonicas.mjs               # pasta out/
//   node scripts/seo/verificar-canonicas.mjs --out out     # outra pasta de build
//
// Falha (exit 1) se:
//   - uma página do sitemap não tiver canónica, ou a canónica for diferente do URL do sitemap;
//   - uma página indexável (sem noindex) não tiver canónica, ou a canónica não for o seu
//     próprio URL final https://www.evaplace.pt/<caminho>/;
//   - houver mais de uma canónica numa página;
//   - uma canónica não for do tipo https://www.evaplace.pt/<caminho>/ (sem barra no fim,
//     http, sem www, com query ou #);
//   - uma canónica apontar para um URL que não existe em out/ (ficaria a redirecionar ou a dar 404);
//   - duas páginas diferentes tiverem a mesma canónica;
//   - um URL do sitemap não tiver página em out/.
// Páginas com noindex (404, backoffice, clientes, campanha-projeto) não precisam de canónica.
// Só lê: não escreve em nenhum sítio.

import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const args = process.argv.slice(2);
const opt = (nome, def) => {
  const i = args.indexOf(nome);
  return i >= 0 ? args[i + 1] : def;
};
const OUT = opt("--out", "out");
const BASE = "https://www.evaplace.pt";

const erros = [];
const erro = (m) => erros.push(m);

const ficheiroSitemap = join(OUT, "sitemap.xml");
if (!existsSync(ficheiroSitemap)) {
  console.error(`✗ ${ficheiroSitemap} não existe. Corre primeiro: npm run build`);
  process.exit(1);
}
const xml = readFileSync(ficheiroSitemap, "utf8");
const noSitemap = new Set(
  [...xml.matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) => m[1].trim().replaceAll("&amp;", "&"))
);
if (noSitemap.size === 0) erro("O sitemap não tem nenhum <loc>.");

// Todas as páginas out/**/index.html (inclui out/index.html).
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

const urlDaPagina = (partes) =>
  partes.length ? `${BASE}/${partes.map((p) => encodeURIComponent(p)).join("/")}/` : `${BASE}/`;

const FORMA = /^https:\/\/www\.evaplace\.pt\/(?:[^/?#\s]+\/)*$/;

const todas = paginas(OUT);
const existentes = new Set(todas.map((p) => urlDaPagina(p.partes)));
const canonicaDe = new Map(); // canónica -> página que a declara
let indexaveis = 0;
let comNoindex = 0;
const diferencas = [];

for (const { partes, ficheiro } of todas) {
  const html = readFileSync(ficheiro, "utf8");
  const proprio = urlDaPagina(partes);
  const rotulo = partes.length ? `/${partes.join("/")}/` : "/";

  const metas = [...html.matchAll(/<meta\b[^>]*>/gi)].map((m) => m[0]);
  const noindex = metas.some(
    (m) => /name=["']robots["']/i.test(m) && /content=["'][^"']*noindex/i.test(m)
  );
  if (noindex) {
    comNoindex++;
    if (noSitemap.has(proprio)) erro(`${rotulo}: está no sitemap mas tem noindex.`);
    continue;
  }
  indexaveis++;

  const canonicas = [...html.matchAll(/<link\b[^>]*>/gi)]
    .map((m) => m[0])
    .filter((l) => /rel=["']canonical["']/i.test(l))
    .map((l) => (l.match(/href=["']([^"']*)["']/i)?.[1] ?? "").replaceAll("&amp;", "&"));

  if (canonicas.length === 0) {
    erro(`${rotulo}: página indexável sem canónica.`);
    diferencas.push([rotulo, "(nenhuma)", proprio]);
    continue;
  }
  if (canonicas.length > 1) erro(`${rotulo}: ${canonicas.length} canónicas (${canonicas.join(" , ")}).`);
  const canonica = canonicas[0];

  if (!FORMA.test(canonica)) {
    erro(`${rotulo}: canónica fora do formato https://www.evaplace.pt/<caminho>/ → ${canonica}`);
  }
  if (canonica !== proprio) {
    erro(`${rotulo}: canónica diferente do URL da página → ${canonica} (esperado ${proprio})`);
    diferencas.push([rotulo, canonica, proprio]);
  }
  if (noSitemap.has(proprio) && canonica !== proprio) {
    erro(`${rotulo}: canónica diferente do URL do sitemap.`);
  }
  if (!existentes.has(canonica)) {
    erro(`${rotulo}: a canónica ${canonica} não tem página em ${OUT}/ (redirecionaria ou daria 404).`);
  }
  const outra = canonicaDe.get(canonica);
  if (outra) erro(`${rotulo}: a mesma canónica de ${outra} → ${canonica}`);
  canonicaDe.set(canonica, rotulo);
}

// Cada URL do sitemap tem de ter página em out/ e canónica igual a ele.
for (const loc of noSitemap) {
  if (!existentes.has(loc)) erro(`Sitemap: ${loc} não tem página em ${OUT}/.`);
  else if (canonicaDe.get(loc) === undefined) erro(`Sitemap: ${loc} não tem canónica igual ao seu URL.`);
}

console.log(
  `Páginas em ${OUT}/: ${todas.length} (indexáveis ${indexaveis}, noindex ${comNoindex}); URLs no sitemap: ${noSitemap.size}`
);
console.log(`Diferenças canónica ≠ URL do sitemap/página: ${diferencas.length}`);
for (const [r, c, e] of diferencas) console.log(`  ${r}\n    canónica: ${c}\n    esperado: ${e}`);

if (erros.length) {
  console.error(`\n✗ ${erros.length} erro(s):`);
  for (const e of erros) console.error(`  - ${e}`);
  process.exit(1);
}
console.log("✓ Canónicas OK: 0 diferenças, todas com barra no fim, nenhuma aponta para um URL que redireciona.");
