import { test } from "node:test";
import assert from "node:assert/strict";
import { urlFinal, dataSanity, maisRecente } from "../app/lib/urlsSitemap.ts";

test("urlFinal: página inicial termina em barra", () => {
  assert.equal(urlFinal(""), "https://www.evaplace.pt/");
});

test("urlFinal: páginas e subpáginas levam sempre barra no fim", () => {
  assert.equal(urlFinal("sobre-nos"), "https://www.evaplace.pt/sobre-nos/");
  assert.equal(urlFinal("produto", "toronto"), "https://www.evaplace.pt/produto/toronto/");
  assert.equal(urlFinal("/blog/"), "https://www.evaplace.pt/blog/");
});

test("urlFinal: slugs com acentos saem codificados", () => {
  assert.equal(
    urlFinal("como-escolher-uma-empresa-de-construção-em-aço-Leve"),
    "https://www.evaplace.pt/como-escolher-uma-empresa-de-constru%C3%A7%C3%A3o-em-a%C3%A7o-Leve/"
  );
});

test("dataSanity: converte _updatedAt e rejeita valores inválidos", () => {
  assert.equal(dataSanity("2026-06-22T11:08:38Z")?.toISOString(), "2026-06-22T11:08:38.000Z");
  assert.equal(dataSanity(undefined), undefined);
  assert.equal(dataSanity(""), undefined);
  assert.equal(dataSanity("não é data"), undefined);
});

test("maisRecente: escolhe a data mais recente e ignora as que faltam", () => {
  const a = new Date("2026-01-01T00:00:00Z");
  const b = new Date("2026-03-01T00:00:00Z");
  assert.equal(maisRecente([a, undefined, b])?.toISOString(), b.toISOString());
  assert.equal(maisRecente([undefined]), undefined);
  assert.equal(maisRecente([]), undefined);
});
