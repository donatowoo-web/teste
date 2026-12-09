import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const SCRIPT = new URL("../scripts/seo/verificar-canonicas.mjs", import.meta.url).pathname;
const BASE = "https://www.evaplace.pt";

// Cria um build falso: { "caminho": "<head>" } + sitemap com os URLs indicados.
function build(paginas: Record<string, string>, sitemap: string[]) {
  const dir = mkdtempSync(join(tmpdir(), "canonicas-"));
  for (const [caminho, head] of Object.entries(paginas)) {
    const pasta = caminho ? join(dir, caminho) : dir;
    mkdirSync(pasta, { recursive: true });
    writeFileSync(join(pasta, "index.html"), `<html><head>${head}</head><body></body></html>`);
  }
  const xml = sitemap.map((u) => `<url><loc>${u}</loc></url>`).join("");
  writeFileSync(join(dir, "sitemap.xml"), `<urlset>${xml}</urlset>`);
  return dir;
}
const canon = (u: string) => `<link rel="canonical" href="${u}"/>`;
const correr = (dir: string) => {
  const r = spawnSync(process.execPath, [SCRIPT, "--out", dir], { encoding: "utf8" });
  rmSync(dir, { recursive: true, force: true });
  return { codigo: r.status, texto: r.stdout + r.stderr };
};

test("canónicas: tudo certo dá 0 erros", () => {
  const dir = build(
    { "": canon(`${BASE}/`), blog: canon(`${BASE}/blog/`), "artigo-é": canon(`${BASE}/artigo-%C3%A9/`) },
    [`${BASE}/`, `${BASE}/blog/`, `${BASE}/artigo-%C3%A9/`]
  );
  const r = correr(dir);
  assert.equal(r.codigo, 0, r.texto);
});

test("canónicas: falha se faltar a canónica de uma página indexável", () => {
  const dir = build({ "": canon(`${BASE}/`), blog: "" }, [`${BASE}/`, `${BASE}/blog/`]);
  const r = correr(dir);
  assert.equal(r.codigo, 1);
  assert.match(r.texto, /sem canónica/);
});

test("canónicas: falha se a canónica não tiver barra no fim", () => {
  const dir = build({ "": canon(`${BASE}/`), blog: canon(`${BASE}/blog`) }, [`${BASE}/`, `${BASE}/blog/`]);
  const r = correr(dir);
  assert.equal(r.codigo, 1);
  assert.match(r.texto, /formato/);
});

test("canónicas: falha se apontar para outra página ou para um URL que não existe", () => {
  const dir = build(
    { "": canon(`${BASE}/`), blog: canon(`${BASE}/antigo/`) },
    [`${BASE}/`, `${BASE}/blog/`]
  );
  const r = correr(dir);
  assert.equal(r.codigo, 1);
  assert.match(r.texto, /não tem página/);
});

test("canónicas: noindex não precisa de canónica", () => {
  const dir = build(
    { "": canon(`${BASE}/`), clientes: `<meta name="robots" content="noindex, nofollow"/>` },
    [`${BASE}/`]
  );
  const r = correr(dir);
  assert.equal(r.codigo, 0, r.texto);
});
