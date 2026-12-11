import { test } from "node:test";
import assert from "node:assert/strict";
import {
  LIMITE_TITULO_SEO,
  contarTituloSeo,
  limparTituloSeo,
  patchTituloSeo,
  tituloSeoExcedido,
} from "../app/backoffice/tituloSeo.ts";
import { tituloPagina } from "../app/lib/titulos.ts";

test("limparTituloSeo: vazio, espaços ou null → undefined (campo não se grava)", () => {
  assert.equal(limparTituloSeo(""), undefined);
  assert.equal(limparTituloSeo("   "), undefined);
  assert.equal(limparTituloSeo(null), undefined);
  assert.equal(limparTituloSeo(undefined), undefined);
  assert.equal(limparTituloSeo("  Casa LSF  "), "Casa LSF");
});

test("patchTituloSeo: preenchido → set; vazio → unset (nunca string vazia)", () => {
  assert.deepEqual(patchTituloSeo(" Casas em LSF "), { set: { tituloSeo: "Casas em LSF" } });
  assert.deepEqual(patchTituloSeo(""), { unset: ["tituloSeo"] });
  assert.deepEqual(patchTituloSeo("   "), { unset: ["tituloSeo"] });
});

test("contador: limite 49; só passa a «excedido» acima de 49", () => {
  assert.equal(LIMITE_TITULO_SEO, 49);
  assert.equal(contarTituloSeo("a".repeat(49)), 49);
  assert.equal(tituloSeoExcedido("a".repeat(49)), false);
  assert.equal(tituloSeoExcedido("a".repeat(50)), true);
  assert.equal(tituloSeoExcedido(""), false);
});

test("pré-visualização (tituloPagina + limparTituloSeo): igual ao título final do site", () => {
  const prev = (seo: string, titulo: string) => tituloPagina(titulo, limparTituloSeo(seo));
  assert.equal(prev("Título curto", "Título normal muito comprido"), "Título curto | Evaplace");
  assert.equal(prev("", "Título normal"), "Título normal | Evaplace");
  assert.equal(prev("  ", "Título normal"), "Título normal | Evaplace");
});
